"""Shared transaction helpers for auditable member and leader registration workflows."""
import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional
from sqlalchemy.orm import Session
from backend.app.core.roles import ADMIN_ROLES
from backend.app.models.auth import Role, User
from backend.app.models.registration import RegistrationActivationToken, RegistrationApprovalHistory
from backend.app.models.system import Notification


def record_approval(
    db: Session,
    *,
    subject_type: str,
    subject_id: object,
    stage: str,
    decision: str,
    actor_user_id: Optional[object] = None,
    reason: Optional[str] = None,
) -> RegistrationApprovalHistory:
    row = RegistrationApprovalHistory(
        subject_type=subject_type,
        subject_id=str(subject_id),
        stage=stage,
        decision=decision,
        reason=reason,
        actor_user_id=actor_user_id,
    )
    db.add(row)
    return row


def notify_user(db: Session, user_id: object, title: str, message: str, kind: str = "REGISTRATION",
                dedupe_key: Optional[str] = None) -> None:
    """Add an in-app notification. ``dedupe_key`` (the event's name) makes it idempotent: see notification_service."""
    from backend.app.services.notification_service import create_notification
    create_notification(db, user_id, title, message, kind, dedupe_key)


def notify_admins(db: Session, title: str, message: str, dedupe_key: Optional[str] = None) -> None:
    admins = (
        db.query(User)
        .join(User.roles)
        .filter(Role.name.in_(ADMIN_ROLES), User.is_active.is_(True))
        .distinct()
        .all()
    )
    for admin in admins:
        notify_user(db, admin.id, title, message, dedupe_key=dedupe_key)


def issue_activation_token(db: Session, user_id: object, purpose: str, *, hours: int = 24) -> tuple[str, datetime]:
    now = datetime.now(timezone.utc)
    db.query(RegistrationActivationToken).filter(
        RegistrationActivationToken.user_id == user_id,
        RegistrationActivationToken.used_at.is_(None),
    ).update({RegistrationActivationToken.used_at: now}, synchronize_session=False)
    raw_token = secrets.token_urlsafe(36)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    expires_at = now + timedelta(hours=hours)
    db.add(RegistrationActivationToken(
        user_id=user_id,
        purpose=purpose,
        token_hash=token_hash,
        expires_at=expires_at,
    ))
    return raw_token, expires_at


def hash_activation_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
