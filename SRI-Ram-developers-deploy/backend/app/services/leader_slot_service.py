"""Phase 25 part 4 - first-level (direct) slot allowance for a Leader.

allowed = LEADER_BASE_DIRECT_SLOTS + sum(extra_slots of grants that are not revoked)
Rules
  * Only an Admin grants or revokes; a reason of at least 10 characters is mandatory for both.
  * extra total can never exceed LEADER_MAX_EXTRA_DIRECT_SLOTS.
  * A revoke that would leave fewer allowed slots than the first-level members already placed is refused.
  * Everything is written to the audit log in the same transaction.
"""
from typing import Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.leader_slot import LeaderSlotGrant
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.services.audit_service import log_audit_event
from backend.app.services.auth_service import now_utc

ENTITY = "leader_slot_grants"
MIN_REASON = 10


def _clean_reason(reason: Optional[str]) -> str:
    text = (reason or "").strip()
    if len(text) < MIN_REASON:
        raise AppException(f"A reason of at least {MIN_REASON} characters is required.", 422, "REASON_REQUIRED")
    return text


def _active_extra(db: Session, leader_id) -> int:
    return int(db.query(func.coalesce(func.sum(LeaderSlotGrant.extra_slots), 0)).filter(
        LeaderSlotGrant.leader_account_id == leader_id, LeaderSlotGrant.revoked_at.is_(None)).scalar() or 0)


def allowed_root_slots(db: Session, leader_id) -> int:
    return settings.LEADER_BASE_DIRECT_SLOTS + _active_extra(db, leader_id)


def occupied_root_slots(db: Session, leader_id) -> int:
    return db.query(MemberRegistration).filter(
        MemberRegistration.leader_account_id == leader_id, MemberRegistration.parent_registration_id.is_(None),
        MemberRegistration.status == "APPROVED").count()


def _leader_locked(db: Session, leader_id: UUID) -> LeaderAccount:
    # Serialises grant/revoke/approve for one Leader (PostgreSQL row lock; SQLite ignores FOR UPDATE).
    a = db.query(LeaderAccount).filter(LeaderAccount.id == leader_id).with_for_update().first()
    if a is None:
        raise NotFoundException("Leader not found")
    return a


def _out(g: LeaderSlotGrant) -> dict:
    return {"id": str(g.id), "extra_slots": g.extra_slots, "reason": g.reason,
            "granted_by": str(g.granted_by) if g.granted_by else None,
            "granted_at": g.created_at.isoformat() if g.created_at else None,
            "revoked": g.revoked_at is not None, "revoked_at": g.revoked_at.isoformat() if g.revoked_at else None,
            "revoke_reason": g.revoke_reason}


def summary(db: Session, leader_id: UUID) -> dict:
    if db.query(LeaderAccount.id).filter(LeaderAccount.id == leader_id).first() is None:
        raise NotFoundException("Leader not found")
    grants = (db.query(LeaderSlotGrant).filter(LeaderSlotGrant.leader_account_id == leader_id)
              .order_by(LeaderSlotGrant.created_at.desc(), LeaderSlotGrant.id).all())
    extra = _active_extra(db, leader_id)
    used = occupied_root_slots(db, leader_id)
    allowed = settings.LEADER_BASE_DIRECT_SLOTS + extra
    return {"base_slots": settings.LEADER_BASE_DIRECT_SLOTS, "extra_slots": extra, "allowed_slots": allowed,
            "used_slots": used, "free_slots": max(allowed - used, 0),
            "max_extra_slots": settings.LEADER_MAX_EXTRA_DIRECT_SLOTS, "grants": [_out(g) for g in grants]}


def grant(db: Session, actor: User, leader_id: UUID, extra_slots: int, reason: str, ip: Optional[str]) -> dict:
    reason = _clean_reason(reason)
    leader = _leader_locked(db, leader_id)
    if leader.status != "ACTIVE":
        raise AppException("Slots can be opened only for an ACTIVE Leader.", 409, "LEADER_NOT_ACTIVE")
    if extra_slots < 1:
        raise AppException("Extra slots must be at least 1.", 422, "BAD_SLOT_COUNT")
    current = _active_extra(db, leader_id)
    if current + extra_slots > settings.LEADER_MAX_EXTRA_DIRECT_SLOTS:
        raise AppException(f"A Leader can have at most {settings.LEADER_MAX_EXTRA_DIRECT_SLOTS} extra direct slots "
                           f"(already {current}).", 409, "SLOT_LIMIT")
    g = LeaderSlotGrant(leader_account_id=leader_id, extra_slots=extra_slots, reason=reason, granted_by=actor.id)
    db.add(g)
    db.flush()
    log_audit_event(db, user_id=actor.id, action="LEADER_SLOTS_GRANTED", entity_name=ENTITY, entity_id=leader_id,
                    old_values={"extra_slots": current}, new_values={"extra_slots": current + extra_slots, "grant_id": str(g.id),
                                                                      "reason": reason}, ip_address=ip)
    db.commit()
    return summary(db, leader_id)


def revoke(db: Session, actor: User, leader_id: UUID, grant_id: UUID, reason: str, ip: Optional[str]) -> dict:
    reason = _clean_reason(reason)
    _leader_locked(db, leader_id)
    g = db.query(LeaderSlotGrant).filter(LeaderSlotGrant.id == grant_id, LeaderSlotGrant.leader_account_id == leader_id).first()
    if g is None:
        raise NotFoundException("Slot grant not found")
    if g.revoked_at is not None:
        raise AppException("This grant is already revoked.", 409, "ALREADY_REVOKED")
    current = _active_extra(db, leader_id)
    remaining_allowed = settings.LEADER_BASE_DIRECT_SLOTS + current - g.extra_slots
    used = occupied_root_slots(db, leader_id)
    if used > remaining_allowed:
        raise AppException(f"Cannot revoke: {used} first-level slots are already occupied and only {remaining_allowed} "
                           "would remain.", 409, "SLOTS_IN_USE")
    g.revoked_at, g.revoked_by, g.revoke_reason = now_utc(), actor.id, reason
    log_audit_event(db, user_id=actor.id, action="LEADER_SLOTS_REVOKED", entity_name=ENTITY, entity_id=leader_id,
                    old_values={"extra_slots": current}, new_values={"extra_slots": current - g.extra_slots, "grant_id": str(g.id),
                                                                      "reason": reason}, ip_address=ip)
    db.commit()
    return summary(db, leader_id)
