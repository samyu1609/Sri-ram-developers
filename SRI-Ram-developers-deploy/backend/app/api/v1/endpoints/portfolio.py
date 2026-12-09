"""Phase 20 - Leader Customer Portfolio, Member self-view and Admin Master View.

  /api/v1/leader/portfolio/*   LEADER only. Scope = the caller's own LeaderAccount (derived from the token).
  /api/v1/member/portfolio/*   MEMBER only. No endpoint takes a user/member id; everything is "me".
  /api/v1/admin/portfolio/*    ADMIN / SUPER_ADMIN with explicit portfolio:* permissions.

Authorization is enforced here and in the service on every request; hiding things in the UI is not relied upon.
There is deliberately NO Leader endpoint that moves a customer, creates a Leader, or returns another Leader's data.
"""
from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException
from backend.app.core.roles import ADMIN_ROLES, LEADER, MEMBER
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.schemas.base import APIResponse
from backend.app.schemas.portfolio import ReassignBody
from backend.app.services import portfolio_export as px
from backend.app.services import portfolio_service as ps
from backend.app.services.audit_service import log_audit_event

leader = APIRouter()
member = APIRouter()
admin = APIRouter()

STATUS_RE = "^(DRAFT|PENDING_APPROVAL|APPROVED|REJECTED|WITHDRAWN)$"
KYC_RE = "^(PENDING|UNDER_REVIEW|VERIFIED|REJECTED|WITHDRAWN)$"
AdminRole = Depends(require_roles(ADMIN_ROLES))


def _leader_user(user: User = Depends(require_roles([LEADER])),
                 _perm: User = Depends(require_permissions("portfolio:read_own"))) -> User:
    """Role first, then the fine-grained permission, so the API agrees with the UI's PermissionGate."""
    return user


def _member_user(user: User = Depends(require_roles([MEMBER])),
                 _perm: User = Depends(require_permissions("portfolio:read_self"))) -> User:
    return user


Lead = Depends(_leader_user)
Mem = Depends(_member_user)


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


def _filters(q: Optional[str] = Query(None, max_length=100),
             status: Optional[str] = Query(None, pattern=STATUS_RE),
             kyc_status: Optional[str] = Query(None, pattern=KYC_RE),
             registered_from: Optional[date] = Query(None), registered_to: Optional[date] = Query(None)) -> ps.Filters:
    if registered_from and registered_to and registered_from > registered_to:
        raise AppException("registered_from must not be after registered_to", 422, "BAD_DATE_RANGE")
    return ps.Filters(q=q, status=status, kyc_status=kyc_status, date_from=registered_from, date_to=registered_to)


def _page(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)):
    return page, page_size


