"""Phase 25 parts 4C + 5 - Admin Team view, stage rule, commission (gated), land holdings, meeting reminders.

  /admin/leader-ops/...   ADMIN / SUPER_ADMIN (commission sign-off: SUPER_ADMIN only)
  /leader/ops/...         the logged-in LEADER only; the Leader is always derived from the token
  /member/land            the logged-in MEMBER only

Static paths are declared before parametrised ones. Every write is audited and answers Cache-Control: no-store.
"""
from datetime import date
from decimal import Decimal
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import NotFoundException
from backend.app.core.roles import ADMIN_ROLES, LEADER, MEMBER, SUPER_ADMIN
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.schemas.base import APIResponse
from backend.app.services import leader_commission_service as cs
from backend.app.services import leader_stage_service as stage
from backend.app.services import leader_team_service as team
from backend.app.services import meeting_reminder_service as reminders
from backend.app.services import portfolio_service as ps

admin = APIRouter()
leader = APIRouter()
member = APIRouter()

AdminRole = Depends(require_roles(ADMIN_ROLES))
SuperOnly = Depends(require_roles([SUPER_ADMIN]))


def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


def _ns(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def _acct(db: Session, leader_id: UUID) -> LeaderAccount:
    a = db.get(LeaderAccount, leader_id)
    if a is None:
        raise NotFoundException("Leader not found")
    return a


def _ok(message: str, data=None, **meta):
    return APIResponse(success=True, message=message, data=data, meta=meta or None)


class SignoffIn(BaseModel):
    reference: str = Field(min_length=3, max_length=120)
    signed_by_name: str = Field(min_length=3, max_length=150)
    note: Optional[str] = Field(None, max_length=2000)


class ReasonIn(BaseModel):
    reason: str = Field(min_length=10, max_length=2000)


class CalcIn(BaseModel):
    booking_id: UUID


class CommissionDecisionIn(BaseModel):
    decision: Literal["APPROVE", "PAY", "REJECT"]
    payout_reference: Optional[str] = Field(None, max_length=80)
    reason: Optional[str] = Field(None, max_length=2000)


class PromoteIn(BaseModel):
    note: Optional[str] = Field(None, max_length=1000)


class LandIn(BaseModel):
    member_registration_id: Optional[UUID] = None        # empty = the Leader's own holding
    land_record_id: Optional[UUID] = None
    description: str = Field(min_length=3, max_length=255)
    area_sqft: Optional[Decimal] = Field(None, gt=0, max_digits=12, decimal_places=2)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    reference_number: Optional[str] = Field(None, max_length=80)
    invested_on: date


class LandDecisionIn(BaseModel):
    decision: Literal["VERIFY", "CANCEL"]
    reason: Optional[str] = Field(None, max_length=2000)


# ------------------------------------------------------------------ admin: meeting reminders
@admin.post("/meeting-reminders/run")
def run_reminders(request: Request, response: Response, user: User = AdminRole, _p: User = Depends(require_permissions("meetings:manage")),
                  db: Session = Depends(get_db)):
    _ns(response)
    result = reminders.run_reminders(db)
    db.commit()
    return _ok("Meeting reminders processed", result)


# ------------------------------------------------------------------ admin: commission engine + records
@admin.get("/commission/engine")
def engine(response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Commission engine state", cs.engine_state(db))


@admin.post("/commission/signoff")
def signoff(body: SignoffIn, request: Request, response: Response, user: User = SuperOnly, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Legal sign-off recorded", cs.record_signoff(db, user, body.reference, body.signed_by_name, body.note, _ip(request)))


@admin.post("/commission/signoff/revoke")
def signoff_revoke(body: ReasonIn, request: Request, response: Response, user: User = SuperOnly, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Legal sign-off revoked", cs.revoke_signoff(db, user, body.reason, _ip(request)))


@admin.get("/commissions")
def commissions(response: Response, status: Optional[Literal["CALCULATED", "APPROVED", "PAID", "REJECTED"]] = None,
                leader_id: Optional[UUID] = None, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
                _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    items, total, by = cs.list_admin(db, status=status, leader_id=leader_id, page=page, page_size=page_size)
    return _ok("Leader commissions", items, total=total, page=page, page_size=page_size, by_status=by)


@admin.get("/commissions/preview/{booking_id}")
def commission_preview(booking_id: UUID, response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Commission preview", cs.preview(db, booking_id))


@admin.post("/commissions/calculate", status_code=201)
def commission_calculate(body: CalcIn, request: Request, response: Response, user: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Commission calculated", cs.calculate(db, user, body.booking_id, _ip(request)))


@admin.post("/commissions/{commission_id}/decision")
def commission_decision(commission_id: UUID, body: CommissionDecisionIn, request: Request, response: Response,
                        user: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Commission updated", cs.decide(db, user, commission_id, body.decision, reference=body.payout_reference,
                                               reason=body.reason, ip=_ip(request)))


# ------------------------------------------------------------------ admin: one Leader's team, stage, land
@admin.get("/leaders/{leader_id}/team/tree")
def admin_team_tree(leader_id: UUID, response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    """Phase 19 binary tree (member_registrations) of ANY Leader - the same source the Leader sees. Admin always sees money."""
    _ns(response)
    return _ok("Leader team tree", team.team_tree(db, _acct(db, leader_id), visible=True))


@admin.get("/leaders/{leader_id}/team/members/{reg_id}")
def admin_team_member(leader_id: UUID, reg_id: UUID, response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Team member detail", team.member_detail(db, _acct(db, leader_id), reg_id, visible=True))


@admin.get("/leaders/{leader_id}/stage")
def admin_stage(leader_id: UUID, response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Leader stage", stage.overview(db, _acct(db, leader_id)))


@admin.post("/leaders/{leader_id}/stage/promote")
def admin_promote(leader_id: UUID, body: PromoteIn, request: Request, response: Response, user: User = AdminRole,
                  db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Leader promoted", stage.promote(db, user, _acct(db, leader_id), body.note, _ip(request)))


@admin.get("/leaders/{leader_id}/land")
def admin_land(leader_id: UUID, response: Response, _u: User = AdminRole, db: Session = Depends(get_db)):
    _ns(response)
    _acct(db, leader_id)
    return _ok("Land holdings", cs.land_for_admin(db, leader_id))


@admin.post("/leaders/{leader_id}/land", status_code=201)
def admin_land_record(leader_id: UUID, body: LandIn, request: Request, response: Response, user: User = AdminRole,
                      db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Land holding recorded", cs.land_record(
        db, user, _acct(db, leader_id), member_registration_id=body.member_registration_id, land_record_id=body.land_record_id,
        description=body.description, area_sqft=body.area_sqft, amount=body.amount, reference_number=body.reference_number,
        invested_on=body.invested_on, ip=_ip(request)))


@admin.post("/land/{holding_id}/decision")
def admin_land_decision(holding_id: UUID, body: LandDecisionIn, request: Request, response: Response, user: User = AdminRole,
                        db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Land holding updated", cs.land_decide(db, user, holding_id, body.decision, body.reason, _ip(request)))


# ------------------------------------------------------------------ leader (own account only)
def _leader_user(user: User = Depends(require_roles([LEADER])), _p: User = Depends(require_permissions("portfolio:read_own"))) -> User:
    return user


Lead = Depends(_leader_user)


@leader.get("/stage")
def leader_stage(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Your stage", stage.overview(db, ps.leader_account_for(db, user)))


@leader.get("/commissions")
def leader_commissions(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Your commissions", cs.leader_view(db, ps.leader_account_for(db, user)))


@leader.get("/land")
def leader_land(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Land holdings of you and your team", cs.land_for_leader(db, ps.leader_account_for(db, user)))


# ------------------------------------------------------------------ member (own only)
@member.get("")
def member_land(response: Response, user: User = Depends(require_roles([MEMBER])), db: Session = Depends(get_db)):
    _ns(response)
    return _ok("Your land holdings", cs.land_for_member(db, user))
