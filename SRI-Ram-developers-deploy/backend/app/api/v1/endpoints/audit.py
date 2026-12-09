from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session
from backend.app.api.deps import require_roles
from backend.app.core.database import get_db
from backend.app.core.roles import AUDIT_ROLES
from backend.app.models.auth import User
from backend.app.models.system import AuditLog
from backend.app.schemas.base import APIResponse

router = APIRouter()


def _serialize_audit(log: AuditLog) -> dict:
    return {
        "id": str(log.id),
        "user_id": str(log.user_id) if log.user_id else None,
        "action": log.action,
        "entity_name": log.entity_name,
        "entity_id": log.entity_id,
        "ip_address": log.ip_address,
        "old_values": log.old_values,
        "new_values": log.new_values,
        "created_at": log.created_at.isoformat() if log.created_at else None,
    }


@router.get("/")
def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    action: Optional[str] = None,
    entity_name: Optional[str] = None,
    entity_id: Optional[str] = None,
    user_id: Optional[UUID] = None,
    current_user: User = Depends(require_roles(AUDIT_ROLES)),
    db: Session = Depends(get_db),
):
    """Fetch immutable regulatory audit log trail (SUPER_ADMIN, ADMIN, ACCOUNTS only)."""
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    if entity_name:
        query = query.filter(AuditLog.entity_name == entity_name)
    if entity_id:
        query = query.filter(AuditLog.entity_id == entity_id)
    if user_id:
        query = query.filter(AuditLog.user_id == user_id)

    total = query.count()
    logs = query.order_by(desc(AuditLog.created_at)).offset(offset).limit(limit).all()

    return APIResponse(
        success=True,
        message=f"Retrieved {len(logs)} audit log records",
        data=[_serialize_audit(log) for log in logs],
        meta={"total": total, "limit": limit, "offset": offset},
    )


@router.get("/entity/{entity_name}/{entity_id}")
def get_entity_audit_history(
    entity_name: str,
    entity_id: str,
    current_user: User = Depends(require_roles(AUDIT_ROLES)),
    db: Session = Depends(get_db),
):
    """Inspect chronological audit trail for a specific plot, booking, payment, buyer or partner."""
    stmt = (
        select(AuditLog)
        .where(AuditLog.entity_name == entity_name, AuditLog.entity_id == entity_id)
        .order_by(AuditLog.created_at.asc())
    )
    logs = db.execute(stmt).scalars().all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(logs)} history entries for {entity_name}/{entity_id}",
        data=[_serialize_audit(log) for log in logs],
    )
