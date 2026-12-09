"""Central immutable audit trail helper for plot status, booking, payment, KYC and RBAC changes."""
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Optional
from uuid import UUID
from sqlalchemy.orm import Session
from backend.app.models.system import AuditLog


def json_safe(value: Any) -> Any:
    """Convert ORM/Decimal/UUID/datetime values into JSON-serializable primitives."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [json_safe(v) for v in value]
    return str(value)


def log_audit_event(
    db: Session,
    *,
    user_id: Optional[UUID],
    action: str,
    entity_name: str,
    entity_id: Any = None,
    old_values: Optional[dict] = None,
    new_values: Optional[dict] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    """Stage an immutable AuditLog record in the active DB transaction."""
    entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_name=entity_name,
        entity_id=str(entity_id) if entity_id is not None else None,
        ip_address=ip_address,
        old_values=json_safe(old_values) if old_values is not None else None,
        new_values=json_safe(new_values) if new_values is not None else None,
        # Explicit microsecond timestamp: SQLite's CURRENT_TIMESTAMP is 1-second resolution, which made
        # same-second events impossible to order (Phase 18 audit history).
        created_at=datetime.now(timezone.utc),
    )
    db.add(entry)
    return entry
