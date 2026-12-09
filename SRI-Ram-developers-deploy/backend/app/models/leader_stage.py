"""Phase 25 part 4C - Leader stage progression history.

A Leader is at stage 1 until promoted. Each promotion is one immutable row (from_stage -> to_stage) with the checks that
were true at that moment, so the history can always be explained. Current stage = highest ``to_stage`` (or 1).
"""
from sqlalchemy import CheckConstraint, Column, ForeignKey, Integer, Text, UniqueConstraint
from sqlalchemy.types import JSON

from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class LeaderStagePromotion(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_stage_promotions"
    __table_args__ = (
        CheckConstraint("to_stage = from_stage + 1", name="ck_leader_stage_one_step"),
        UniqueConstraint("leader_account_id", "to_stage", name="uq_leader_stage_once"),
    )

    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    from_stage = Column(Integer, nullable=False)
    to_stage = Column(Integer, nullable=False)
    checks = Column(JSON, nullable=False)            # snapshot of the rule evaluation that allowed it
    note = Column(Text, nullable=True)
    promoted_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
