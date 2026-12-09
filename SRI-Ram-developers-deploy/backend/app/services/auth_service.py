"""Portal login, session issuance, refresh rotation, logout and password reset."""
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from uuid import UUID, uuid4

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, UnauthorizedException
from backend.app.core.portals import (
    PORTAL_DASHBOARD_PATH, PORTAL_LABEL, check_portal_entry, resolve_portal,
)
from backend.app.core.roles import MEMBER, ROLE_PERMISSIONS, normalize_roles
from backend.app.core.security import (
    create_access_token, generate_opaque_token, get_password_hash, hash_identifier,
    hash_token, verify_password,
)
from backend.app.models.auth import User
from backend.app.models.auth_security import AuthRefreshToken, LoginAttempt, RevokedToken
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.employee import Employee
from backend.app.models.membership import BuyerProfile
from backend.app.models.registration import RegistrationActivationToken
from backend.app.services.audit_service import log_audit_event
from backend.app.services import notification_delivery

RESET_PURPOSE = "RESET"
GENERIC_BAD_CREDENTIALS = "Invalid Login ID/email or password"
_dummy_hash: Optional[str] = None


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def as_aware(dt: Optional[datetime]) -> Optional[datetime]:
    """SQLite returns naive datetimes; treat them as UTC."""
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _dummy_verify(password: str) -> None:
    """Burn comparable CPU time when the account does not exist (timing equalisation)."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = get_password_hash("timing-equalisation-placeholder")
    verify_password(password, _dummy_hash)


# ---------------------------------------------------------------- identifier lookup
def find_user_by_identifier(db: Session, identifier: str) -> Optional[User]:
    """Resolve an email, mobile number, or assigned Login ID to a user.

    Login ID sources, in order: users.login_id, then the existing business codes
    (leader partner_code, member buyer_code, employee_id_code) so accounts created
    before Phase 17 can sign in without waiting for a backfill.
    """
    ident = identifier.strip()
    if "@" in ident:
        return db.query(User).filter(func.lower(User.email) == ident.lower()).first()
    digits = "".join(ch for ch in ident if ch.isdigit())
    if len(digits) >= 10:
        # Mobile numbers may be entered with spaces, +91, or punctuation. Compare their
        # normalized digits in Python so this remains portable across SQLite/PostgreSQL.
        candidates = db.query(User).filter(User.phone.is_not(None)).all()
        mobile_key = digits[-10:]
        matches = [u for u in candidates if "".join(ch for ch in (u.phone or "") if ch.isdigit())[-10:] == mobile_key]
        if len(matches) == 1:
            return matches[0]
    code = ident.upper()
    user = db.query(User).filter(User.login_id == code).first()
    if user:
        return user
    for model, col in ((ChannelPartner, ChannelPartner.partner_code),
                       (BuyerProfile, BuyerProfile.buyer_code),
                       (Employee, Employee.employee_id_code)):
        row = db.query(model).filter(func.upper(col) == code).first()
        if row is not None and getattr(row, "user_id", None):
            found = db.query(User).filter(User.id == row.user_id).first()
            if found:
                return found
    return None


# ---------------------------------------------------------------- throttling
def _record_attempt(db: Session, *, ident_hash: str, ip: Optional[str], portal: Optional[str],
                    success: bool, reason: str, kind: str = "LOGIN") -> None:
    db.add(LoginAttempt(identifier_hash=ident_hash, ip_address=ip, portal=portal,
                        kind=kind, success=success, reason=reason))


def _failures_since(db: Session, *, kind: str, ident_hash: Optional[str] = None, ip: Optional[str] = None) -> Tuple[int, Optional[datetime]]:
    window_start = now_utc() - timedelta(minutes=settings.LOGIN_LOCKOUT_WINDOW_MINUTES)
    q = db.query(LoginAttempt).filter(LoginAttempt.kind == kind, LoginAttempt.created_at >= window_start)
    if ident_hash:
        q = q.filter(LoginAttempt.identifier_hash == ident_hash)
        last_ok = (db.query(func.max(LoginAttempt.created_at))
                   .filter(LoginAttempt.kind == kind, LoginAttempt.identifier_hash == ident_hash,
                           LoginAttempt.success.is_(True)).scalar())
        if last_ok is not None:
            q = q.filter(LoginAttempt.created_at > last_ok)
    if ip:
        q = q.filter(LoginAttempt.ip_address == ip)
    # Only genuine credential failures count toward lockout. A correct password sent to the
    # wrong portal, or to an inactive/pending account, must not lock a legitimate user out.
    q = q.filter(LoginAttempt.success.is_(False), LoginAttempt.reason.in_(("BAD_PASSWORD", "UNKNOWN_IDENTIFIER")))
    rows = q.order_by(LoginAttempt.created_at.asc()).all()
    return len(rows), (as_aware(rows[0].created_at) if rows else None)


def _enforce_throttle(db: Session, *, ident_hash: str, ip: Optional[str]) -> None:
    n_ident, first_ident = _failures_since(db, kind="LOGIN", ident_hash=ident_hash)
    n_ip, first_ip = _failures_since(db, kind="LOGIN", ip=ip) if ip else (0, None)
    if n_ident >= settings.LOGIN_MAX_FAILED_ATTEMPTS or n_ip >= settings.LOGIN_MAX_FAILED_PER_IP:
        first = first_ident if n_ident >= settings.LOGIN_MAX_FAILED_ATTEMPTS else first_ip
        unlock = (first or now_utc()) + timedelta(minutes=settings.LOGIN_LOCKOUT_WINDOW_MINUTES)
        wait = max(1, int((unlock - now_utc()).total_seconds()))
        # Same answer whether or not the account exists: no enumeration through lockout.
        raise AppException(
            f"Too many failed sign-in attempts. Try again in about {max(1, wait // 60 + (1 if wait % 60 else 0))} minute(s).",
            status_code=429, error_code="TOO_MANY_ATTEMPTS", details={"retry_after_seconds": wait},
        )


# ---------------------------------------------------------------- session issuance
def effective_permissions(role_names, portal: Optional[str]) -> list:
    from backend.app.core.portals import strip_admin_authority
    roles = normalize_roles(strip_admin_authority(role_names, portal))
    perms: set = set()
    for r in roles:
        perms |= ROLE_PERMISSIONS.get(r, set())
    return ["*"] if "*" in perms else sorted(perms)


def issue_session(db: Session, user: User, portal: str, ip: Optional[str]) -> dict:
    role_names = [r.name for r in user.roles]
    access = create_access_token(
        subject=str(user.id),
        claims={"email": user.email, "portal": portal, "roles": role_names},
    )
    refresh_plain = generate_opaque_token()
    db.add(AuthRefreshToken(
        user_id=user.id, family_id=uuid4(), token_hash=hash_token(refresh_plain), portal=portal,
        expires_at=now_utc() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS), ip_address=ip,
    ))
    return {
        "access_token": access,
        "refresh_token": refresh_plain,
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        "portal": portal,
        "dashboard_path": PORTAL_DASHBOARD_PATH[portal],
        "permissions": effective_permissions(role_names, portal),
    }


# ---------------------------------------------------------------- login
def portal_login(db: Session, *, identifier: str, password: str, portal: Optional[str], ip: Optional[str]) -> Tuple[User, dict]:
    ident_hash = hash_identifier(identifier)
    _enforce_throttle(db, ident_hash=ident_hash, ip=ip)

    user = find_user_by_identifier(db, identifier)
    if user is None:
        _dummy_verify(password)
        _fail(db, ident_hash, ip, portal, "UNKNOWN_IDENTIFIER", None)
        raise UnauthorizedException(GENERIC_BAD_CREDENTIALS)
    if not verify_password(password, user.hashed_password):
        _fail(db, ident_hash, ip, portal, "BAD_PASSWORD", user)
        raise UnauthorizedException(GENERIC_BAD_CREDENTIALS)

    # Password is correct from here on, so specific reasons can be disclosed safely.
    if not user.is_active:
        _fail(db, ident_hash, ip, portal, "INACTIVE", user)
        raise AppException("This account is inactive. Contact the administrator.", 401, "ACCOUNT_INACTIVE")

    role_names = [r.name for r in user.roles]
    if portal is None:
        portal = resolve_portal(role_names).portal
        if portal is None:
            _fail(db, ident_hash, ip, None, "NO_PORTAL_ROLE", user)
            raise AppException("This account has no portal access assigned. Contact the administrator.", 403, "NO_PORTAL_ROLE")
    allowed, reason = check_portal_entry(role_names, portal)
    if not allowed:
        _fail(db, ident_hash, ip, portal, reason, user)
        if reason == "NO_PORTAL_ROLE":
            raise AppException("This account has no portal access assigned. Contact the administrator.", 403, "NO_PORTAL_ROLE")
        res = resolve_portal(role_names)
        mine = ", ".join(PORTAL_LABEL[p] for p in res.eligible_portals)
        raise AppException(
            f"This account cannot sign in to the {PORTAL_LABEL.get(portal, portal)} portal. Use the {mine} portal.",
            403, "PORTAL_MISMATCH", details={"eligible_portals": list(res.eligible_portals)},
        )

    if MEMBER in normalize_roles(role_names) and not user.is_verified:
        _fail(db, ident_hash, ip, portal, "PENDING_APPROVAL", user)
        raise AppException("Your membership is pending approval.", 401, "ACCOUNT_PENDING_APPROVAL")

    user.last_login_at = now_utc()
    _record_attempt(db, ident_hash=ident_hash, ip=ip, portal=portal, success=True, reason="OK")
    session = issue_session(db, user, portal, ip)
    log_audit_event(db, user_id=user.id, action="LOGIN", entity_name="users", entity_id=user.id,
                    new_values={"portal": portal, "roles": role_names}, ip_address=ip)
    db.commit()
    return user, session


def _fail(db: Session, ident_hash: str, ip: Optional[str], portal: Optional[str], reason: str, user: Optional[User]) -> None:
    _record_attempt(db, ident_hash=ident_hash, ip=ip, portal=portal, success=False, reason=reason)
    log_audit_event(db, user_id=user.id if user else None, action="LOGIN_FAILED", entity_name="users",
                    entity_id=user.id if user else None,
                    new_values={"portal": portal, "reason": reason, "identifier_hash": ident_hash[:16]}, ip_address=ip)
    db.commit()  # must persist even though the caller raises


# ---------------------------------------------------------------- refresh / logout
def refresh_session(db: Session, *, refresh_token: str, ip: Optional[str]) -> Tuple[User, dict]:
    row = db.query(AuthRefreshToken).filter(AuthRefreshToken.token_hash == hash_token(refresh_token)).first()
    if row is None:
        raise UnauthorizedException("Session expired. Please sign in again.")
    if row.revoked_at is not None:
        # A rotated/revoked token was replayed: assume theft and kill the whole session family.
        reuse = row.revoked_reason == "ROTATED"
        if reuse:
            _revoke_family(db, row.family_id, "REUSE")
            log_audit_event(db, user_id=row.user_id, action="REFRESH_REUSE_DETECTED", entity_name="users",
                            entity_id=row.user_id, new_values={"portal": row.portal}, ip_address=ip)
        db.commit()
        raise UnauthorizedException("Session expired. Please sign in again.")
    if as_aware(row.expires_at) <= now_utc():
        raise UnauthorizedException("Session expired. Please sign in again.")

    user = db.query(User).filter(User.id == row.user_id).first()
    if user is None or not user.is_active:
        _revoke_family(db, row.family_id, "LOGOUT")
        db.commit()
        raise UnauthorizedException("Session expired. Please sign in again.")
    allowed, _ = check_portal_entry([r.name for r in user.roles], row.portal)
    if not allowed:
        _revoke_family(db, row.family_id, "LOGOUT")
        db.commit()
        raise UnauthorizedException("Your access to this portal has changed. Please sign in again.")

    row.revoked_at, row.revoked_reason = now_utc(), "ROTATED"
    role_names = [r.name for r in user.roles]
    access = create_access_token(subject=str(user.id), claims={"email": user.email, "portal": row.portal, "roles": role_names})
    new_plain = generate_opaque_token()
    db.add(AuthRefreshToken(
        user_id=user.id, family_id=row.family_id, token_hash=hash_token(new_plain), portal=row.portal,
        expires_at=row.expires_at, ip_address=ip,   # absolute session limit: expiry is NOT extended on rotation
    ))
    db.commit()
    return user, {
        "access_token": access, "refresh_token": new_plain,
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60, "portal": row.portal,
        "dashboard_path": PORTAL_DASHBOARD_PATH[row.portal],
        "permissions": effective_permissions(role_names, row.portal),
    }


def _revoke_family(db: Session, family_id: UUID, reason: str) -> None:
    db.query(AuthRefreshToken).filter(
        AuthRefreshToken.family_id == family_id, AuthRefreshToken.revoked_at.is_(None)
    ).update({"revoked_at": now_utc(), "revoked_reason": reason}, synchronize_session=False)


def revoke_all_for_user(db: Session, user_id: UUID, reason: str) -> None:
    db.query(AuthRefreshToken).filter(
        AuthRefreshToken.user_id == user_id, AuthRefreshToken.revoked_at.is_(None)
    ).update({"revoked_at": now_utc(), "revoked_reason": reason}, synchronize_session=False)


def logout(db: Session, *, access_payload: Optional[dict], refresh_token: Optional[str], ip: Optional[str]) -> None:
    user_id = None
    if access_payload and access_payload.get("jti"):
        exp = datetime.fromtimestamp(int(access_payload["exp"]), tz=timezone.utc)
        try:
            user_id = UUID(str(access_payload.get("sub")))
        except ValueError:
            user_id = None
        if db.get(RevokedToken, access_payload["jti"]) is None:
            db.add(RevokedToken(jti=access_payload["jti"], user_id=user_id, revoked_at=now_utc(), expires_at=exp))
    if refresh_token:
        row = db.query(AuthRefreshToken).filter(AuthRefreshToken.token_hash == hash_token(refresh_token)).first()
        if row is not None:
            user_id = user_id or row.user_id
            _revoke_family(db, row.family_id, "LOGOUT")
    if user_id:
        log_audit_event(db, user_id=user_id, action="LOGOUT", entity_name="users", entity_id=user_id, ip_address=ip)
    # opportunistic purge of expired revocation rows
    db.query(RevokedToken).filter(RevokedToken.expires_at < now_utc()).delete(synchronize_session=False)
    db.commit()


# ---------------------------------------------------------------- password reset
def request_password_reset(db: Session, *, identifier: str, ip: Optional[str]) -> None:
    """Always returns normally; the caller sends the same response whether or not a user exists."""
    ident_hash = hash_identifier(identifier)
    window_start = now_utc() - timedelta(minutes=settings.LOGIN_LOCKOUT_WINDOW_MINUTES)
    recent = db.query(LoginAttempt).filter(
        LoginAttempt.kind == "RESET_REQUEST", LoginAttempt.identifier_hash == ident_hash,
        LoginAttempt.created_at >= window_start).count()
    _record_attempt(db, ident_hash=ident_hash, ip=ip, portal=None, success=False, reason="REQUESTED", kind="RESET_REQUEST")
    if recent >= settings.PASSWORD_RESET_MAX_REQUESTS:
        db.commit()
        return
    user = find_user_by_identifier(db, identifier)
    if user is None or not user.is_active:
        db.commit()
        return
    db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.user_id == user.id, RegistrationActivationToken.purpose == RESET_PURPOSE,
        RegistrationActivationToken.used_at.is_(None)).update({"used_at": now_utc()}, synchronize_session=False)
    plain = generate_opaque_token()
    db.add(RegistrationActivationToken(
        user_id=user.id, purpose=RESET_PURPOSE, token_hash=hash_token(plain),
        expires_at=now_utc() + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES)))
    log_audit_event(db, user_id=user.id, action="PASSWORD_RESET_REQUESTED", entity_name="users", entity_id=user.id, ip_address=ip)
    db.commit()
    notification_delivery.send_password_reset(to_email=user.email, full_name=user.full_name, token=plain)


def reset_password(db: Session, *, token: str, new_password: str, ip: Optional[str]) -> User:
    from backend.app.schemas.user import validate_password_strength
    row = db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.token_hash == hash_token(token),
        RegistrationActivationToken.purpose == RESET_PURPOSE).first()
    if row is None or row.used_at is not None or as_aware(row.expires_at) <= now_utc():
        raise AppException("This reset link is invalid or has expired. Request a new one.", 400, "RESET_TOKEN_INVALID")
    user = db.query(User).filter(User.id == row.user_id).first()
    if user is None or not user.is_active:
        raise AppException("This reset link is invalid or has expired. Request a new one.", 400, "RESET_TOKEN_INVALID")
    try:
        validate_password_strength(new_password, forbidden=[user.email.split("@")[0], user.login_id or ""])
    except ValueError as exc:
        raise AppException(str(exc), 422, "WEAK_PASSWORD")
    user.hashed_password = get_password_hash(new_password)
    user.password_changed_at = now_utc()
    user.tokens_valid_after = now_utc()          # invalidates every access token issued before now
    row.used_at = now_utc()
    revoke_all_for_user(db, user.id, "PASSWORD_RESET")
    log_audit_event(db, user_id=user.id, action="PASSWORD_RESET_COMPLETED", entity_name="users", entity_id=user.id, ip_address=ip)
    db.commit()
    return user