def _paged(response: Response, items, total, page, page_size, message):
    _no_store(response)
    return APIResponse(success=True, message=message, data=items,
                       meta={"page": page, "page_size": page_size, "total": total,
                             "total_pages": max((total + page_size - 1) // page_size, 1)})


# ------------------------------------------------------------------ Leader (own customers only)
@leader.get("/me")
def leader_me(response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Your Leader profile and portfolio summary",
                       data=ps.leader_profile(db, ps.leader_account_for(db, user)))


@leader.get("/customers")
def leader_customers(response: Response, f: ps.Filters = Depends(_filters), pg=Depends(_page),
                     user: User = Lead, db: Session = Depends(get_db)):
    acct = ps.leader_account_for(db, user)
    items, total = ps.leader_customers(db, acct, f, page=pg[0], page_size=pg[1])
    return _paged(response, items, total, pg[0], pg[1], "Your assigned customers")


@leader.get("/customers/{reg_id}")
def leader_customer(reg_id: UUID, response: Response, user: User = Lead, db: Session = Depends(get_db)):
    _no_store(response)
    acct = ps.leader_account_for(db, user)
    reg = ps.get_owned_registration(db, acct, reg_id)          # 404 for foreign or unknown ids alike
    return APIResponse(success=True, message="Customer portfolio detail", data=ps.customer_detail(db, reg, audience="LEADER"))


def _export_response(db: Session, *, user: User, request: Request, fmt: str, q, f: ps.Filters, include_leader: bool,
                     scope: str, entity_id) -> Response:
    leaders = ps.leaders_by_id(db, [x for (x,) in db.query(LeaderAccount.id).all()]) if include_leader else None
    rows = px.collect(q, include_leader=include_leader, leaders=leaders, fmt=fmt)
    headers = px.BASE_HEADERS + (px.LEADER_HEADERS if include_leader else [])
    body = px.render(fmt, headers, rows, f"Customer portfolio - {scope}")
    log_audit_event(db, user_id=user.id, action="PORTFOLIO_EXPORTED", entity_name=ps.ENTITY, entity_id=entity_id,
                    new_values={"format": fmt, "rows": len(rows), "scope": scope, "filters": f.as_audit(), "masked": True},
                    ip_address=_ip(request))
    db.commit()
    mime, ext = px.FORMATS[fmt]
    return Response(content=body, media_type=mime, headers={
        "Content-Disposition": f'attachment; filename="portfolio_{scope}_{date.today():%Y%m%d}.{ext}"',
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})


@leader.get("/export")
def leader_export(request: Request, format: str = Query("csv", pattern="^(csv|xlsx|pdf)$"),
                  f: ps.Filters = Depends(_filters), user: User = Lead,
                  _perm: User = Depends(require_permissions("portfolio:export_own")), db: Session = Depends(get_db)):
    acct = ps.leader_account_for(db, user)
    q = ps.apply_filters(ps.owned_query(db, acct), f)
    return _export_response(db, user=user, request=request, fmt=format, q=q, f=f, include_leader=False,
                            scope="own", entity_id=acct.id)


# ------------------------------------------------------------------ Member (self only)
@member.get("/profile")
def member_profile(response: Response, user: User = Mem, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Your profile and assigned Leader", data=ps.member_profile(db, user))


@member.get("/bookings")
def member_bookings(response: Response, pg=Depends(_page), user: User = Mem, db: Session = Depends(get_db)):
    items, total = ps.member_bookings(db, user, *pg)
    return _paged(response, items, total, pg[0], pg[1], "Your property bookings")


@member.get("/transactions")
def member_transactions(response: Response, pg=Depends(_page), user: User = Mem, db: Session = Depends(get_db)):
    items, total = ps.member_transactions(db, user, *pg)
    return _paged(response, items, total, pg[0], pg[1], "Your transactions")


@member.get("/receipts")
def member_receipts(response: Response, pg=Depends(_page), user: User = Mem, db: Session = Depends(get_db)):
    items, total = ps.member_receipts(db, user, *pg)
    return _paged(response, items, total, pg[0], pg[1], "Your receipts")


@member.get("/documents")
def member_documents(response: Response, pg=Depends(_page), user: User = Mem, db: Session = Depends(get_db)):
    items, total = ps.member_documents(db, user, *pg)
    return _paged(response, items, total, pg[0], pg[1], "Your documents")


@member.get("/service-requests")
def member_service_requests(response: Response, user: User = Mem, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Your service requests", data=ps.member_service_requests(db, user))


# ------------------------------------------------------------------ Admin master view
Read = Depends(require_permissions("portfolio:read_all"))
Reassign = Depends(require_permissions("portfolio:reassign"))
Export = Depends(require_permissions("portfolio:export"))


@admin.get("/summary")
def admin_summary(response: Response, _r: User = AdminRole, user: User = Read, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Portfolio summary", data=ps.admin_summary(db))


@admin.get("/leaders")
def admin_leaders(response: Response, q: Optional[str] = Query(None, max_length=100),
                  status: Optional[str] = Query(None, pattern="^(DRAFT|PENDING_VERIFICATION|ACTIVE|SUSPENDED|REJECTED)$"),
                  page: int = Query(1, ge=1), page_size: int = Query(50, ge=1, le=100),
                  _r: User = AdminRole, user: User = Read, db: Session = Depends(get_db)):
    items, total = ps.admin_leaders(db, page=page, page_size=page_size, q=q, status=status)
    return _paged(response, items, total, page, page_size, "Leaders with portfolio counts")


@admin.get("/leaders/{leader_id}/customers")
def admin_leader_customers(leader_id: UUID, response: Response, f: ps.Filters = Depends(_filters), pg=Depends(_page),
                           _r: User = AdminRole, user: User = Read, db: Session = Depends(get_db)):
    if db.get(LeaderAccount, leader_id) is None:
        from backend.app.core.exceptions import NotFoundException
        raise NotFoundException("Leader not found")
    f.leader_id = leader_id
    items, total = ps.admin_customers(db, f, page=pg[0], page_size=pg[1])
    return _paged(response, items, total, pg[0], pg[1], "Leader's assigned customers")


@admin.get("/customers")
def admin_customers(response: Response, leader_id: Optional[UUID] = Query(None), f: ps.Filters = Depends(_filters),
                    pg=Depends(_page), _r: User = AdminRole, user: User = Read, db: Session = Depends(get_db)):
    f.leader_id = leader_id
    items, total = ps.admin_customers(db, f, page=pg[0], page_size=pg[1])
    return _paged(response, items, total, pg[0], pg[1], "Customers across all Leaders")


@admin.get("/customers/{reg_id}")
def admin_customer(reg_id: UUID, response: Response, _r: User = AdminRole, user: User = Read, db: Session = Depends(get_db)):
    _no_store(response)
    return APIResponse(success=True, message="Customer portfolio detail",
                       data=ps.customer_detail(db, ps.get_registration_admin(db, reg_id), audience="ADMIN"))


@admin.post("/customers/{reg_id}/reassign")
def admin_reassign(reg_id: UUID, body: ReassignBody, request: Request, response: Response,
                   _r: User = AdminRole, user: User = Reassign, db: Session = Depends(get_db)):
    _no_store(response)
    data = ps.reassign_customer(db, user, reg_id, body.to_leader_id, body.reason, body.approval_reference, _ip(request))
    return APIResponse(success=True, message="Customer reassigned and recorded in the immutable ledger", data=data)


@admin.get("/customers/{reg_id}/reassignments")
def admin_customer_history(reg_id: UUID, response: Response, pg=Depends(_page), _r: User = AdminRole,
                           user: User = Read, db: Session = Depends(get_db)):
    ps.get_registration_admin(db, reg_id)
    items, total = ps.ledger_page(db, registration_id=reg_id, page=pg[0], page_size=pg[1])
    return _paged(response, items, total, pg[0], pg[1], "Reassignment history")


@admin.get("/reassignments")
def admin_ledger(response: Response, leader_id: Optional[UUID] = Query(None), pg=Depends(_page),
                 _r: User = AdminRole, user: User = Read, db: Session = Depends(get_db)):
    items, total = ps.ledger_page(db, leader_id=leader_id, page=pg[0], page_size=pg[1])
    return _paged(response, items, total, pg[0], pg[1], "Reassignment ledger")


@admin.get("/export")
def admin_export(request: Request, format: str = Query("csv", pattern="^(csv|xlsx|pdf)$"),
                 leader_id: Optional[UUID] = Query(None), f: ps.Filters = Depends(_filters),
                 _r: User = AdminRole, user: User = Export, db: Session = Depends(get_db)):
    q = db.query(MemberRegistration)
    if leader_id:
        q = q.filter(MemberRegistration.leader_account_id == leader_id)
    f.leader_id = leader_id
    return _export_response(db, user=user, request=request, fmt=format, q=ps.apply_filters(q, f), f=f, include_leader=True,
                            scope="all" if not leader_id else "leader", entity_id=leader_id)
