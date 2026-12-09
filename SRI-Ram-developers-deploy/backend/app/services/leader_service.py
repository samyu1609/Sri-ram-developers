"""Phase 18 - Admin Leader lifecycle: create, edit, KYC, status, activation, register, export, demo data."""
import csv
import hashlib
import io
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Iterable, List, Optional, Tuple
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from backend.app.core.security import generate_opaque_token, get_password_hash, hash_identifier, hash_token
from backend.app.models.auth import Role, User, UserProfile
from backend.app.models.auth_security import LoginAttempt
from backend.app.models.leader_account import LeaderAccount, LeaderActivationOtpChallenge
from backend.app.models.registration import RegistrationActivationToken
from backend.app.models.system import AuditLog
from backend.app.schemas.leader import LeaderCreate, LeaderOut, LeaderUpdate, mask_pan
from backend.app.services import notification_delivery
from backend.app.services import otp_providers
from backend.app.services.audit_service import log_audit_event
from backend.app.services.auth_service import as_aware, now_utc, revoke_all_for_user
from backend.app.services.leader_id_service import allocate_leader_ids

TOKEN_PURPOSE = "LEADER_ACCOUNT"
ENTITY = "leader_accounts"

# Admin-selectable transitions. PENDING_VERIFICATION -> ACTIVE is deliberately absent: an account
# becomes ACTIVE only when the Leader proves control of the e-mail and sets their own password.
TRANSITIONS: Dict[str, Tuple[str, ...]] = {
    "DRAFT": ("PENDING_VERIFICATION", "REJECTED"),
    "PENDING_VERIFICATION": ("DRAFT", "REJECTED"),
    "ACTIVE": ("SUSPENDED",),
    "SUSPENDED": ("ACTIVE",),
    "REJECTED": ("DRAFT",),
}
REASON_REQUIRED = {"REJECTED", "SUSPENDED"}
CONTACT_FIELDS = {"email", "mobile"}
IDENTITY_FIELDS = {"pan_number", "gst_number", "business_name", "business_type"}
LOCKED_AFTER_ACTIVATION = CONTACT_FIELDS | IDENTITY_FIELDS
EDITABLE_STATES = {"DRAFT", "PENDING_VERIFICATION", "REJECTED"}
REQUIRED_FOR_ACTIVATION = ("address_line1", "city", "state", "postal_code", "business_name", "business_type", "pan_number")
DEMO_ENVIRONMENTS = {"development", "dev", "local", "test"}
GENERIC_LINK_ERROR = "This activation link is invalid or has expired. Ask your Administrator to send a new one."


# ------------------------------------------------------------------ helpers
def _roles_ok(db: Session) -> Role:
    role = db.query(Role).filter(Role.name == "LEADER").first()
    if not role:
        raise AppException("System roles are not seeded", 500, "ROLES_NOT_SEEDED")
    return role


def missing_required(a: LeaderAccount) -> List[str]:
    out = [f for f in REQUIRED_FOR_ACTIVATION if not getattr(a, f)]
    if a.user is not None:
        if not a.user.full_name:
            out.append("full_name")
        if not a.user.email:
            out.append("email")
        if not a.user.phone:
            out.append("mobile")
    return out


def to_out(a: LeaderAccount) -> LeaderOut:
    u = a.user
    return LeaderOut(
        id=a.id, login_id=a.login_id, reference_id=a.reference_id, order_no=a.order_no, status=a.status, status_reason=a.status_reason,
        kyc_status=a.kyc_status, kyc_note=a.kyc_note, kyc_verified_at=a.kyc_verified_at,
        full_name=u.full_name, email=u.email, mobile=u.phone,
        address_line1=a.address_line1, address_line2=a.address_line2, city=a.city, state=a.state,
        postal_code=a.postal_code, country=a.country, business_name=a.business_name, business_type=a.business_type,
        pan_masked=mask_pan(a.pan_number), gst_number=a.gst_number,
        email_verified_at=a.email_verified_at, mobile_verified_at=a.mobile_verified_at,
        activated_at=a.activated_at, activation_sent_at=a.activation_sent_at,
        activation_send_count=a.activation_send_count or 0, activation_delivery=a.activation_delivery,
        is_synthetic=a.is_synthetic, version=a.version, created_at=a.created_at, updated_at=a.updated_at,
        allowed_transitions=list(TRANSITIONS.get(a.status, ())), missing_required=missing_required(a),
    )


def _get(db: Session, leader_id: UUID, *, lock: bool = False) -> LeaderAccount:
    q = select(LeaderAccount).where(LeaderAccount.id == leader_id)
    if lock:
        q = q.with_for_update(of=LeaderAccount)
    a = db.execute(q).unique().scalars().first()
    if a is None:
        raise NotFoundException("Leader not found")
    return a


def _void_tokens(db: Session, user_id: UUID) -> None:
    db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.user_id == user_id,
        RegistrationActivationToken.purpose == TOKEN_PURPOSE,
        RegistrationActivationToken.used_at.is_(None),
    ).update({"used_at": now_utc()}, synchronize_session=False)


def _audit(db, actor: Optional[User], action: str, a: Optional[LeaderAccount], old=None, new=None, ip=None):
    log_audit_event(db, user_id=actor.id if actor else None, action=action, entity_name=ENTITY,
                    entity_id=a.id if a is not None else None, old_values=old, new_values=new, ip_address=ip)


