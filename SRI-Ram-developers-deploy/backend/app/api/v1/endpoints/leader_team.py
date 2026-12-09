"""Phase 25 part 3 - Leader team drill-down (read only).

  /api/v1/leader/team/tree             approved binary tree + payment brief per node
  /api/v1/leader/team/members/{id}     one member: details, upline, bookings, milestones, payments, receipts
  /api/v1/leader/team/payments         per-member payment table (health filter, search, paging)
  /api/v1/leader/team/activity         what the downline is doing
  /api/v1/leader/team/directory        ALL members (<=128) with full details; filters + sort (Phase 27 part 2)
  /api/v1/leader/team/directory.csv    same list as a CSV download (formula-injection safe)
  /api/v1/leader/team/payment-list     recent member payments, each with a receipt flag
  /api/v1/leader/team/payments/{id}/receipt.pdf   receipt of ONE member payment (own members only)

LEADER only, and the caller's own LeaderAccount is derived from the token: no endpoint takes a Leader id, so a Leader
can never read another Leader's team. A member id of someone else's team answers 404, same as an unknown id.
"""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.roles import LEADER
from backend.app.models.auth import User
from backend.app.schemas.base import APIResponse
from backend.app.services import leader_fee_service as fee_svc
from backend.app.services import leader_team_service as svc
from backend.app.services import portfolio_service as ps

router = APIRouter()


def _leader_user(user: User = Depends(require_roles([LEADER])),
                 _perm: User = Depends(require_permissions("portfolio:read_own"))) -> User:
    return user


Lead = Depends(_leader_user)


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


@router.get("/tree")
def tree(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Your team tree", data=svc.team_tree(db, ps.leader_account_for(db, user)))


@router.get("/members/{reg_id}")
def member(reg_id: UUID, response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Team member detail",
                       data=svc.member_detail(db, ps.leader_account_for(db, user), reg_id))


@router.get("/payments")
def payments(response: Response, health: Optional[str] = Query(None, pattern="^(NO_BOOKING|OVERDUE|ON_TRACK|COMPLETED)$"),
             q: Optional[str] = Query(None, max_length=100), page: int = Query(1, ge=1),
             page_size: int = Query(20, ge=1, le=100), user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    items, total, visible = svc.payment_table(db, ps.leader_account_for(db, user), health=health, q=q, page=page, page_size=page_size)
    return APIResponse(success=True, message="Member payment table", data=items,
                       meta={"page": page, "page_size": page_size, "total": total, "money_visible": visible})


@router.get("/activity")
def activity(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Downline activity", data=svc.downline_activity(db, ps.leader_account_for(db, user)))


@router.get("/fee")
def my_fee(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    """The Leader's own joining-fee status and receipts (never another Leader's)."""
    _no_store(response)
    return APIResponse(success=True, message="Your joining fee", data=fee_svc.summary(db, ps.leader_account_for(db, user).id))


@router.get("/fee/{fee_id}/receipt.pdf")
def my_fee_receipt(fee_id: UUID, user: User = Lead, db: Session = Depends(get_db)):
    acct = ps.leader_account_for(db, user)
    return Response(content=fee_svc.receipt_pdf(db, acct.id, fee_id), media_type="application/pdf",
                    headers={"Content-Disposition": "inline; filename=leader-fee-receipt.pdf", "Cache-Control": "no-store"})


_DIR_HEALTH = "^(NO_BOOKING|OVERDUE|ON_TRACK|COMPLETED)$"


@router.get("/directory")
def directory(response: Response, q: Optional[str] = Query(None, max_length=100),
              health: Optional[str] = Query(None, pattern=_DIR_HEALTH), level: Optional[int] = Query(None, ge=1, le=7),
              side: Optional[str] = Query(None, pattern="^(LEFT|RIGHT)$"),
              sort: str = Query("level", pattern="^(level|name|joined|health)$"),
              user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Team directory",
                       data=svc.directory(db, ps.leader_account_for(db, user), q=q, health=health, level=level, side=side, sort=sort))


@router.get("/directory.csv")
def directory_csv(q: Optional[str] = Query(None, max_length=100), health: Optional[str] = Query(None, pattern=_DIR_HEALTH),
                  level: Optional[int] = Query(None, ge=1, le=7), side: Optional[str] = Query(None, pattern="^(LEFT|RIGHT)$"),
                  sort: str = Query("level", pattern="^(level|name|joined|health)$"),
                  user: User = Lead, db: Session = Depends(get_db)):
    text, _n = svc.directory_csv(db, ps.leader_account_for(db, user), q=q, health=health, level=level, side=side, sort=sort)
    return Response(content="\ufeff" + text, media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="my-team-directory.csv"', "Cache-Control": "no-store"})


@router.get("/payment-list")
def payment_list(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    acct = ps.leader_account_for(db, user)
    return APIResponse(success=True, message="Member payments", data=svc.team_payments_list(db, acct),
                       meta={"money_visible": svc.money_visible()})


@router.get("/payments/{payment_id}/receipt.pdf")
def member_payment_receipt(payment_id: UUID, user: User = Lead, db: Session = Depends(get_db)):
    pdf = svc.payment_receipt_pdf(db, ps.leader_account_for(db, user), payment_id)
    return Response(content=pdf, media_type="application/pdf",
                    headers={"Content-Disposition": "inline; filename=member-receipt.pdf", "Cache-Control": "no-store"})
