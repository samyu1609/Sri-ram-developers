from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, oauth2_scheme, require_roles
from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, ROLE_PERMISSIONS, SUPER_ADMIN
from backend.app.core.portals import PORTAL_DASHBOARD_PATH, resolve_portal
from backend.app.core.security import decode_access_token
from backend.app.models.auth import Role, User
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.system import Notification
from backend.app.schemas.base import APIResponse
from backend.app.schemas.user import (
    ForgotPasswordRequest, LoginRequest, LogoutRequest, MeResponse, RefreshRequest,
    ResetPasswordRequest, TokenResponse, UserCreate, UserResponse,
)
from backend.app.services import auth_service
from backend.app.services.auth_service import effective_permissions
from backend.app.services.audit_service import log_audit_event

router = APIRouter()


@router.post("/register", response_model=APIResponse[UserResponse], status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """Legacy password-first signup is disabled; members must submit a pending application."""
    raise AppException(
        "Password setup is available only after member application approval. Use /api/v1/membership/apply.",
        status_code=410,
        error_code="REGISTRATION_WORKFLOW_REQUIRED",
    )


COOKIE_TRANSPORT_HEADER = "x-auth-transport"


def _wants_cookie(request: Request) -> bool:
    """Browser clients opt in with ``X-Auth-Transport: cookie``. A custom header cannot be sent
    cross-site without a CORS preflight, which doubles as the CSRF guard for /refresh."""
    return request.headers.get(COOKIE_TRANSPORT_HEADER, "").lower() == "cookie"


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME, token,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path=settings.REFRESH_COOKIE_PATH, httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE, samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME, path=settings.REFRESH_COOKIE_PATH,
        httponly=True, secure=settings.REFRESH_COOKIE_SECURE, samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


def _client_ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


def _me_payload(user: User, portal: Optional[str]) -> MeResponse:
    """Build the identity payload the frontend relies on (portal + permissions come from the server)."""
    res = resolve_portal([r.name for r in user.roles])
    active = portal if portal in res.eligible_portals else res.portal
    # Build from UserResponse so the ORM relationship User.profile is never validated against the str field.
    data = MeResponse(**UserResponse.model_validate(user).model_dump())
    data.portal = active
    data.eligible_portals = list(res.eligible_portals)
    data.profile = res.profile
    data.dashboard_path = PORTAL_DASHBOARD_PATH.get(active) if active else None
    data.permissions = effective_permissions([r.name for r in user.roles], active)
    return data


@router.post("/login", response_model=APIResponse[TokenResponse])
def login(login_data: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    """Portal-aware sign-in with Login ID or email.

    The selected portal is validated on the server BEFORE any token is issued; a role
    mismatch never produces a token (previously the browser discarded it after the fact).
    """
    user, session = auth_service.portal_login(
        db,
        identifier=login_data.identifier,
        password=login_data.password,
        portal=login_data.portal,
        ip=_client_ip(request),
    )
    use_cookie = _wants_cookie(request)
    if use_cookie:
        _set_refresh_cookie(response, session["refresh_token"])
    return APIResponse(
        success=True,
        message="Authentication successful",
        data=TokenResponse(
            access_token=session["access_token"],
            refresh_token=None if use_cookie else session["refresh_token"],
            token_type="bearer",
            expires_in=session["expires_in"],
            portal=session["portal"],
            dashboard_path=session["dashboard_path"],
            permissions=session["permissions"],
            user=UserResponse.model_validate(user),
        ),
    )


@router.post("/refresh", response_model=APIResponse[TokenResponse])
def refresh(request: Request, response: Response, body: Optional[RefreshRequest] = None, db: Session = Depends(get_db)):
    """Rotate the refresh token and mint a new access token. A replayed token kills the session.

    The token comes from the HttpOnly cookie (browser) or the request body (scripts)."""
    use_cookie = _wants_cookie(request)
    token = (body.refresh_token if body else None) or (request.cookies.get(settings.REFRESH_COOKIE_NAME) if use_cookie else None)
    if not token:
        raise AppException("Session expired. Please sign in again.", status_code=401, error_code="INVALID_REFRESH_TOKEN")
    try:
        user, session = auth_service.refresh_session(db, refresh_token=token, ip=_client_ip(request))
    except AppException as exc:
        if not use_cookie:
            raise
        # An exception handler discards headers set on the injected Response, so build the
        # error reply here and clear the dead/replayed cookie on it.
        from fastapi.responses import JSONResponse
        err = JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "error": {"code": exc.error_code, "message": exc.message, "details": None}},
        )
        _clear_refresh_cookie(err)
        return err
    if use_cookie:
        _set_refresh_cookie(response, session["refresh_token"])
    return APIResponse(
        success=True,
        message="Session refreshed",
        data=TokenResponse(
            access_token=session["access_token"],
            refresh_token=None if use_cookie else session["refresh_token"],
            expires_in=session["expires_in"],
            portal=session["portal"],
            dashboard_path=session["dashboard_path"],
            permissions=session["permissions"],
            user=UserResponse.model_validate(user),
        ),
    )


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    body: Optional[LogoutRequest] = None,
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    """Revoke the presented access token and the refresh-token family. Idempotent; always 200."""
    payload = decode_access_token(token) if token else None
    auth_service.logout(
        db,
        access_payload=payload,
        refresh_token=(body.refresh_token if body else None) or request.cookies.get(settings.REFRESH_COOKIE_NAME),
        ip=_client_ip(request),
    )
    _clear_refresh_cookie(response)
    return APIResponse(success=True, message="Signed out", data=None)


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    """Always answers the same way so it cannot be used to discover which accounts exist."""
    auth_service.request_password_reset(db, identifier=body.identifier, ip=_client_ip(request))
    return APIResponse(
        success=True,
        message="If an account matches, a password reset link has been sent to its registered email.",
        data=None,
    )


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    auth_service.reset_password(db, token=body.token, new_password=body.new_password, ip=_client_ip(request))
    return APIResponse(success=True, message="Password updated. Please sign in with your new password.", data=None)


