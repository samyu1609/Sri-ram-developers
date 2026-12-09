"""Phase 22 - in-app notification centre: creation (idempotent) and reading.

Duplicate prevention: pass ``dedupe_key`` naming the EVENT ("payment:<id>:VERIFIED"). The pair (user, key) is UNIQUE in
the database, so a retried request, a replayed webhook or two racing workers produce one notification, not two.
The insert runs in a SAVEPOINT: losing the race rolls back only that insert, never the caller's transaction.

Outbound e-mail / SMS / push are NOT sent from here; they need a configured provider (see docs/rework).
"""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.models.system import Notification

NOTIFICATION_TYPES = ("INFO", "REGISTRATION", "PAYMENT", "BOOKING", "DOCUMENT", "MEETING", "PORTFOLIO", "SECURITY")


def create_notification(db: Session, user_id, title: str, message: str, kind: str = "INFO",
                        dedupe_key: Optional[str] = None) -> bool:
    """Add one notification to the caller's transaction. Returns False when ``dedupe_key`` was already used for this user."""
    key = (dedupe_key or "").strip()[:120] or None
    if key is None:
        db.add(Notification(user_id=user_id, title=title[:200], message=message, notification_type=kind))
        return True
    exists = db.query(Notification.id).filter(Notification.user_id == user_id, Notification.dedupe_key == key).first()
    if exists is not None:
        return False
    try:
        with db.begin_nested():
            db.add(Notification(user_id=user_id, title=title[:200], message=message, notification_type=kind, dedupe_key=key))
            db.flush()
    except IntegrityError:
        return False       # another request created it between our check and our insert
    return True


def unread_count(db: Session, user_id) -> int:
    return db.query(func.count(Notification.id)).filter(
        Notification.user_id == user_id, Notification.is_read.is_(False)).scalar() or 0


def notification_out(row: Notification) -> dict:
    return {
        "id": str(row.id), "title": row.title, "message": row.message, "notification_type": row.notification_type,
        "is_read": bool(row.is_read), "read_at": row.read_at.isoformat() if row.read_at else None,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def mark_read(db: Session, user_id, notification_id) -> Optional[Notification]:
    row = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == user_id).first()
    if row is not None and not row.is_read:
        row.is_read, row.read_at = True, datetime.now(timezone.utc)
    return row


def mark_all_read(db: Session, user_id) -> int:
    n = db.query(Notification).filter(Notification.user_id == user_id, Notification.is_read.is_(False)).update(
        {Notification.is_read: True, Notification.read_at: datetime.now(timezone.utc)}, synchronize_session=False)
    return int(n or 0)