def _commit_or_conflict(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Email, mobile number or PAN is already registered to another account") from exc


def _dupe_check(db: Session, *, email=None, mobile=None, pan=None, exclude: Optional[LeaderAccount] = None) -> None:
    uid = exclude.user_id if exclude is not None else None
    if email:
        q = db.query(User.id).filter(func.lower(User.email) == email.lower())
        if uid:
            q = q.filter(User.id != uid)
        if q.first():
            raise ConflictException("A user with this email already exists")
    if mobile:
        q = db.query(User.id).filter(User.phone == mobile)
        if uid:
            q = q.filter(User.id != uid)
        if q.first():
            raise ConflictException("A user with this mobile number already exists")
    if pan:
        q = db.query(LeaderAccount.id).filter(LeaderAccount.pan_number == pan, LeaderAccount.status != "REJECTED")
        if exclude is not None:
            q = q.filter(LeaderAccount.id != exclude.id)
        if q.first():
            raise ConflictException("This PAN is already registered to another Leader")


# ------------------------------------------------------------------ create
def _enforce_leader_limit(db: Session) -> None:
    count = db.query(LeaderAccount).filter(LeaderAccount.status != "REJECTED").count()
    if count >= settings.LEADER_MAX_COUNT:
        raise AppException(f"The Leader limit of {settings.LEADER_MAX_COUNT} has been reached. Reject an unused Leader "
                           "before creating a new one.", 409, "LEADER_LIMIT_REACHED")


def create_leader(db: Session, actor: User, data: LeaderCreate, *, ip: Optional[str] = None, now=None,
                  commit: bool = True) -> LeaderAccount:
    email = str(data.email).lower().strip()
    _enforce_leader_limit(db)
    _dupe_check(db, email=email, mobile=data.mobile, pan=data.pan_number)
    role = _roles_ok(db)
    # Unique, unguessable and never shown: nobody can sign in with it, and it is replaced at activation.
    placeholder_hash = get_password_hash(secrets.token_urlsafe(48))
    ids = allocate_leader_ids(db, now=now)            # late: the counter row lock is held until commit
    user = User(email=email, phone=data.mobile, full_name=data.full_name, hashed_password=placeholder_hash,
                is_active=False, is_verified=False, login_id=ids.login_id, roles=[role])
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    acct = LeaderAccount(
        user_id=user.id, login_id=ids.login_id, reference_id=ids.reference_id, id_period=ids.period, id_seq=ids.seq,
        status="DRAFT", status_changed_at=now_utc(), address_line1=data.address_line1, address_line2=data.address_line2,
        city=data.city, state=data.state, postal_code=data.postal_code, business_name=data.business_name,
        business_type=data.business_type, pan_number=data.pan_number, gst_number=data.gst_number,
        kyc_status="PENDING", created_by=actor.id, version=1,
    )
    db.add(acct)
    db.flush()
    _audit(db, actor, "LEADER_CREATED", acct, new={
        "login_id": ids.login_id, "reference_id": ids.reference_id, "email": email, "mobile": data.mobile,
        "full_name": data.full_name, "business_name": data.business_name, "pan": mask_pan(data.pan_number)}, ip=ip)
    if commit:
        _commit_or_conflict(db)
        db.refresh(acct)
    return acct


def create_leaders_bulk(db: Session, actor: User, rows: List[LeaderCreate], *, ip: Optional[str] = None) -> List[LeaderAccount]:
    """Atomic import: every CSV row is valid and unique, or none are created."""
    if not 1 <= len(rows) <= 32:
        raise AppException("Upload between 1 and 32 Leader rows per file.", 422, "BAD_IMPORT_SIZE")
    created = []
    try:
        for data in rows:
            created.append(create_leader(db, actor, data, ip=ip, commit=False))
        _commit_or_conflict(db)
    except Exception:
        db.rollback()
        raise
    for account in created:
        db.refresh(account)
    return created


# ------------------------------------------------------------------ edit
def update_leader(db: Session, actor: User, leader_id: UUID, data: LeaderUpdate, *, ip: Optional[str] = None) -> LeaderAccount:
    a = _get(db, leader_id, lock=True)
    payload = data.model_dump(exclude_unset=True)
    expected = payload.pop("expected_version", None)
    if not payload:
        raise AppException("No editable fields supplied", 422, "NO_CHANGES")
    if expected is not None and expected != a.version:
        raise ConflictException("This Leader was changed by someone else. Reload and try again.",
                                details={"current_version": a.version})
    u = a.user
    current = {"full_name": u.full_name, "email": u.email, "mobile": u.phone,
               **{k: getattr(a, k) for k in ("address_line1", "address_line2", "city", "state", "postal_code",
                                             "business_name", "business_type", "pan_number", "gst_number")}}
    for k, v in list(payload.items()):
        if k == "email" and v is not None:
            payload[k] = str(v).lower().strip()
    # required fields cannot be blanked
    for k in ("full_name", "email", "mobile", "address_line1", "city", "state", "postal_code",
              "business_name", "business_type", "pan_number"):
        if k in payload and payload[k] is None:
            raise AppException(f"{k} cannot be cleared", 422, "REQUIRED_FIELD")
    changed = {k: v for k, v in payload.items() if current.get(k) != v}
    if not changed:
        return a
    locked = sorted(set(changed) & LOCKED_AFTER_ACTIVATION)
    if locked and a.status not in EDITABLE_STATES:
        raise AppException(
            f"{', '.join(locked)} cannot be edited while the account is {a.status}.", 409, "FIELD_LOCKED",
            details={"fields": locked})
    _dupe_check(db, email=changed.get("email"), mobile=changed.get("mobile"), pan=changed.get("pan_number"), exclude=a)

    old = {k: current[k] for k in changed}
    for k, v in changed.items():
        if k == "full_name":
            u.full_name = v
        elif k == "email":
            u.email = v
        elif k == "mobile":
            u.phone = v
        else:
            setattr(a, k, v)
    if changed.get("mobile"):
        a.mobile_verified_at = None
    side_effects = []
    if set(changed) & IDENTITY_FIELDS and a.kyc_status == "VERIFIED":
        a.kyc_status, a.kyc_verified_by, a.kyc_verified_at = "PENDING", None, None
        a.kyc_note = "KYC verification reset because identity/business details changed"
        side_effects.append("KYC_RESET")
    if set(changed) & (CONTACT_FIELDS | IDENTITY_FIELDS) and a.status == "PENDING_VERIFICATION":
        _void_tokens(db, u.id)
        a.status, a.status_reason, a.status_changed_at = "DRAFT", "Details changed after activation link was sent; link voided", now_utc()
        side_effects.append("ACTIVATION_LINK_VOIDED")
    a.version += 1

    def _m(d):
        return {k: (mask_pan(v) if k == "pan_number" else v) for k, v in d.items()}
    _audit(db, actor, "LEADER_UPDATED", a, old=_m(old), new={**_m(changed), **({"side_effects": side_effects} if side_effects else {})}, ip=ip)
    _commit_or_conflict(db)
    db.refresh(a)
    return a


# ------------------------------------------------------------------ KYC
def review_kyc(db: Session, actor: User, leader_id: UUID, decision: str, note: Optional[str], *, ip=None) -> LeaderAccount:
    a = _get(db, leader_id, lock=True)
    if a.status not in ("DRAFT", "PENDING_VERIFICATION"):
        raise AppException(f"KYC cannot be reviewed while the account is {a.status}.", 409, "INVALID_STATE")
    if decision == "REJECTED" and not (note or "").strip():
        raise AppException("A note is required when KYC is rejected", 422, "REASON_REQUIRED")
    if decision == "VERIFIED":
        missing = missing_required(a)
        if missing:
            raise AppException("Complete all required details before verifying KYC.", 422, "INCOMPLETE_PROFILE",
                               details={"missing": missing})
    old = {"kyc_status": a.kyc_status}
    a.kyc_status, a.kyc_note = decision, (note or None)
    a.kyc_verified_by, a.kyc_verified_at = (actor.id, now_utc()) if decision == "VERIFIED" else (None, None)
    side = []
    if decision != "VERIFIED" and a.status == "PENDING_VERIFICATION":
        _void_tokens(db, a.user_id)
        a.status, a.status_reason, a.status_changed_at = "DRAFT", "KYC no longer verified; activation link voided", now_utc()
        side.append("ACTIVATION_LINK_VOIDED")
    a.version += 1
    _audit(db, actor, "LEADER_KYC_REVIEWED", a, old=old, new={"kyc_status": decision, "note": note, **({"side_effects": side} if side else {})}, ip=ip)
    db.commit()
    db.refresh(a)
    return a


# ------------------------------------------------------------------ activation link
def _issue_token(db: Session, a: LeaderAccount) -> str:
    _void_tokens(db, a.user_id)
    plain = generate_opaque_token()
    db.add(RegistrationActivationToken(
        user_id=a.user_id, purpose=TOKEN_PURPOSE, token_hash=hash_token(plain),
        expires_at=now_utc() + timedelta(hours=settings.LEADER_ACTIVATION_EXPIRE_HOURS)))
    return plain


def _check_sendable(db: Session, a: LeaderAccount, *, resend: bool) -> None:
    if a.is_synthetic:
        raise AppException("Synthetic demo Leaders have no real mailbox; activation cannot be sent.", 409, "SYNTHETIC_ACCOUNT")
    if a.kyc_status != "VERIFIED":
        raise AppException("Verify the Leader's KYC before sending the activation link.", 409, "KYC_NOT_VERIFIED")
    missing = missing_required(a)
    if missing:
        raise AppException("Complete all required details first.", 422, "INCOMPLETE_PROFILE", details={"missing": missing})
    if resend:
        sent = as_aware(a.activation_sent_at)
        if sent is not None:
            wait = settings.LEADER_RESEND_COOLDOWN_SECONDS - (now_utc() - sent).total_seconds()
            if wait > 0:
                raise AppException(f"Please wait {int(wait) + 1}s before resending.", 429, "RESEND_COOLDOWN",
                                   details={"retry_after_seconds": int(wait) + 1})
        recent = db.query(RegistrationActivationToken).filter(
            RegistrationActivationToken.user_id == a.user_id, RegistrationActivationToken.purpose == TOKEN_PURPOSE,
            RegistrationActivationToken.created_at >= now_utc() - timedelta(hours=24)).count()
        if recent >= settings.LEADER_RESEND_MAX_PER_DAY:
            raise AppException("Daily resend limit reached for this Leader.", 429, "RESEND_LIMIT")


def _deliver(db: Session, a: LeaderAccount, plain: str) -> None:
    """Called after the token is committed. The plaintext link goes to the Leader's mailbox only."""
    status = notification_delivery.send_leader_activation(
        to_email=a.user.email, full_name=a.user.full_name, login_id=a.login_id, token=plain,
        expires_hours=settings.LEADER_ACTIVATION_EXPIRE_HOURS)
    a.activation_delivery = status
    db.commit()


def send_activation(db: Session, actor: User, leader_id: UUID, *, resend: bool, ip=None) -> LeaderAccount:
    a = _get(db, leader_id, lock=True)
    if resend:
        if a.status != "PENDING_VERIFICATION":
            raise AppException("Activation can be resent only while the account is Pending Verification.", 409, "INVALID_STATE")
    elif a.status != "DRAFT":
        raise AppException("The first activation link is sent from Draft status.", 409, "INVALID_STATE")
    _check_sendable(db, a, resend=resend)
    if not resend:
        from backend.app.services import leader_fee_service
        leader_fee_service.require_fee_for_activation(db, a)
    plain = _issue_token(db, a)
    old = a.status
    a.status, a.status_reason, a.status_changed_at = "PENDING_VERIFICATION", None, now_utc()
    a.activation_sent_at, a.activation_send_count = now_utc(), (a.activation_send_count or 0) + 1
    a.activation_delivery = None
    a.version += 1
    _audit(db, actor, "LEADER_ACTIVATION_RESENT" if resend else "LEADER_ACTIVATION_SENT", a,
           old={"status": old}, new={"status": a.status, "expires_hours": settings.LEADER_ACTIVATION_EXPIRE_HOURS,
                                     "send_count": a.activation_send_count}, ip=ip)
    db.commit()
    _deliver(db, a, plain)
    db.refresh(a)
    return a


# ------------------------------------------------------------------ status
def change_status(db: Session, actor: User, leader_id: UUID, target: str, reason: Optional[str], *, ip=None) -> LeaderAccount:
    a = _get(db, leader_id, lock=True)
    cur = a.status
    if target == cur:
        raise ConflictException(f"The account is already {cur}.")
    if target == "ACTIVE" and cur in ("DRAFT", "PENDING_VERIFICATION", "REJECTED"):
        raise AppException("Active is reached only when the Leader completes activation. "
                           "Send the activation link instead.", 409, "ACTIVATION_REQUIRED")
    if target not in TRANSITIONS.get(cur, ()):
        raise AppException(f"Cannot change status from {cur} to {target}.", 409, "INVALID_TRANSITION",
                           details={"allowed": list(TRANSITIONS.get(cur, ()))})
    if target == "PENDING_VERIFICATION":
        return send_activation(db, actor, leader_id, resend=False, ip=ip)
    if target in REASON_REQUIRED and len((reason or "").strip()) < 3:
        raise AppException("A reason is required for this status change.", 422, "REASON_REQUIRED")
    u = a.user
    if target in ("REJECTED", "SUSPENDED", "DRAFT"):
        _void_tokens(db, u.id)
    if target in ("REJECTED", "SUSPENDED"):
        u.is_active = False
        u.tokens_valid_after = now_utc()            # existing access tokens stop working immediately
        revoke_all_for_user(db, u.id, "LOGOUT")     # and so do refresh tokens
    if target == "ACTIVE":                          # reactivation of a previously activated account
        if a.activated_at is None:
            raise AppException("This account was never activated by the Leader.", 409, "ACTIVATION_REQUIRED")
        from backend.app.services import leader_fee_service
        leader_fee_service.require_fee_for_activation(db, a)   # a refunded fee must be replaced before reactivation
        u.is_active = True
    a.status, a.status_reason, a.status_changed_at = target, (reason or None), now_utc()
    a.version += 1
    action = {"SUSPENDED": "LEADER_SUSPENDED", "ACTIVE": "LEADER_REACTIVATED"}.get(target, "LEADER_STATUS_CHANGED")
    _audit(db, actor, action, a, old={"status": cur}, new={"status": target, "reason": reason}, ip=ip)
    db.commit()
    db.refresh(a)
    return a


# ------------------------------------------------------------------ activation (public, token based)
def _throttle(db: Session, ip: Optional[str]) -> None:
    if not ip:
        return
    since = now_utc() - timedelta(minutes=settings.LOGIN_LOCKOUT_WINDOW_MINUTES)
    n = db.query(LoginAttempt).filter(LoginAttempt.kind == "ACTIVATION", LoginAttempt.ip_address == ip,
                                      LoginAttempt.success.is_(False), LoginAttempt.created_at >= since).count()
    if n >= settings.LOGIN_MAX_FAILED_PER_IP:
        raise AppException("Too many invalid attempts. Try again later.", 429, "TOO_MANY_ATTEMPTS")


def _bad_link(db: Session, ip: Optional[str], reason: str) -> AppException:
    db.add(LoginAttempt(identifier_hash=hash_identifier("leader-activation"), ip_address=ip, kind="ACTIVATION",
                        success=False, reason=reason))
    db.commit()
    return AppException(GENERIC_LINK_ERROR, 400, "INVALID_ACTIVATION_LINK")


def _resolve_token(db: Session, token: str, ip: Optional[str], *, lock: bool) -> Tuple[RegistrationActivationToken, LeaderAccount]:
    _throttle(db, ip)
    q = db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.token_hash == hash_token(token), RegistrationActivationToken.purpose == TOKEN_PURPOSE)
    row = q.with_for_update().first() if lock else q.first()
    # One generic answer for unknown / used / expired / revoked, so a link cannot be probed.
    if row is None or row.used_at is not None or as_aware(row.expires_at) <= now_utc():
        raise _bad_link(db, ip, "TOKEN_INVALID")
    a = db.execute(select(LeaderAccount).where(LeaderAccount.user_id == row.user_id)).unique().scalars().first()
    if a is None or a.status != "PENDING_VERIFICATION" or a.kyc_status != "VERIFIED":
        raise _bad_link(db, ip, "STATE_INVALID")
    return row, a


