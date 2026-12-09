"""Phase 19 - Leader-owned member onboarding.

Business rules enforced HERE (server side), never trusted from the client:
  * Ownership comes from the invitation token only. The applicant cannot choose or change the Leader.
  * A Leader holds at most ``MEMBER_MAX_PER_LEADER`` (128) live records (DRAFT + PENDING_APPROVAL + APPROVED).
  * Members are created with role MEMBER only. There is no sponsor/upline column, no Member->Leader path and
    no recruitment tree; nothing here computes commission, reward or incentive from invitations/registrations.
  * Approval is the only way an account becomes active; the Member Login ID is generated at approval.
  * Leaders can read only their own records and only non-sensitive fields (no Aadhaar / PAN / bank data at all).
"""
import hashlib
import secrets
from datetime import datetime, timedelta
from typing import List, Optional, Tuple
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core import field_crypto as fc
from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from backend.app.core.logging import logger
from backend.app.core.security import get_password_hash, hash_identifier
from backend.app.models.auth import Role, User, UserProfile
from backend.app.models.auth_security import LoginAttempt
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import (
    CAPACITY_STATUSES, LeaderInvitation, MemberIdCounter, MemberRegistration,
)
from backend.app.schemas.member_onboarding import (
    RegistrationStart, mask_email, mask_mobile,
)
from backend.app.services import notification_delivery
from backend.app.services.audit_service import log_audit_event
from backend.app.services.auth_service import as_aware, now_utc
from backend.app.services.leader_id_service import _period_for
from backend.app.services.registration_workflow_service import notify_admins, notify_user, record_approval

ENTITY = "member_registrations"
GENERIC_INVITE_ERROR = "This invitation link is invalid or no longer active. Ask your Leader for a new link."
GENERIC_REG_ERROR = "This registration session is invalid or has expired. Please use your Leader's link again."
PRIVACY_NOTICE_VERSION = "2026-12-v1"      # bump when the notice text changes; consent evidence stores the version
TERMS_VERSION = "2026-12-v1"


