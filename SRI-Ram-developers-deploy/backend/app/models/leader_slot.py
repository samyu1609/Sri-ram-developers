"""Phase 25 part 4 - Admin-granted extra direct (first-level) slots for a Leader.

Every Leader starts with ``settings.LEADER_BASE_DIRECT_SLOTS`` (2). An Admin may open more, one grant at a time,
with a mandatory reason. Grants are never edited or deleted: a grant is *revoked* (reason mandatory) and the row stays
as history. The audit log records the same events.
"""
from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, Text
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class LeaderSlotGrant(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_slot_grants"
    __table_args__ = (
        CheckConstraint("extra_slots >= 1", name="ck_leader_slot_grants_extra_positive"),
        Index("ix_leader_slot_grants_leader_active", "leader_account_id", "revoked_at"),
    )

    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    extra_slots = Column(Integer, nullable=False)
    reason = Column(Text, nullable=False)
    granted_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    revoked_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    revoke_reason = Column(Text, nullable=True)