ADDRESS_FIELDS = ("address_line1", "address_line2", "city", "state", "postal_code")


def _mask_email(email: str) -> str:
    local, _, domain = (email or "").partition("@")
    return f"{local[:1]}{'*' * max(len(local) - 1, 1)}@{domain}"


def _mask_mobile(phone: Optional[str]) -> str:
    phone = phone or ""
    return ("*" * max(len(phone.replace("+91", "")) - 4, 0)) + phone[-4:]


def _details_step_hash(row: RegistrationActivationToken) -> str:
    return hashlib.sha256(f"DETAILS|{row.id}".encode()).hexdigest()


def _details_confirmed(db: Session, row: RegistrationActivationToken) -> bool:
    """The 'details confirmed' step is recorded as a verified marker row in the activation challenge table
    (no schema change). It belongs to one link: a re-issued link asks the Leader to confirm again."""
    return db.query(LeaderActivationOtpChallenge).filter(
        LeaderActivationOtpChallenge.activation_token_id == row.id,
        LeaderActivationOtpChallenge.destination_hash == _details_step_hash(row),
        LeaderActivationOtpChallenge.verified.is_(True)).first() is not None


def inspect_activation(db: Session, token: str, ip: Optional[str]) -> dict:
    row, a = _resolve_token(db, token, ip, lock=False)
    return {"full_name": a.user.full_name, "login_id": a.login_id,
            "email_masked": _mask_email(a.user.email),
            "mobile_masked": _mask_mobile(a.user.phone),
            "mobile_verified": a.mobile_verified_at is not None,
            "email_verified": a.email_verified_at is not None,
            "details_confirmed": _details_confirmed(db, row),
            "requires": {"email_code": bool(settings.LEADER_ACTIVATION_REQUIRE_EMAIL_CODE),
                         "details_confirm": bool(settings.LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM)},
            "details": {"address_line1": a.address_line1, "address_line2": a.address_line2, "city": a.city,
                        "state": a.state, "postal_code": a.postal_code, "country": a.country,
                        "business_name": a.business_name, "business_type": a.business_type,
                        "pan_masked": mask_pan(a.pan_number), "gst_number": a.gst_number},
            "expires_at": as_aware(row.expires_at).isoformat()}