def _h(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _audit(db, actor_id, action, reg, old=None, new=None, ip=None):
    log_audit_event(db, user_id=actor_id, action=action, entity_name=ENTITY,
                    entity_id=reg.id if reg is not None else None, old_values=old, new_values=new, ip_address=ip)


# ------------------------------------------------------------------ throttling of public token probing
def _throttle_public(db: Session, ip: Optional[str], kind: str) -> None:
    if not ip:
        return
    since = now_utc() - timedelta(minutes=settings.LOGIN_LOCKOUT_WINDOW_MINUTES)
    n = db.query(LoginAttempt).filter(LoginAttempt.kind == kind, LoginAttempt.ip_address == ip,
                                      LoginAttempt.success.is_(False), LoginAttempt.created_at >= since).count()
    if n >= settings.LOGIN_MAX_FAILED_PER_IP:
        raise AppException("Too many invalid attempts. Try again later.", 429, "TOO_MANY_ATTEMPTS")


def _fail(db: Session, ip: Optional[str], kind: str, reason: str, message: str) -> AppException:
    db.add(LoginAttempt(identifier_hash=hash_identifier(kind.lower()), ip_address=ip, kind=kind, success=False, reason=reason))
    db.commit()
    return AppException(message, 400, kind)


# ------------------------------------------------------------------ Leader side
def leader_account_for(db: Session, user: User) -> LeaderAccount:
    acct = db.execute(select(LeaderAccount).where(LeaderAccount.user_id == user.id)).unique().scalars().first()
    if acct is None:
        raise ForbiddenException("No Leader account is linked to this user")
    return acct


def _live_count(db: Session, leader_id) -> int:
    return db.query(MemberRegistration).filter(MemberRegistration.leader_account_id == leader_id,
                                               MemberRegistration.status.in_(CAPACITY_STATUSES)).count()


def leader_stats(db: Session, acct: LeaderAccount) -> dict:
    rows = dict(db.query(MemberRegistration.status, func.count(MemberRegistration.id))
                .filter(MemberRegistration.leader_account_id == acct.id).group_by(MemberRegistration.status).all())
    assigned = sum(rows.get(s, 0) for s in CAPACITY_STATUSES)
    cap = settings.MEMBER_MAX_PER_LEADER
    return {"assigned_customers": assigned, "verified_customers": rows.get("APPROVED", 0),
            "pending_registrations": rows.get("DRAFT", 0) + rows.get("PENDING_APPROVAL", 0),
            "rejected_registrations": rows.get("REJECTED", 0),
            "capacity_limit": cap, "available_capacity": max(cap - assigned, 0)}


def _invitation_link(raw: str) -> str:
    return f"{settings.FRONTEND_BASE_URL.rstrip('/')}/register/member?invite={raw}"


def get_or_create_invitation(db: Session, acct: LeaderAccount, *, rotate: bool = False, actor_id=None) -> dict:
    if acct.status != "ACTIVE":
        raise ForbiddenException("Your Leader account is not active")
    now = now_utc()
    inv = db.query(LeaderInvitation).filter(LeaderInvitation.leader_account_id == acct.id,
                                            LeaderInvitation.revoked_at.is_(None)).first()
    if inv is not None and (rotate or as_aware(inv.expires_at) <= now or not inv.token_enc):
        inv.revoked_at = now
        db.flush()
        inv = None
    if inv is None:
        raw = secrets.token_urlsafe(32)                       # 256-bit
        inv = LeaderInvitation(leader_account_id=acct.id, token_hash=_h(raw), token_enc=fc.encrypt(raw),
                               expires_at=now + timedelta(days=settings.INVITATION_TOKEN_EXPIRE_DAYS), created_by=actor_id)
        db.add(inv)
        log_audit_event(db, user_id=actor_id, action="LEADER_INVITATION_ROTATED" if rotate else "LEADER_INVITATION_CREATED",
                        entity_name="leader_invitations", entity_id=acct.id, ip_address=None)
        db.commit()
        db.refresh(inv)
    raw = fc.decrypt(inv.token_enc)
    return {"invitation_link": _invitation_link(raw), "expires_at": as_aware(inv.expires_at).isoformat()}


def leader_members(db: Session, acct: LeaderAccount, *, page: int, page_size: int, status: Optional[str] = None):
    """Own records only. The query is scoped by leader_account_id; no ID from the client can widen it."""
    q = db.query(MemberRegistration).filter(MemberRegistration.leader_account_id == acct.id)
    if status:
        q = q.filter(MemberRegistration.status == status)
    total = q.count()
    rows = q.order_by(MemberRegistration.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    items = [{"id": str(r.id), "full_name": r.full_name, "mobile_masked": mask_mobile(r.mobile),
              "email_masked": mask_email(r.email), "status": r.status, "member_login_id": r.member_login_id,
              "tree_level": r.tree_level, "placement_side": r.placement_side,
              "mobile_verified": r.mobile_verified_at is not None, "email_verified": r.email_verified_at is not None,
              "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows]
    return items, total


def _next_tree_slot(db: Session, acct: LeaderAccount) -> tuple[Optional[UUID], str, int, Optional[int]]:
    """Return (parent_id, side, level, root_slot_no) of the next vacant breadth-first slot among approved members.

    First-level slots 1..allowed come first (2 by default, more only while an Admin grant is active); after that
    members fill the 1:2 slots under existing members.
    """
    from backend.app.services.leader_slot_service import allowed_root_slots
    rows = (db.query(MemberRegistration)
            .filter(MemberRegistration.leader_account_id == acct.id, MemberRegistration.status == "APPROVED")
            .order_by(MemberRegistration.tree_level, MemberRegistration.placement_side, MemberRegistration.created_at, MemberRegistration.id).all())
    by_id = {str(r.id): r for r in rows}
    taken_roots = {r.root_slot_no or {"LEFT": 1, "RIGHT": 2}.get(r.placement_side)
                   for r in rows if r.parent_registration_id is None}
    for slot_no in range(1, allowed_root_slots(db, acct.id) + 1):
        if slot_no not in taken_roots:
            return None, ("LEFT" if slot_no % 2 == 1 else "RIGHT"), 1, slot_no
    occupied: dict[str, set[str]] = {}
    for row in rows:
        if row.parent_registration_id is not None:
            occupied.setdefault(str(row.parent_registration_id), set()).add(row.placement_side)
    for r in rows:
        if r.tree_level >= 7:
            continue
        side = next((s for s in ("LEFT", "RIGHT") if s not in occupied.get(str(r.id), set())), None)
        if side:
            return r.id, side, r.tree_level + 1, None
    raise AppException("The Leader's 128-member tree is full.", 409, "LEADER_CAPACITY_REACHED")


def _tree_node(row: MemberRegistration, children: dict[str, list[MemberRegistration]]) -> dict:
    return {"registration_id": str(row.id), "member_login_id": row.member_login_id, "full_name": row.full_name,
            "status": row.status, "stage": row.tree_level, "placement_side": row.placement_side,
            "children": [_tree_node(c, children) for c in children.get(str(row.id), [])]}


def leader_tree(db: Session, acct: LeaderAccount) -> dict:
    rows = (db.query(MemberRegistration)
            .filter(MemberRegistration.leader_account_id == acct.id, MemberRegistration.status == "APPROVED")
            .order_by(MemberRegistration.tree_level, MemberRegistration.created_at, MemberRegistration.id).all())
    children: dict[str, list[MemberRegistration]] = {}
    roots = []
    for row in rows:
        if row.parent_registration_id:
            children.setdefault(str(row.parent_registration_id), []).append(row)
        else:
            roots.append(row)
    key = lambda r: (r.placement_side != "LEFT", str(r.created_at), str(r.id))
    for values in children.values(): values.sort(key=key)
    roots.sort(key=key)
    return {"scope": "LEADER", "leader": {"login_id": acct.login_id, "reference_id": acct.reference_id,
            "full_name": acct.user.full_name if acct.user else None},
            "member_count": len(rows), "capacity": settings.MEMBER_MAX_PER_LEADER,
            "children": [_tree_node(r, children) for r in roots]}


def member_tree(db: Session, user: User) -> dict:
    row = db.query(MemberRegistration).filter(MemberRegistration.user_id == user.id,
                                               MemberRegistration.status == "APPROVED").first()
    if row is None:
        raise NotFoundException("Your Member tree is not available")
    acct = db.get(LeaderAccount, row.leader_account_id)
    parent = db.get(MemberRegistration, row.parent_registration_id) if row.parent_registration_id else None
    children = (db.query(MemberRegistration).filter(MemberRegistration.parent_registration_id == row.id,
                MemberRegistration.status == "APPROVED").order_by(MemberRegistration.placement_side).all())
    def brief(item):
        return {"member_login_id": item.member_login_id, "full_name": item.full_name,
                "stage": item.tree_level, "placement_side": item.placement_side}
    return {"scope": "MEMBER", "leader": {"login_id": acct.login_id, "reference_id": acct.reference_id,
            "full_name": acct.user.full_name if acct.user else None} if acct else None,
            "parent": brief(parent) if parent else None, "self": brief(row),
            "direct_children": [brief(c) for c in children]}


# ------------------------------------------------------------------ public: invitation + draft
def _resolve_invitation(db: Session, token: str, ip: Optional[str], *, lock: bool) -> Tuple[LeaderInvitation, LeaderAccount]:
    _throttle_public(db, ip, "INVITATION")
    inv = db.query(LeaderInvitation).filter(LeaderInvitation.token_hash == _h(token)).first()
    if inv is None or inv.revoked_at is not None or as_aware(inv.expires_at) <= now_utc():
        raise _fail(db, ip, "INVITATION", "TOKEN_INVALID", GENERIC_INVITE_ERROR)
    q = select(LeaderAccount).where(LeaderAccount.id == inv.leader_account_id)
    if lock:
        q = q.with_for_update()
    acct = db.execute(q).unique().scalars().first()
    if acct is None or acct.status != "ACTIVE":
        raise _fail(db, ip, "INVITATION", "LEADER_NOT_ACTIVE", GENERIC_INVITE_ERROR)
    return inv, acct


def inspect_invitation(db: Session, token: str, ip: Optional[str]) -> dict:
    inv, acct = _resolve_invitation(db, token, ip, lock=False)
    full = _live_count(db, acct.id) >= settings.MEMBER_MAX_PER_LEADER
    return {"leader_name": acct.user.full_name, "leader_reference_id": acct.reference_id, "accepting_registrations": not full,
            "sensitive_fields": {"aadhaar": settings.COLLECT_AADHAAR, "pan": settings.COLLECT_AADHAAR or settings.COLLECT_BANK_DETAILS,
                                 "bank": settings.COLLECT_BANK_DETAILS},
            "privacy_notice_version": PRIVACY_NOTICE_VERSION, "terms_version": TERMS_VERSION}


def invitation_for_reference(db: Session, reference_id: str, ip: Optional[str]) -> dict:
    """Resolve the public Leader ID into the normal, capacity-checked invitation flow."""
    if ip:
        since = now_utc() - timedelta(minutes=settings.LOGIN_LOCKOUT_WINDOW_MINUTES)
        attempts = db.query(LoginAttempt).filter(LoginAttempt.kind == "INVITATION_LOOKUP",
            LoginAttempt.ip_address == ip, LoginAttempt.created_at >= since).count()
        if attempts >= settings.LOGIN_MAX_FAILED_PER_IP:
            raise AppException("Too many Leader reference lookups. Try again later.", 429, "TOO_MANY_ATTEMPTS")
        db.add(LoginAttempt(identifier_hash=hash_identifier("leader-reference-lookup"), ip_address=ip,
                            kind="INVITATION_LOOKUP", success=True, reason="REFERENCE_LOOKUP"))
        db.commit()
    acct = db.execute(select(LeaderAccount).where(
        LeaderAccount.reference_id == reference_id, LeaderAccount.status == "ACTIVE"
    )).unique().scalars().first()
    if acct is None:
        raise _fail(db, ip, "INVITATION_LOOKUP", "REFERENCE_INVALID", GENERIC_INVITE_ERROR)
    if _live_count(db, acct.id) >= settings.MEMBER_MAX_PER_LEADER:
        raise AppException("This Leader is not accepting new registrations right now.", 409, "LEADER_CAPACITY_REACHED")
    return {**get_or_create_invitation(db, acct), "leader_reference_id": acct.reference_id}


def _duplicate_check(db: Session, *, email: str, mobile: str, aadhaar_hash: Optional[str], pan_hash: Optional[str]) -> None:
    """One generic message: do not reveal WHICH identifier already exists."""
    msg = "An account or application already exists with these details. Contact your Leader or support."
    digits = mobile[3:]
    if db.query(User.id).filter(func.lower(User.email) == email).first() or \
       db.query(User.id).filter(User.phone.in_([mobile, digits])).first():
        raise ConflictException(msg)
    live = MemberRegistration.status.notin_(("REJECTED", "WITHDRAWN"))
    if db.query(MemberRegistration.id).filter(live, (MemberRegistration.email == email) | (MemberRegistration.mobile == mobile)).first():
        raise ConflictException(msg)
    if aadhaar_hash and db.query(MemberRegistration.id).filter(live, MemberRegistration.aadhaar_hash == aadhaar_hash).first():
        raise ConflictException(msg)
    if pan_hash and db.query(MemberRegistration.id).filter(live, MemberRegistration.pan_hash == pan_hash).first():
        raise ConflictException(msg)


def start_registration(db: Session, data: RegistrationStart, ip: Optional[str]) -> dict:
    inv, acct = _resolve_invitation(db, data.token, ip, lock=True)   # row lock serialises the capacity check
    if _live_count(db, acct.id) >= settings.MEMBER_MAX_PER_LEADER:
        raise AppException("This Leader is not accepting new registrations right now.", 409, "LEADER_CAPACITY_REACHED")
    if (data.aadhaar_number or data.pan_number) and not settings.COLLECT_AADHAAR:
        raise AppException("Identity numbers are not collected at registration.", 422, "FIELD_NOT_COLLECTED")
    if (data.bank_account_number or data.bank_ifsc or data.bank_name) and not settings.COLLECT_BANK_DETAILS:
        raise AppException("Bank details are not collected at registration.", 422, "FIELD_NOT_COLLECTED")
    email = str(data.email).lower().strip()
    a_hash = fc.blind_index("AADHAAR", data.aadhaar_number) if data.aadhaar_number else None
    p_hash = fc.blind_index("PAN", data.pan_number) if data.pan_number else None
    _duplicate_check(db, email=email, mobile=data.mobile, aadhaar_hash=a_hash, pan_hash=p_hash)

    access = secrets.token_urlsafe(32)
    reg = MemberRegistration(
        leader_account_id=acct.id, invitation_id=inv.id, access_token_hash=_h(access), status="DRAFT",
        full_name=data.full_name, father_or_spouse_name=data.father_or_spouse_name, dob=data.dob.isoformat(),
        gender=data.gender, mobile=data.mobile, email=email, address_line1=data.address_line1, city=data.city,
        state=data.state, postal_code=data.postal_code,
        aadhaar_enc=fc.encrypt(data.aadhaar_number), aadhaar_hash=a_hash,
        aadhaar_last4=data.aadhaar_number[-4:] if data.aadhaar_number else None,
        pan_enc=fc.encrypt(data.pan_number), pan_hash=p_hash,
        bank_account_enc=fc.encrypt(data.bank_account_number),
        bank_account_last4=data.bank_account_number[-4:] if data.bank_account_number else None,
        bank_ifsc=data.bank_ifsc, bank_name=data.bank_name)
    db.add(reg)
    try:
        db.flush()
    except IntegrityError as exc:                       # partial unique indexes: concurrent duplicate
        db.rollback()
        raise ConflictException("An account or application already exists with these details. Contact your Leader or support.") from exc
    _audit(db, None, "MEMBER_REGISTRATION_STARTED", reg, new={"leader": acct.reference_id, "mobile": mask_mobile(reg.mobile),
                                                                "has_aadhaar": bool(a_hash), "has_bank": bool(data.bank_account_number)}, ip=ip)
    db.commit()
    return {"registration_id": str(reg.id), "registration_token": access,   # shown exactly once
            "next": "VERIFY_MOBILE_AND_EMAIL"}


# ------------------------------------------------------------------ public: continue a draft
def resolve_registration(db: Session, reg_id: UUID, access_token: str, ip: Optional[str], *, lock: bool = False) -> MemberRegistration:
    _throttle_public(db, ip, "REGISTRATION")
    q = db.query(MemberRegistration).filter(MemberRegistration.id == reg_id)
    reg = (q.with_for_update() if lock else q).first()
    ok = reg is not None and secrets.compare_digest(reg.access_token_hash, _h(access_token or ""))
    if not ok:
        raise _fail(db, ip, "REGISTRATION", "TOKEN_INVALID", GENERIC_REG_ERROR)
    return reg


def status_out(reg: MemberRegistration) -> dict:
    return {"id": str(reg.id), "status": reg.status, "mobile_masked": mask_mobile(reg.mobile), "email_masked": mask_email(reg.email),
            "mobile_verified": reg.mobile_verified_at is not None, "email_verified": reg.email_verified_at is not None,
            "password_set": reg.password_hash is not None, "consent_accepted": reg.consent_accepted_at is not None,
            "status_reason": reg.status_reason if reg.status == "REJECTED" else None,
            "member_login_id": reg.member_login_id if reg.status == "APPROVED" else None,
            # Lets a resumed draft (page reload, invitation token already scrubbed from the URL) still submit consent.
            "privacy_notice_version": PRIVACY_NOTICE_VERSION, "terms_version": TERMS_VERSION}


def set_password(db: Session, reg: MemberRegistration, password: str, confirm: str) -> None:
    from backend.app.schemas.user import validate_password_strength
    if reg.status != "DRAFT":
        raise AppException("This registration can no longer be changed.", 409, "REGISTRATION_LOCKED")
    if reg.mobile_verified_at is None or reg.email_verified_at is None:
        raise AppException("Verify your mobile number and e-mail first.", 409, "VERIFY_FIRST")
    if password != confirm:
        raise AppException("The two passwords do not match.", 422, "PASSWORD_MISMATCH")
    try:
        validate_password_strength(password, forbidden=[reg.email.split("@")[0], reg.mobile[3:], reg.full_name.replace(" ", "")])
    except ValueError as exc:
        raise AppException(str(exc), 422, "WEAK_PASSWORD")
    reg.password_hash, reg.password_set_at = get_password_hash(password), now_utc()
    db.commit()


def submit(db: Session, reg: MemberRegistration, *, accept_privacy: bool, accept_terms: bool,
           privacy_version: str, terms_version: str, ip: Optional[str]) -> None:
    if reg.status != "DRAFT":
        raise AppException("This registration was already submitted.", 409, "ALREADY_SUBMITTED")
    if not (accept_privacy and accept_terms):
        raise AppException("You must accept the privacy notice and terms to continue.", 422, "CONSENT_REQUIRED")
    if (privacy_version, terms_version) != (PRIVACY_NOTICE_VERSION, TERMS_VERSION):
        raise AppException("The privacy notice or terms changed. Reload the page and review them again.", 409, "CONSENT_VERSION_STALE")
    if reg.mobile_verified_at is None or reg.email_verified_at is None or reg.password_hash is None:
        raise AppException("Complete mobile, e-mail and password steps first.", 409, "STEPS_INCOMPLETE")
    now = now_utc()
    reg.privacy_notice_version, reg.terms_version = privacy_version, terms_version
    reg.consent_accepted_at, reg.consent_ip = now, ip
    reg.status, reg.submitted_at = "PENDING_APPROVAL", now
    _audit(db, None, "MEMBER_REGISTRATION_SUBMITTED", reg, old={"status": "DRAFT"}, new={"status": "PENDING_APPROVAL"}, ip=ip)
    record_approval(db, subject_type="MEMBER", subject_id=reg.id, stage="SUBMITTED", decision="PENDING_APPROVAL")
    notify_admins(db, "New member registration", f"{reg.full_name} is waiting for Admin/KYC approval.",
                  dedupe_key=f"registration:{reg.id}:SUBMITTED")
    db.commit()


# ------------------------------------------------------------------ Admin
def _member_login_id(db: Session) -> Tuple[str, str, int]:
    dialect = db.get_bind().dialect.name
    if dialect == "postgresql":
        from sqlalchemy.dialects.postgresql import insert
    elif dialect == "sqlite":
        from sqlalchemy.dialects.sqlite import insert
    else:
        raise RuntimeError(f"No concurrency-safe Member ID allocator for dialect '{dialect}'")
    period = _period_for(None)
    stmt = insert(MemberIdCounter).values(period=period, last_value=1).on_conflict_do_update(
        index_elements=[MemberIdCounter.period], set_={"last_value": MemberIdCounter.last_value + 1}
    ).returning(MemberIdCounter.last_value)
    seq = int(db.execute(stmt).scalar_one())
    return f"MB-{period}-{seq:04d}", period, seq


def admin_list(db: Session, *, status: Optional[str], page: int, page_size: int):
    q = db.query(MemberRegistration)
    if status:
        q = q.filter(MemberRegistration.status == status)
    total = q.count()
    rows = q.order_by(MemberRegistration.submitted_at.desc().nullslast(), MemberRegistration.created_at.desc()) \
            .offset((page - 1) * page_size).limit(page_size).all()
    return [admin_view(db, r) for r in rows], total


def admin_view(db: Session, r: MemberRegistration) -> dict:
    """Admin sees MASKED sensitive values only. Full values need the audited reveal endpoint (SUPER_ADMIN)."""
    leader = db.get(LeaderAccount, r.leader_account_id)
    return {"id": str(r.id), "status": r.status, "status_reason": r.status_reason, "full_name": r.full_name,
            "father_or_spouse_name": r.father_or_spouse_name, "dob": r.dob, "gender": r.gender,
            "mobile": r.mobile, "email": r.email, "mobile_verified": r.mobile_verified_at is not None,
            "email_verified": r.email_verified_at is not None,
            "address": {"line1": r.address_line1, "city": r.city, "state": r.state, "postal_code": r.postal_code},
            "leader": {"login_id": leader.login_id, "reference_id": leader.reference_id} if leader else None,
            "tree": {"parent_registration_id": str(r.parent_registration_id) if r.parent_registration_id else None,
                     "stage": r.tree_level, "placement_side": r.placement_side},
            "aadhaar_masked": ("XXXX XXXX " + r.aadhaar_last4) if r.aadhaar_last4 else None,
            "pan_masked": fc.mask_pan(fc.decrypt(r.pan_enc)) if r.pan_enc else None,
            "bank": {"name": r.bank_name, "ifsc": r.bank_ifsc,
                     "account_masked": ("*" * 6 + r.bank_account_last4) if r.bank_account_last4 else None},
            "consent": {"privacy": r.privacy_notice_version, "terms": r.terms_version,
                        "at": r.consent_accepted_at.isoformat() if r.consent_accepted_at else None},
            "submitted_at": r.submitted_at.isoformat() if r.submitted_at else None,
            "member_login_id": r.member_login_id}


def _get_locked(db: Session, reg_id: UUID) -> MemberRegistration:
    reg = db.query(MemberRegistration).filter(MemberRegistration.id == reg_id).with_for_update().first()
    if reg is None:
        raise NotFoundException("Registration not found")
    return reg


def approve(db: Session, actor: User, reg_id: UUID, note: Optional[str], ip: Optional[str]) -> MemberRegistration:
    reg = _get_locked(db, reg_id)
    if reg.status != "PENDING_APPROVAL":
        raise AppException("Only registrations pending approval can be approved.", 409, "BAD_STATE")
    if reg.mobile_verified_at is None or reg.email_verified_at is None or reg.password_hash is None or reg.consent_accepted_at is None:
        raise AppException("Registration is missing a verification step.", 409, "STEPS_INCOMPLETE")
    leader = db.execute(select(LeaderAccount).where(LeaderAccount.id == reg.leader_account_id).with_for_update()).unique().scalars().first()
    if leader is None or leader.status != "ACTIVE":
        raise AppException("The owning Leader is not active; reassign or hold this application.", 409, "LEADER_NOT_ACTIVE")
    role = db.query(Role).filter(Role.name == "MEMBER").first()
    if role is None:
        raise AppException("System roles are not seeded", 500, "ROLES_NOT_SEEDED")
    if db.query(User.id).filter((func.lower(User.email) == reg.email) | (User.phone.in_([reg.mobile, reg.mobile[3:]]))).first():
        raise ConflictException("A user with this e-mail or mobile already exists")
    login_id, period, seq = _member_login_id(db)
    parent_id, placement_side, tree_level, root_slot_no = _next_tree_slot(db, leader)
    now = now_utc()
    user = User(email=reg.email, phone=reg.mobile, full_name=reg.full_name, hashed_password=reg.password_hash,
                is_active=True, is_verified=True, login_id=login_id, roles=[role], password_changed_at=now)
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    old = {"status": reg.status}
    reg.status, reg.status_reason, reg.decided_by, reg.decided_at = "APPROVED", note, actor.id, now
    reg.user_id, reg.member_login_id, reg.id_period, reg.id_seq, reg.activated_at = user.id, login_id, period, seq, now
    reg.parent_registration_id, reg.placement_side, reg.tree_level = parent_id, placement_side, tree_level
    reg.root_slot_no = root_slot_no
    reg.password_hash = None                    # the hash now lives only on the user row
    reg.version += 1
    record_approval(db, subject_type="MEMBER", subject_id=reg.id, stage="ADMIN_KYC", decision="APPROVED", actor_user_id=actor.id, reason=note)
    _audit(db, actor.id, "MEMBER_REGISTRATION_APPROVED", reg, old=old,
           new={"status": "APPROVED", "member_login_id": login_id, "parent_registration_id": str(parent_id) if parent_id else None,
                "tree_level": tree_level, "placement_side": placement_side, "root_slot_no": root_slot_no}, ip=ip)
    notify_user(db, leader.user_id, "Member approved", f"{reg.full_name} is now an active member ({login_id}).",
                dedupe_key=f"registration:{reg.id}:APPROVED:leader")
    notify_user(db, user.id, "Member account approved",
                f"Your Member account is active. Login ID: {login_id}. Placement: Stage {tree_level}, {placement_side}.",
                dedupe_key=f"registration:{reg.id}:APPROVED:member")
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("Could not activate: duplicate e-mail, mobile or login ID") from exc
    # Phase 27 part 3: e-mail the Member ID. Best effort AFTER the commit - a mail problem never undoes an approval.
    try:
        notification_delivery.send_member_welcome(to_email=reg.email, full_name=reg.full_name, login_id=login_id)
    except Exception:  # noqa: BLE001
        logger.error("Member ID e-mail could not be written or sent")
    return reg


def reject(db: Session, actor: User, reg_id: UUID, reason: str, ip: Optional[str]) -> MemberRegistration:
    reg = _get_locked(db, reg_id)
    if reg.status != "PENDING_APPROVAL":
        raise AppException("Only registrations pending approval can be rejected.", 409, "BAD_STATE")
    reason = (reason or "").strip()
    if len(reason) < 5:
        raise AppException("A rejection reason is required.", 422, "REASON_REQUIRED")
    old = {"status": reg.status}
    reg.status, reg.status_reason, reg.decided_by, reg.decided_at = "REJECTED", reason, actor.id, now_utc()
    reg.password_hash = None
    reg.version += 1
    record_approval(db, subject_type="MEMBER", subject_id=reg.id, stage="ADMIN_KYC", decision="REJECTED", actor_user_id=actor.id, reason=reason)
    _audit(db, actor.id, "MEMBER_REGISTRATION_REJECTED", reg, old=old, new={"status": "REJECTED", "reason": reason}, ip=ip)
    leader = db.get(LeaderAccount, reg.leader_account_id)
    if leader is not None:           # the Leader is told THAT it was rejected; the reason stays with Admin and the applicant
        notify_user(db, leader.user_id, "Member registration rejected", f"The registration of {reg.full_name} was not approved.",
                    dedupe_key=f"registration:{reg.id}:REJECTED:leader")
    db.commit()
    return reg


def reveal_sensitive(db: Session, actor: User, reg_id: UUID, ip: Optional[str]) -> dict:
    """SUPER_ADMIN only (enforced in the endpoint). Every reveal is audited; response is no-store."""
    reg = db.query(MemberRegistration).filter(MemberRegistration.id == reg_id).first()
    if reg is None:
        raise NotFoundException("Registration not found")
    out = {"aadhaar": fc.decrypt(reg.aadhaar_enc), "pan": fc.decrypt(reg.pan_enc), "bank_account": fc.decrypt(reg.bank_account_enc)}
    _audit(db, actor.id, "MEMBER_SENSITIVE_DATA_REVEALED", reg, new={"fields": [k for k, v in out.items() if v]}, ip=ip)
    db.commit()
    return out
