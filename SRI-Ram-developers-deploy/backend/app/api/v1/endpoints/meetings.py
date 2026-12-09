"""Phase 22 part 2 - Leader meetings, attendance and absence follow-up.

  /admin/meetings/...    ADMIN / SUPER_ADMIN with ``meetings:manage``: create (one-off or weekly), cancel, mark attendance, follow up
  /leader/meetings       LEADER with ``meetings:read_own``: own invitations + own attendance only (scope from the token)

Absence NEVER blocks, reduces or confiscates commission and never changes a Leader's status: this module has no code
path to money, brokerage, customers or account status. Every write is audited.
"""
from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.roles import ADMIN_ROLES, LEADER
from backend.app.models.auth import User
from backend.app.models.meeting import Meeting
from backend.app.schemas.base import APIResponse
from backend.app.services import meeting_service as ms
from backend.app.services import portfolio_service as ps

admin = APIRouter()
leader = APIRouter()

AdminRole = Depends(require_roles(ADMIN_ROLES))
Manage = Depends(require_permissions("meetings:manage"))


def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


class MeetingIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    agenda: Optional[str] = Field(None, max_length=4000)
    location: Optional[str] = Field(None, max_length=255)
    first_starts_at: datetime
    duration_minutes: int = Field(60, ge=5, le=600)
    recurrence: Literal["NONE", "WEEKLY"] = "NONE"
    repeat_until: Optional[datetime] = None
    audience: Literal["ALL_ACTIVE", "SELECTED"] = "ALL_ACTIVE"
    leader_account_ids: List[UUID] = Field(default_factory=list, max_length=ms.MAX_INVITEES)

    @model_validator(mode="after")
    def _title_not_blank(self):
        if not self.title.strip():
            raise ValueError("title must not be blank")
        return self


class AttendanceEntry(BaseModel):
    leader_account_id: UUID
    status: Literal["PRESENT", "ABSENT", "EXCUSED"]
    note: Optional[str] = Field(None, max_length=1000)


class AttendanceIn(BaseModel):
    entries: List[AttendanceEntry] = Field(min_length=1, max_length=ms.MAX_INVITEES)


class FollowupIn(BaseModel):
    followup_status: Literal["OPEN", "CONTACTED", "CLOSED"]
    note: Optional[str] = Field(None, max_length=1000)


# ------------------------------------------------------------------ admin (static paths first, then /{id})
@admin.post("", status_code=201)
def create_meeting(body: MeetingIn, request: Request, response: Response, _r: User = AdminRole, user: User = Manage,
                   db: Session = Depends(get_db)):
    _no_store(response)
    m = ms.create_meeting(db, actor=user, title=body.title, agenda=body.agenda, location=body.location,
                          first_starts_at=body.first_starts_at, duration_minutes=body.duration_minutes,
                          recurrence=body.recurrence, repeat_until=body.repeat_until, audience=body.audience,
                          leader_ids=body.leader_account_ids, ip=_ip(request))
    db.commit()
    return APIResponse(success=True, message="Meeting created", data=ms.meeting_out(ms.get_meeting(db, m.id)))


@admin.get("")
def list_meetings(response: Response, status: Optional[Literal["ACTIVE", "CANCELLED"]] = None,
                  page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
                  _r: User = AdminRole, _p: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    q = db.query(Meeting)
    if status:
        q = q.filter(Meeting.status == status)
    total = q.count()
    rows = q.order_by(Meeting.first_starts_at.desc(), Meeting.id).offset((page - 1) * page_size).limit(page_size).all()
    return APIResponse(success=True, message="Meetings", data=[ms.meeting_out(m, with_sessions=False) for m in rows],
                       meta={"total": total, "page": page, "page_size": page_size})


@admin.get("/followups")
def followups(response: Response, followup_status: Optional[Literal["OPEN", "CONTACTED", "CLOSED"]] = "OPEN",
              page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
              _r: User = AdminRole, _p: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    items, total = ms.followup_queue(db, status=followup_status, page=page, page_size=page_size)
    return APIResponse(success=True, message="Absence follow-up queue", data=items,
                       meta={"total": total, "page": page, "page_size": page_size})


@admin.patch("/attendance/{attendance_id}/followup")
def update_followup(attendance_id: UUID, body: FollowupIn, request: Request, response: Response,
                    _r: User = AdminRole, user: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    row = ms.update_followup(db, actor=user, attendance_id=attendance_id, status=body.followup_status, note=body.note, ip=_ip(request))
    db.commit()
    return APIResponse(success=True, message="Follow-up updated",
                       data={"attendance_id": str(row.id), "followup_status": row.followup_status, "followup_note": row.followup_note})


@admin.get("/sessions/{session_id}")
def session_detail(session_id: UUID, response: Response, _r: User = AdminRole, _p: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Session attendance", data=ms.session_detail(db, ms.get_session(db, session_id)))


class MinutesIn(BaseModel):
    minutes: str = Field(min_length=1, max_length=8000)


@admin.put("/sessions/{session_id}/minutes")
def save_minutes(session_id: UUID, body: MinutesIn, request: Request, response: Response,
                 _r: User = AdminRole, user: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    session = ms.get_session(db, session_id)
    return APIResponse(success=True, message="Minutes saved", data=ms.set_minutes(db, actor=user, session=session, minutes=body.minutes, ip=_ip(request)))


@admin.put("/sessions/{session_id}/attendance")
def mark_attendance(session_id: UUID, body: AttendanceIn, request: Request, response: Response,
                    _r: User = AdminRole, user: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    session = ms.get_session(db, session_id)
    result = ms.mark_attendance(db, actor=user, session=session,
                                entries=[e.model_dump() for e in body.entries], ip=_ip(request))
    db.commit()
    return APIResponse(success=True, message="Attendance saved", data={**result, **ms.session_detail(db, session)["summary"]})


@admin.post("/sessions/{session_id}/cancel")
def cancel_session(session_id: UUID, request: Request, response: Response, _r: User = AdminRole, user: User = Manage,
                   db: Session = Depends(get_db)):
    _no_store(response)
    ms.cancel_session(db, actor=user, session=ms.get_session(db, session_id), ip=_ip(request))
    db.commit()
    return APIResponse(success=True, message="Session cancelled", data={"session_id": str(session_id)})


@admin.get("/{meeting_id}")
def get_meeting(meeting_id: UUID, response: Response, _r: User = AdminRole, _p: User = Manage, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Meeting", data=ms.meeting_out(ms.get_meeting(db, meeting_id)))


@admin.post("/{meeting_id}/cancel")
def cancel_meeting(meeting_id: UUID, request: Request, response: Response, _r: User = AdminRole, user: User = Manage,
                   db: Session = Depends(get_db)):
    _no_store(response)
    n = ms.cancel_meeting(db, actor=user, meeting=ms.get_meeting(db, meeting_id), ip=_ip(request))
    db.commit()
    return APIResponse(success=True, message="Meeting cancelled", data={"meeting_id": str(meeting_id), "sessions_cancelled": n})


# ------------------------------------------------------------------ leader (own scope only)
@leader.get("")
def my_meetings(response: Response, user: User = Depends(require_roles([LEADER])),
                _p: User = Depends(require_permissions("meetings:read_own")), db: Session = Depends(get_db)):
    _no_store(response)
    acct = ps.leader_account_for(db, user)
    return APIResponse(success=True, message="Your meetings", data=ms.leader_meetings(db, acct))