def confirm_activation_details(db: Session, token: str, changes: Dict[str, Any], ip: Optional[str]) -> dict:
    """Leader checks the details the office entered; the address may be corrected, nothing else."""
    row, a = _resolve_token(db, token, ip, lock=True)
    old: Dict[str, Any] = {}
    new: Dict[str, Any] = {}
    for field, value in changes.items():
        if field not in ADDRESS_FIELDS:
            continue
        if value != getattr(a, field):
            old[field], new[field] = getattr(a, field), value
            setattr(a, field, value)
    if new:
        a.version += 1
    if not _details_confirmed(db, row):
        db.add(LeaderActivationOtpChallenge(
            activation_token_id=row.id, user_id=a.user_id, destination_hash=_details_step_hash(row),
            code_hash="none", provider="none", delivery_status="CONFIRMED", expires_at=row.expires_at,
            verified=True, consumed_at=now_utc(), ip_address=ip))
    _audit(db, a.user, "LEADER_DETAILS_CONFIRMED", a, old=old or None, new={"changed_fields": sorted(new)}, ip=ip)
    db.commit()
    return {"details_confirmed": True, "changed_fields": sorted(new)}


def _issue_activation_code(db: Session, token: str, ip: Optional[str], channel: str) -> dict:
    """Send a one-time code to the Leader's registered mobile (SMS) or e-mail. Same limits for both channels."""
    from backend.app.services.otp_service import _code_hash, _dest_hash, _new_code
    Otp = LeaderActivationOtpChallenge
    mobile = channel == "MOBILE"
    row, account = _resolve_token(db, token, ip, lock=True)
    already = account.mobile_verified_at if mobile else account.email_verified_at
    if already is not None:
        raise AppException("This mobile number is already verified." if mobile else "This e-mail address is already verified.",
                           409, "ALREADY_VERIFIED")
    destination = account.user.phone if mobile else account.user.email
    if not destination:
        raise AppException("No mobile number is registered. Contact the Administrator." if mobile
                           else "No e-mail address is registered. Contact the Administrator.",
                           409, "MOBILE_REQUIRED" if mobile else "EMAIL_REQUIRED")
    mode = otp_providers.provider_status()["sms" if mobile else "email"]["mode"]
    if mode == "NOT_CONFIGURED":
        raise AppException("Mobile verification is temporarily unavailable. Contact the Administrator." if mobile
                           else "E-mail verification is temporarily unavailable. Contact the Administrator.",
                           503, "OTP_PROVIDER_NOT_CONFIGURED" if mobile else "EMAIL_PROVIDER_NOT_CONFIGURED")
    now = now_utc()
    dest_hash = _dest_hash(channel, destination)
    last = (db.query(Otp).filter(Otp.user_id == account.user_id, Otp.destination_hash == dest_hash)
            .order_by(Otp.created_at.desc()).first())
    if last:
        wait = settings.OTP_RESEND_COOLDOWN_SECONDS - (now - as_aware(last.created_at)).total_seconds()
        if wait > 0:
            raise AppException(f"Please wait {int(wait) + 1} seconds before requesting another code.", 429, "OTP_COOLDOWN")
    since = now - timedelta(hours=1)
    if db.query(Otp).filter(Otp.user_id == account.user_id, Otp.destination_hash == dest_hash,
                            Otp.created_at >= since).count() >= settings.OTP_MAX_SENDS_PER_HOUR:
        raise AppException("Too many codes requested. Try again later.", 429, "OTP_SEND_LIMIT")
    if ip and db.query(Otp).filter(Otp.ip_address == ip, Otp.created_at >= since).count() >= settings.OTP_MAX_SENDS_PER_IP_PER_HOUR:
        raise AppException("Too many codes requested from this network. Try again later.", 429, "OTP_IP_LIMIT")
    db.query(Otp).filter(Otp.activation_token_id == row.id, Otp.destination_hash == dest_hash,
                         Otp.consumed_at.is_(None)).update({"consumed_at": now}, synchronize_session=False)
    code = _new_code()
    challenge = Otp(activation_token_id=row.id, user_id=account.user_id, destination_hash=dest_hash,
                    code_hash="pending", provider="pending", expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
                    ip_address=ip)
    db.add(challenge)
    db.flush()
    challenge.code_hash = _code_hash(challenge.id, code)
    delivery = (otp_providers.send_sms_otp(destination, code) if mobile
                else otp_providers.send_email_otp(destination, account.user.full_name, code))
    challenge.provider, challenge.delivery_status = delivery.provider, delivery.status
    del code
    if delivery.status != "SENT":
        challenge.consumed_at = now
        db.commit()
        raise AppException("We could not send the code. Please try again shortly.", 502, "OTP_DELIVERY_FAILED")
    db.commit()
    out = {"channel": channel, "expires_in_seconds": settings.OTP_EXPIRE_MINUTES * 60,
           "resend_after_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS, "mode": mode}
    out["mobile_masked" if mobile else "email_masked"] = _mask_mobile(destination) if mobile else _mask_email(destination)
    return out


def _verify_activation_code(db: Session, token: str, code: str, ip: Optional[str], channel: str) -> dict:
    from backend.app.services.otp_service import _code_hash, _dest_hash
    Otp = LeaderActivationOtpChallenge
    mobile = channel == "MOBILE"
    activation, account = _resolve_token(db, token, ip, lock=True)
    if (account.mobile_verified_at if mobile else account.email_verified_at) is not None:
        return {"verified": True}
    destination = account.user.phone if mobile else account.user.email
    dest_hash = _dest_hash(channel, destination or "")
    challenge = (db.query(Otp).filter(Otp.activation_token_id == activation.id, Otp.destination_hash == dest_hash,
                                      Otp.consumed_at.is_(None))
                 .order_by(Otp.created_at.desc()).with_for_update().first())
    bad = AppException("The code is incorrect or has expired. Request a new code.", 400, "OTP_INVALID")
    if challenge is None:
        raise bad
    now = now_utc()
    if as_aware(challenge.expires_at) <= now or challenge.attempts >= settings.OTP_MAX_VERIFY_ATTEMPTS:
        challenge.consumed_at = now
        db.commit()
        raise bad
    code = (code or "").strip()
    if not (code.isdigit() and len(code) == settings.OTP_LENGTH and hmac.compare_digest(challenge.code_hash, _code_hash(challenge.id, code))):
        challenge.attempts += 1
        if challenge.attempts >= settings.OTP_MAX_VERIFY_ATTEMPTS:
            challenge.consumed_at = now
        db.commit()
        raise bad
    challenge.verified, challenge.consumed_at = True, now
    if mobile:
        account.mobile_verified_at = now
    else:
        account.email_verified_at = now
    db.commit()
    return {"verified": True}


def issue_activation_mobile_otp(db: Session, token: str, ip: Optional[str]) -> dict:
    return _issue_activation_code(db, token, ip, "MOBILE")


def verify_activation_mobile_otp(db: Session, token: str, code: str, ip: Optional[str]) -> dict:
    return _verify_activation_code(db, token, code, ip, "MOBILE")


def issue_activation_email_code(db: Session, token: str, ip: Optional[str]) -> dict:
    return _issue_activation_code(db, token, ip, "EMAIL")


def verify_activation_email_code(db: Session, token: str, code: str, ip: Optional[str]) -> dict:
    return _verify_activation_code(db, token, code, ip, "EMAIL")


def complete_activation(db: Session, token: str, password: str, confirm: str, ip: Optional[str]) -> dict:
    from backend.app.schemas.user import validate_password_strength
    row, a = _resolve_token(db, token, ip, lock=True)
    if a.mobile_verified_at is None:
        raise AppException("Verify your mobile number before setting the password.", 409, "VERIFY_MOBILE_FIRST")
    if settings.LEADER_ACTIVATION_REQUIRE_EMAIL_CODE and a.email_verified_at is None:
        raise AppException("Verify your e-mail address with the code before setting the password.", 409, "VERIFY_EMAIL_FIRST")
    if settings.LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM and not _details_confirmed(db, row):
        raise AppException("Confirm your personal details before setting the password.", 409, "CONFIRM_DETAILS_FIRST")
    u = a.user
    if password != confirm:
        raise AppException("The two passwords do not match.", 422, "PASSWORD_MISMATCH")
    try:   # validated BEFORE the link is consumed, so a weak password does not burn the link
        validate_password_strength(password, forbidden=[u.login_id or "", u.email.split("@")[0], a.reference_id])
    except ValueError as exc:
        raise AppException(str(exc), 422, "WEAK_PASSWORD")
    now = now_utc()
    consumed = db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.id == row.id, RegistrationActivationToken.used_at.is_(None),
        RegistrationActivationToken.expires_at > now).update({"used_at": now}, synchronize_session=False)
    if consumed != 1:        # a concurrent request used it first
        db.rollback()
        raise _bad_link(db, ip, "TOKEN_RACE")
    u.hashed_password = get_password_hash(password)
    u.is_active, u.is_verified = True, True
    u.password_changed_at, u.tokens_valid_after = now, now
    revoke_all_for_user(db, u.id, "PASSWORD_RESET")
    a.status, a.status_reason, a.status_changed_at = "ACTIVE", None, now
    a.email_verified_at = a.email_verified_at or now      # the e-mailed link itself proves mailbox access when the code step is off
    a.activated_at = now
    a.version += 1
    _void_tokens(db, u.id)
    _audit(db, u, "LEADER_ACTIVATED", a, old={"status": "PENDING_VERIFICATION"},
           new={"status": "ACTIVE", "email_verified": True, "mobile_verified": True,
                "password_set_by_leader": True}, ip=ip)
    db.commit()
    return {"login_id": a.login_id}


