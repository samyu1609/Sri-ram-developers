"""Phase 26 - Admin announcements for Leaders and Members. Withdrawn, never deleted. Every write is audited."""
from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID

from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.app.core.exceptions import AppException, NotFoundException
from backend.app.models.announcement import Announcement
from backend.app.models.auth import User
from backend.app.services.audit_service import log_audit_event
from backend.app.services.auth_service import now_utc

ENTITY = "announcements"


def out(a: Announcement) -> dict:
    return {"id": str(a.id), "title": a.title, "body": a.body, "audience": a.audience, "is_active": bool(a.is_active),
            "expires_at": a.expires_at.isoformat() if a.expires_at else None,
            "created_at": a.created_at.isoformat() if a.created_at else None,
            "withdrawn_at": a.withdrawn_at.isoformat() if a.withdrawn_at else None}


def create(db: Session, actor: User, *, title: str, body: str, audience: str, expires_at: Optional[datetime], ip: Optional[str]) -> dict:
    title, body = (title or "").strip(), (body or "").strip()
    if len(title) < 3 or len(body) < 3:
        raise AppException("Title and message are required.", 422, "ANNOUNCEMENT_EMPTY")
    if audience not in ("LEADERS", "MEMBERS", "ALL"):
        raise AppException("Audience must be LEADERS, MEMBERS or ALL.", 422, "BAD_AUDIENCE")
    if expires_at is not None and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at is not None and expires_at <= now_utc():
        raise AppException("The expiry must be in the future.", 422, "BAD_EXPIRY")
    a = Announcement(title=title, body=body, audience=audience, expires_at=expires_at, is_active=True, created_by=actor.id)
    db.add(a)
    db.flush()
    log_audit_event(db, user_id=actor.id, action="ANNOUNCEMENT_CREATED", entity_name=ENTITY, entity_id=a.id,
                    new_values={"title": title, "audience": audience}, ip_address=ip)
    db.commit()
    db.refresh(a)
    return out(a)


def withdraw(db: Session, actor: User, announcement_id: UUID, ip: Optional[str]) -> dict:
    a = db.query(Announcement).filter(Announcement.id == announcement_id).with_for_update().first()
    if a is None:
        raise NotFoundException("Announcement not found")
    if a.is_active:
        a.is_active, a.withdrawn_by, a.withdrawn_at = False, actor.id, now_utc()
        log_audit_event(db, user_id=actor.id, action="ANNOUNCEMENT_WITHDRAWN", entity_name=ENTITY, entity_id=a.id,
                        old_values={"is_active": True}, new_values={"is_active": False}, ip_address=ip)
        db.commit()
        db.refresh(a)
    return out(a)


def list_admin(db: Session) -> List[dict]:
    return [out(a) for a in db.query(Announcement).order_by(Announcement.created_at.desc()).limit(200).all()]


def list_for(db: Session, audience: str) -> List[dict]:
    """Live notices for LEADERS or MEMBERS (audience ALL is included for both)."""
    now = now_utc()
    rows = (db.query(Announcement)
            .filter(Announcement.is_active.is_(True), Announcement.audience.in_((audience, "ALL")),
                    or_(Announcement.expires_at.is_(None), Announcement.expires_at > now))
            .order_by(Announcement.created_at.desc()).limit(50).all())
    return [out(a) for a in rows]
