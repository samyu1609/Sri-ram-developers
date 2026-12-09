from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.core.security import decode_access_token
from backend.app.core.exceptions import UnauthorizedException, ForbiddenException
from backend.app.core.portals import check_portal_entry, strip_admin_authority
from backend.app.core.roles import has_permission, normalize_roles
from backend.app.models.auth import User
from backend.app.models.auth_security import RevokedToken

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def _bind_session(db: Session, user: User, payload: dict) -> None:
    """Apply per-token checks and remember the session's portal on the user instance."""
    jti = payload.get("jti")
    if jti and db.get(RevokedToken, jti) is not None:
        raise UnauthorizedException("Session has been signed out. Please sign in again.")
    cutoff = user.tokens_valid_after
    if cutoff is not None:
        cutoff = cutoff if cutoff.tzinfo else cutoff.replace(tzinfo=timezone.utc)
        if int(payload.get("iat", 0)) < int(cutoff.timestamp()):
            raise UnauthorizedException("Session is no longer valid. Please sign in again.")
    portal = payload.get("portal")
    if portal:
        allowed, _ = check_portal_entry([r.name for r in (user.roles or [])], portal)
        if not allowed:
            # Role/portal changed after the token was issued (e.g. admin demoted).
            raise UnauthorizedException("Your access has changed. Please sign in again.")
    # Tokens minted before Phase 17 carry no portal claim and keep working unchanged.
    user._session_portal = portal
    user._session_payload = payload


def get_current_user(
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme),
) -> User:
    if not token:
        raise UnauthorizedException("Authentication token required")
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise UnauthorizedException("Invalid or expired authentication token")
    if payload.get("typ", "access") != "access":
        raise UnauthorizedException("Invalid authentication token type")

    try:
        user_uuid = UUID(str(payload["sub"]))
    except ValueError as exc:
        raise UnauthorizedException("Invalid authentication token subject") from exc

    user = db.query(User).filter(User.id == user_uuid).first()
    if not user:
        raise UnauthorizedException("User no longer exists")
    _bind_session(db, user, payload)
    return user


def get_optional_current_user(
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme),
) -> Optional[User]:
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return None
    try:
        user_uuid = UUID(str(payload["sub"]))
    except ValueError:
        return None
    user = db.query(User).filter(User.id == user_uuid, User.is_active.is_(True)).first()
    if user is None:
        return None
    try:
        _bind_session(db, user, payload)
    except UnauthorizedException:
        return None
    return user


def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_active:
        raise ForbiddenException("User account is inactive")
    if "MEMBER" in get_user_roles(current_user) and not current_user.is_verified:
        raise ForbiddenException("Membership account is pending approval")
    return current_user


def get_user_roles(user: User) -> set[str]:
    """Extract normalized role identifiers assigned to `user`."""
    raw = [r.name for r in (user.roles or [])]
    # A session opened on a non-admin portal never carries admin-family authority.
    scoped = strip_admin_authority(raw, getattr(user, "_session_portal", None))
    return normalize_roles(scoped)


def require_roles(allowed_roles: List[str]):
    """Enforce case-insensitive RBAC role check."""
    allowed_set = normalize_roles(allowed_roles)

    def role_checker(user: User = Depends(get_current_active_user)) -> User:
        user_roles = get_user_roles(user)
        if not user_roles.intersection(allowed_set):
            raise ForbiddenException(
                f"Operation requires one of the following roles: {', '.join(sorted(allowed_set))}"
            )
        return user

    return role_checker


def require_permissions(*permission_codes: str):
    """Enforce fine-grained permission check via seeded Role permissions and RBAC matrix."""
    def permission_checker(user: User = Depends(get_current_active_user)) -> User:
        user_role_names = get_user_roles(user)
        # Only roles that survive portal scoping may contribute DB permissions.
        active_roles = get_user_roles(user)
        db_perm_codes = {
            p.code
            for role in (user.roles or [])
            if role.name.strip().upper() in active_roles
            for p in getattr(role, "permissions", []) or []
        }
        for code in permission_codes:
            if code in db_perm_codes or has_permission(user_role_names, code):
                return user
        raise ForbiddenException(
            f"Operation requires permission: {', '.join(permission_codes)}"
        )

    return permission_checker