# ------------------------------------------------------------------ register (list / export / audit / summary)
SORTABLE = {"created_at": LeaderAccount.created_at, "login_id": LeaderAccount.login_id,
            "reference_id": LeaderAccount.reference_id, "status": LeaderAccount.status,
            "kyc_status": LeaderAccount.kyc_status, "business_name": LeaderAccount.business_name,
            "full_name": User.full_name, "city": LeaderAccount.city}


def _like(term: str) -> str:
    return "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def _filtered(q, *, search, status, kyc_status, is_synthetic, period, created_from, created_to):
    if search and search.strip():
        pat = _like(search.strip())
        q = q.filter(or_(*[c.ilike(pat, escape="\\") for c in (
            User.full_name, User.email, User.phone, LeaderAccount.login_id, LeaderAccount.reference_id,
            LeaderAccount.business_name, LeaderAccount.city)]))
    if status:
        q = q.filter(LeaderAccount.status == status)
    if kyc_status:
        q = q.filter(LeaderAccount.kyc_status == kyc_status)
    if is_synthetic is not None:
        q = q.filter(LeaderAccount.is_synthetic.is_(is_synthetic))
    if period:
        q = q.filter(LeaderAccount.id_period == period)
    if created_from:
        q = q.filter(LeaderAccount.created_at >= datetime.combine(created_from, datetime.min.time(), tzinfo=timezone.utc))
    if created_to:
        q = q.filter(LeaderAccount.created_at < datetime.combine(created_to, datetime.min.time(), tzinfo=timezone.utc) + timedelta(days=1))
    return q


