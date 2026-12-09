"""Phase 26 - Announcements, Leader insights (health score, payment-due) and the commission statement PDF.

  /admin/announcements        ADMIN / SUPER_ADMIN   create, list, withdraw
  /leader/insights/...        the logged-in LEADER  (own team only; the Leader always comes from the token)
  /leader/announcements       LEADER
  /member/announcements       MEMBER
"""
from datetime import datetime
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.roles import ADMIN_ROLES, LEADER, MEMBER
from backend.app.models.auth import User
from backend.app.schemas.base import APIResponse
from backend.app.services import announcement_service as ann
from backend.app.services import leader_insights_service as ins
from backend.app.services import portfolio_service as ps

admin = APIRouter()
leader = APIRouter()
member = APIRouter()

AdminRole = Depends(require_roles(ADMIN_ROLES))


def _ns(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def _ok(message: str, data=None):
    return APIResponse(success=True, message=message, data=data)


class AnnouncementIn(BaseModel):
    title: str = Field(min_length=3, max_length=150)
    body: str = Field(min_length=3, max_length=4000)
    audience: Literal["LEADERS", "MEMBERS", "ALL"] = "ALL"
    expires_at: Optional[datetime] = None


@admin.get("")
def admin_list(response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Announcements", ann.list_admin(db))


@admin.post("", status_code=201)
def admin_create(body: AnnouncementIn, request: Request, response: Response, user: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    ip = request.client.host if request.client else None
    return _ok("Announcement published", ann.create(db, user, title=body.title, body=body.body, audience=body.audience,
                                                    expires_at=body.expires_at, ip=ip))


@admin.post("/{announcement_id}/withdraw")
def admin_withdraw(announcement_id: UUID, request: Request, response: Response, user: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    ip = request.client.host if request.client else None
    return _ok("Announcement withdrawn", ann.withdraw(db, user, announcement_id, ip))


def _leader_user(user: User = Depends(require_roles([LEADER])), _p: User = Depends(require_permissions("portfolio:read_own"))) -> User:
    return user


Lead = Depends(_leader_user)


@leader.get("/insights")
def leader_insights(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Your team insights", ins.insights(db, ps.leader_account_for(db, user)))


@leader.get("/statement.pdf")
def leader_statement(response: Response, year: Optional[int] = Query(None, ge=2020, le=2100),
                     user: User = Lead, db: Session = Depends(get_db)):
    pdf = ins.statement_pdf(db, ps.leader_account_for(db, user), year)
    return Response(content=pdf, media_type="application/pdf",
                    headers={"Content-Disposition": "inline; filename=commission-statement.pdf", "Cache-Control": "no-store"})


@leader.get("/announcements")
def leader_announcements(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Announcements", ann.list_for(db, "LEADERS"))


@member.get("/announcements")
def member_announcements(response: Response, user: User = Depends(require_roles([MEMBER])), db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Announcements", ann.list_for(db, "MEMBERS"))
