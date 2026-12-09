"""Phase 22 - the signed-in user's notification centre. A user can only ever see and change their OWN notifications."""
from datetime import date, datetime, time, timedelta, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_user
from backend.app.core.database import get_db
from backend.app.core.exceptions import NotFoundException
from backend.app.models.auth import User
from backend.app.models.system import Notification
from backend.app.schemas.base import APIResponse
from backend.app.services import notification_service as svc

router = APIRouter()


def _day_start(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


@router.get("")
def list_notifications(
    unread_only: bool = Query(False),
    notification_type: Optional[str] = Query(None, pattern="^[A-Z_]{3,30}$"),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None, description="Inclusive"),
    page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db), user: User = Depends(get_current_active_user),
):
    q = db.query(Notification).filter(Notification.user_id == user.id)
    if unread_only:
        q = q.filter(Notification.is_read.is_(False))
    if notification_type:
        q = q.filter(Notification.notification_type == notification_type)
    if date_from:
        q = q.filter(Notification.created_at >= _day_start(date_from))
    if date_to:
        q = q.filter(Notification.created_at < _day_start(date_to) + timedelta(days=1))
    total = q.count()
    rows = (q.order_by(Notification.created_at.desc(), Notification.id)
            .offset((page - 1) * page_size).limit(page_size).all())
    return APIResponse(success=True, message=f"Retrieved {len(rows)} notifications",
                       data=[svc.notification_out(r) for r in rows],
                       meta={"page": page, "page_size": page_size, "total": total,
                             "total_pages": max((total + page_size - 1) // page_size, 1),
                             "unread_count": svc.unread_count(db, user.id)})


@router.get("/unread-count")
def get_unread_count(db: Session = Depends(get_db), user: User = Depends(get_current_active_user)):
    return APIResponse(success=True, message="Unread notifications", data={"unread_count": svc.unread_count(db, user.id)})


@router.post("/read-all")
def read_all(db: Session = Depends(get_db), user: User = Depends(get_current_active_user)):
    n = svc.mark_all_read(db, user.id)
    db.commit()
    return APIResponse(success=True, message=f"{n} notification(s) marked as read", data={"marked": n, "unread_count": 0})


@router.patch("/{notification_id}/read")
def read_one(notification_id: UUID, db: Session = Depends(get_db), user: User = Depends(get_current_active_user)):
    row = svc.mark_read(db, user.id, notification_id)
    if row is None:
        raise NotFoundException("Notification not found")
    db.commit()
    return APIResponse(success=True, message="Notification marked as read", data=svc.notification_out(row))