def _ordered(q, sort: str, order: str):
    col = SORTABLE.get(sort) or LeaderAccount.created_at
    primary = col.asc() if order == "asc" else col.desc()
    # Stable tie-break on the generated number so pages never repeat or skip rows.
    tie = (LeaderAccount.id_period.asc(), LeaderAccount.id_seq.asc()) if order == "asc" else \
          (LeaderAccount.id_period.desc(), LeaderAccount.id_seq.desc())
    return q.order_by(primary, *tie)


def list_leaders(db: Session, *, page: int, page_size: int, sort: str = "created_at", order: str = "desc", **filters):
    base = db.query(LeaderAccount).join(User, User.id == LeaderAccount.user_id)
    base = _filtered(base, **filters)
    total = base.with_entities(func.count(LeaderAccount.id)).scalar() or 0
    rows = (_ordered(base.options(contains_eager(LeaderAccount.user)), sort, order)
            .offset((page - 1) * page_size).limit(page_size).all())
    return rows, total


def summary(db: Session) -> dict:
    by_status = dict(db.query(LeaderAccount.status, func.count()).group_by(LeaderAccount.status).all())
    by_kyc = dict(db.query(LeaderAccount.kyc_status, func.count()).group_by(LeaderAccount.kyc_status).all())
    synth = db.query(func.count()).select_from(LeaderAccount).filter(LeaderAccount.is_synthetic.is_(True)).scalar() or 0
    return {"total": sum(by_status.values()), "by_status": by_status, "by_kyc_status": by_kyc, "synthetic": synth,
            "demo_seed_available": demo_seed_allowed() and synth == 0}


