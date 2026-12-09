"""Phase 22 - role dashboards (read-only, real database aggregates).

  GET /dashboard/admin    ADMIN / SUPER_ADMIN (and read-only DIRECTOR)
  GET /dashboard/leader   LEADER  - scope = the caller's own Leader account, taken from the token
  GET /dashboard/member   MEMBER  - scope = the caller; no id is accepted
  GET /dashboard/staff    STAFF / SALES_EXEC / ACCOUNTS - scope = the caller's own assignments

Every role has its OWN endpoint with its own role check: there is no ``?role=`` switch a client could flip.
Optional queues (payment verification, registration queue, ...) appear only when the caller holds the permission.
"""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from backend.app.api.deps import get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.roles import ACCOUNTS, ADMIN_ROLES, DIRECTOR, LEADER, MEMBER, STAFF_ROLES, has_permission
from backend.app.models.auth import User
from backend.app.schemas.base import APIResponse
from backend.app.services import dashboard_service as ds
from backend.app.services import portfolio_service as ps

router = APIRouter()

LEADER_STATUS_RE = "^(DRAFT|PENDING_VERIFICATION|ACTIVE|SUSPENDED|REJECTED)$"


def _range(date_from: Optional[date] = Query(None, description="First day, YYYY-MM-DD (IST). Default: 29 days before date_to"),
           date_to: Optional[date] = Query(None, description="Last day, inclusive. Default: today (IST)")) -> ds.DateRange:
    return ds.resolve_range(date_from, date_to)


def _holds(user: User, code: str) -> bool:
    """Same rule as ``require_permissions``: the role matrix or a permission row on an ACTIVE role of this session."""
    roles = get_user_roles(user)
    if has_permission(roles, code):
        return True
    return any(p.code == code for r in (user.roles or []) if r.name.strip().upper() in roles
               for p in getattr(r, "permissions", []) or [])


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"      # dashboards hold business figures; never cache them in a shared proxy


@router.get("/admin")
def admin_dashboard(
    response: Response, rng: ds.DateRange = Depends(_range),
    leader_page: int = Query(1, ge=1), leader_page_size: int = Query(10, ge=1, le=100),
    leader_q: Optional[str] = Query(None, max_length=100), leader_status: Optional[str] = Query(None, pattern=LEADER_STATUS_RE),
    db: Session = Depends(get_db), user: User = Depends(require_roles(ADMIN_ROLES + [DIRECTOR])),
):
    _no_store(response)
    data = ds.admin_dashboard(db, rng, leader_page=leader_page, leader_page_size=leader_page_size,
                              leader_q=leader_q, leader_status=leader_status)
    data["notifications"] = ds.notifications_block(db, user)
    return APIResponse(success=True, message="Admin dashboard", data=data)


@router.get("/leader")
def leader_dashboard(response: Response, rng: ds.DateRange = Depends(_range), db: Session = Depends(get_db),
                     user: User = Depends(require_roles([LEADER]))):
    _no_store(response)
    if not _holds(user, "portfolio:read_own"):
        from backend.app.core.exceptions import ForbiddenException
        raise ForbiddenException("Operation requires permission: portfolio:read_own")
    acct = ps.leader_account_for(db, user)
    data = ds.leader_dashboard(db, user, acct, rng, can_read_own_bookings=_holds(user, "bookings:read_own"))
    return APIResponse(success=True, message="Leader dashboard", data=data)


@router.get("/member")
def member_dashboard(response: Response, rng: ds.DateRange = Depends(_range), db: Session = Depends(get_db),
                     user: User = Depends(require_roles([MEMBER]))):
    _no_store(response)
    return APIResponse(success=True, message="Member dashboard", data=ds.member_dashboard(db, user, rng))


@router.get("/staff")
def staff_dashboard(response: Response, rng: ds.DateRange = Depends(_range), db: Session = Depends(get_db),
                    user: User = Depends(require_roles(STAFF_ROLES + [ACCOUNTS]))):
    _no_store(response)
    perms = {"buyers_read": _holds(user, "buyers:read"), "documents_read": _holds(user, "documents:read"),
             "bookings_read": _holds(user, "bookings:read"), "payments_verify": _holds(user, "payments:verify")}
    return APIResponse(success=True, message="Staff dashboard", data=ds.staff_dashboard(db, user, rng, perms=perms))
