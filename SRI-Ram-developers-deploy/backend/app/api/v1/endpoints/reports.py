"""Phase 22 part 2 - server-side report export (CSV / Excel / PDF / print view).

  GET /reports                         the reports the caller may export (from the role matrix)
  GET /reports/{name}/export?format=   csv | xlsx | pdf | html (print view)

Permission per report (``reports:export_<name>``), checked on every call. The scope comes from the token (a Member's
ledger is always the caller's own rows). Every export writes one audit row. Row cap and per-user rate limit apply.
There is no unmasked mode: ``unmasked=true`` is refused.
"""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_user, get_user_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import ForbiddenException, NotFoundException
from backend.app.core.roles import has_permission
from backend.app.models.auth import User
from backend.app.schemas.base import APIResponse
from backend.app.services import dashboard_service as ds
from backend.app.services import report_render as rr
from backend.app.services import report_service as rs
from backend.app.services.audit_service import log_audit_event

router = APIRouter()


def _holds(user: User, code: str) -> bool:
    """Same rule as ``require_permissions``: the role matrix or a permission row on an ACTIVE role of this session."""
    roles = get_user_roles(user)
    if has_permission(roles, code):
        return True
    return any(p.code == code for r in (user.roles or []) if r.name.strip().upper() in roles
               for p in getattr(r, "permissions", []) or [])


@router.get("")
def my_reports(response: Response, user: User = Depends(get_current_active_user)):
    response.headers["Cache-Control"] = "no-store"
    items = [{"name": d.name, "title": d.title, "formats": list(rr.FORMATS)} for d in rs.REPORTS.values() if _holds(user, d.permission)]
    return APIResponse(success=True, message="Reports you may export", data=items)


@router.get("/{name}/export")
def export_report(name: str, request: Request, format: str = Query("csv", pattern="^(csv|xlsx|pdf|html)$"),
                  date_from: Optional[date] = Query(None), date_to: Optional[date] = Query(None),
                  unmasked: bool = Query(False), user: User = Depends(get_current_active_user), db: Session = Depends(get_db)):
    rep = rs.REPORTS.get(name)
    if rep is None:
        raise NotFoundException("Unknown report")
    if not _holds(user, rep.permission):
        raise ForbiddenException(f"Operation requires permission: {rep.permission}")
    if unmasked:
        raise ForbiddenException("Unmasked exports are not enabled")
    rng = ds.resolve_range(date_from, date_to)
    rs.check_rate(db, user)
    rs.check_cap(rep.count(db, rng, user), format)
    table = rep.builder(db, rng, user)
    body = rr.render(format, table)
    log_audit_event(db, user_id=user.id, action=rs.EXPORT_ACTION, entity_name="Report", entity_id=rep.name,
                    new_values={"report": rep.name, "format": format, "rows": len(table.rows), "masked": True,
                                "filters": {"date_from": rng.date_from.isoformat(), "date_to": rng.date_to.isoformat()}},
                    ip_address=request.client.host if request.client else None)
    db.commit()
    mime, ext = rr.FORMATS[format]
    fname = rr.safe_filename(f"{rep.name} {rng.date_from.isoformat()} to {rng.date_to.isoformat()}", ext)
    disposition = "inline" if format == "html" else "attachment"
    return Response(content=body, media_type=mime, headers={
        "Content-Disposition": f'{disposition}; filename="{fname}"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})