_FORMULA = ("=", "+", "-", "@", "\t", "\r")


def csv_safe(v: Any) -> str:
    """Neutralise spreadsheet formula injection (CSV injection) in exported cells."""
    s = "" if v is None else str(v)
    return "'" + s if s.startswith(_FORMULA) else s


EXPORT_HEADERS = ["Login ID", "Reference ID", "Status", "KYC status", "Name", "Email", "Mobile", "Address line 1",
                  "Address line 2", "City", "State", "PIN code", "Business name", "Business type", "PAN (masked)",
                  "GSTIN", "Email verified at", "Activated at", "Synthetic demo", "Created at"]


def export_csv(db: Session, *, sort="created_at", order="desc", **filters) -> Tuple[str, int]:
    base = db.query(LeaderAccount).join(User, User.id == LeaderAccount.user_id)
    base = _filtered(base, **filters)
    total = base.with_entities(func.count(LeaderAccount.id)).scalar() or 0
    if total > settings.LEADER_EXPORT_MAX_ROWS:
        raise AppException(f"Export is limited to {settings.LEADER_EXPORT_MAX_ROWS} rows; narrow the filters.", 422, "EXPORT_TOO_LARGE",
                           details={"matching_rows": total})
    rows = _ordered(base.options(contains_eager(LeaderAccount.user)), sort, order).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(EXPORT_HEADERS)
    iso = lambda d: d.isoformat() if d else ""   # noqa: E731
    for a in rows:
        w.writerow([csv_safe(x) for x in (
            a.login_id, a.reference_id, a.status, a.kyc_status, a.user.full_name, a.user.email, a.user.phone,
            a.address_line1, a.address_line2, a.city, a.state, a.postal_code, a.business_name, a.business_type,
            mask_pan(a.pan_number), a.gst_number, iso(a.email_verified_at), iso(a.activated_at),
            "YES" if a.is_synthetic else "NO", iso(a.created_at))])
    return buf.getvalue(), len(rows)