@router.get("/me", response_model=APIResponse[MeResponse])
def get_current_user_profile(current_user: User = Depends(get_current_active_user)):
    """Authenticated identity, resolved portal and effective permissions for this session."""
    return APIResponse(
        success=True,
        message="Profile retrieved",
        data=_me_payload(current_user, getattr(current_user, "_session_portal", None)),
    )


@router.get("/notifications")
def list_my_notifications(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    total = query.count()
    rows = query.order_by(Notification.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(success=True, message=f"Retrieved {len(rows)} notifications", data=[{
        "id": str(row.id), "title": row.title, "message": row.message,
        "notification_type": row.notification_type, "is_read": row.is_read,
        "created_at": row.created_at.isoformat(),
    } for row in rows], meta={"total": total, "skip": skip, "limit": limit})


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    row = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == current_user.id).first()
    if not row:
        raise NotFoundException("Notification not found")
    row.is_read = True
    from datetime import datetime, timezone
    row.read_at = datetime.now(timezone.utc)
    db.commit()
    return APIResponse(success=True, message="Notification marked as read", data={"id": str(row.id), "is_read": True})


@router.get("/roles")
def list_roles(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """List system RBAC roles and effective permission mappings."""
    roles = db.query(Role).order_by(Role.name.asc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(roles)} roles",
        data=[
            {
                "id": str(r.id),
                "name": r.name,
                "display_name": r.display_name,
                "description": r.description,
                "permissions": sorted(
                    {p.code for p in (r.permissions or [])} or ROLE_PERMISSIONS.get(r.name.upper(), set())
                ),
            }
            for r in roles
        ],
    )


@router.get("/users", response_model=APIResponse[List[UserResponse]])
def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    role_filter: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin: List users in system."""
    query = db.query(User)
    if is_active is not None:
        query = query.filter(User.is_active.is_(is_active))
    if role_filter:
        query = query.filter(User.roles.any(Role.name == role_filter.strip().upper()))
    total = query.count()
    rows = query.order_by(User.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} users",
        data=[UserResponse.model_validate(u) for u in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.patch("/users/{user_id}/verification", response_model=APIResponse[UserResponse])
def update_user_verification(
    user_id: UUID,
    is_verified: bool = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin-controlled approval gate for member accounts; changes are audited."""
    user = db.query(User).filter(User.id == user_id).with_for_update().first()
    if not user:
        raise NotFoundException("User not found")
    old_value = user.is_verified
    user.is_verified = is_verified
    log_audit_event(
        db,
        user_id=current_user.id,
        action="USER_VERIFICATION_UPDATE",
        entity_name="users",
        entity_id=user.id,
        old_values={"is_verified": old_value},
        new_values={"is_verified": is_verified},
    )
    db.commit()
    db.refresh(user)
    return APIResponse(success=True, message="User verification status updated", data=UserResponse.model_validate(user))


@router.patch("/users/{user_id}/role")
def update_user_role(
    user_id: UUID,
    role_name: str = Query(
        ...,
        pattern="^(SUPER_ADMIN|ADMIN|LEADER|MEMBER|STAFF|DIRECTOR|ACCOUNTS|SALES_EXEC|RERA_AGENT|CUSTOMER|super_admin|admin|leader|member|staff|director|accounts|sales_exec|rera_agent|customer)$",
    ),
    replace_existing: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin / Super Admin: Assign compliant ERP role to user and record audit log."""
    canonical = role_name.strip().upper()
    actor_roles = get_user_roles(current_user)
    if canonical == SUPER_ADMIN and SUPER_ADMIN not in actor_roles:
        raise ForbiddenException("Only SUPER_ADMIN may assign the SUPER_ADMIN role")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise NotFoundException("User not found")

    role = db.query(Role).filter(Role.name == canonical).first()
    if not role:
        raise NotFoundException(f"Role {canonical} not found")

    if canonical in {"LEADER", "RERA_AGENT"}:
        verified_partner = db.query(ChannelPartner).filter(
            ChannelPartner.user_id == user.id,
            ChannelPartner.verification_status == "VERIFIED",
            ChannelPartner.is_active.is_(True),
        ).first()
        if not verified_partner:
            raise ForbiddenException("LEADER/RERA_AGENT access requires an active, verified RERA channel partner")

    old_roles = [r.name for r in user.roles]
    if replace_existing:
        if canonical in {"LEADER", "RERA_AGENT"}:
            compatibility_role_name = "RERA_AGENT" if canonical == "LEADER" else "LEADER"
            compatibility_role = db.query(Role).filter(Role.name == compatibility_role_name).first()
            user.roles = [role, compatibility_role] if compatibility_role else [role]
        else:
            user.roles = [role]
        if canonical in {"LEADER", "RERA_AGENT"}:
            compatibility_role_name = "RERA_AGENT" if canonical == "LEADER" else "LEADER"
            compatibility_role = db.query(Role).filter(Role.name == compatibility_role_name).first()
            if compatibility_role and compatibility_role not in user.roles:
                user.roles.append(compatibility_role)
    else:
        if role not in user.roles:
            user.roles.append(role)
        if canonical in {"LEADER", "RERA_AGENT"}:
            compatibility_role_name = "RERA_AGENT" if canonical == "LEADER" else "LEADER"
            compatibility_role = db.query(Role).filter(Role.name == compatibility_role_name).first()
            if compatibility_role and compatibility_role not in user.roles:
                user.roles.append(compatibility_role)

    log_audit_event(
        db,
        user_id=current_user.id,
        action="UPDATE_ROLE",
        entity_name="users",
        entity_id=user.id,
        old_values={"roles": old_roles},
        new_values={"roles": [r.name for r in user.roles]},
    )
    db.commit()
    return APIResponse(success=True, message=f"Role {canonical} assigned to {user.full_name}")