def audit_history(db: Session, leader_id: UUID, page: int, page_size: int):
    _get(db, leader_id)
    q = db.query(AuditLog, User.full_name).outerjoin(User, User.id == AuditLog.user_id).filter(
        AuditLog.entity_name == ENTITY, AuditLog.entity_id == str(leader_id))
    total = q.count()
    rows = q.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return [{"id": str(r.id), "action": r.action, "actor_user_id": str(r.user_id) if r.user_id else None,
             "actor_name": name, "ip_address": r.ip_address, "old_values": r.old_values, "new_values": r.new_values,
             "created_at": r.created_at.isoformat()} for r, name in rows], total


# ------------------------------------------------------------------ synthetic demo data (QA only)
def demo_seed_allowed() -> bool:
    return bool(settings.LEADER_DEMO_SEED_ENABLED) and settings.ENVIRONMENT.lower() in DEMO_ENVIRONMENTS


# 8 draft, 8 pending, 8 active, 4 suspended, 4 rejected = 32
_DEMO_PLAN = ["DRAFT"] * 8 + ["PENDING_VERIFICATION"] * 8 + ["ACTIVE"] * 8 + ["SUSPENDED"] * 4 + ["REJECTED"] * 4
_DEMO_CITIES = ["Demo City A", "Demo City B", "Demo City C", "Demo City D"]


def create_demo_leaders(db: Session, actor: Optional[User], count: int = 32, *, ip=None, now=None) -> List[LeaderAccount]:
    if not demo_seed_allowed():
        raise ForbiddenException("Synthetic demo data is disabled in this environment.")
    if db.query(LeaderAccount.id).filter(LeaderAccount.is_synthetic.is_(True)).first():
        raise ConflictException("Synthetic demo Leaders already exist in this environment.")
    role = _roles_ok(db)
    out: List[LeaderAccount] = []
    for i in range(1, count + 1):
        status = _DEMO_PLAN[(i - 1) % len(_DEMO_PLAN)]
        ids = allocate_leader_ids(db, now=now)
        n = f"{i:02d}"
        activated = status in ("ACTIVE", "SUSPENDED")
        user = User(
            email=f"demo-leader-{n}@synthetic.invalid", phone=f"{i:010d}",          # leading 0 = never a real mobile
            full_name=f"[SYNTHETIC DEMO] Leader {n}",
            hashed_password=get_password_hash(secrets.token_urlsafe(48)),             # random, discarded: cannot sign in
            is_active=(status == "ACTIVE"), is_verified=activated, login_id=ids.login_id, roles=[role])
        db.add(user)
        db.flush()
        db.add(UserProfile(user_id=user.id))
        acct = LeaderAccount(
            user_id=user.id, login_id=ids.login_id, reference_id=ids.reference_id, id_period=ids.period, id_seq=ids.seq,
            status=status, status_changed_at=now_utc(),
            status_reason={"SUSPENDED": "Synthetic demo: suspended", "REJECTED": "Synthetic demo: rejected"}.get(status),
            address_line1=f"{i} Synthetic Demo Street", city=_DEMO_CITIES[i % 4], state="Demo State", postal_code="000000",
            business_name=f"Synthetic Demo Realty {n}", business_type=("INDIVIDUAL", "PROPRIETORSHIP", "PARTNERSHIP", "COMPANY")[i % 4],
            pan_number=f"ZZZZZ{i:04d}Z",                                              # 'Z' is not a valid PAN holder class
            kyc_status=("REJECTED" if status == "REJECTED" else "VERIFIED" if status != "DRAFT" or i % 2 else "PENDING"),
            email_verified_at=now_utc() if activated else None, mobile_verified_at=now_utc() if activated else None,
            activated_at=now_utc() if activated else None,
            is_synthetic=True, created_by=actor.id if actor else None, version=1)
        db.add(acct)
        db.flush()
        if status == "PENDING_VERIFICATION":      # a live but undeliverable link; its plaintext is never kept
            _issue_token(db, acct)
        out.append(acct)
    _audit(db, actor, "LEADER_DEMO_SEEDED", None,
           new={"count": count, "first": out[0].login_id, "last": out[-1].login_id, "synthetic": True}, ip=ip)
    _commit_or_conflict(db)
    return out
