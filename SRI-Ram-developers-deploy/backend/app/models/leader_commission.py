"""Phase 25 part 5 - Leader sales commission, legal sign-off and land holding records.

Commission is deliberately narrow:
  * one record per plot BOOKING, paid to the single Leader whose approved Member bought the plot (no levels, no upline);
  * base = the agreed plot price, so it exists only because a real plot is being sold - never because a person joined,
    paid a joining fee or recruited someone;
  * created only after the buyer has paid ``BROKERAGE_MIN_PAID_PERCENT`` in VERIFIED payments;
  * CALCULATED -> APPROVED (second Admin) -> PAID (bank reference) | REJECTED, blocked by a missed-meeting hold;
  * the whole engine stays off until ``COMMISSION_ENGINE_ENABLED`` AND an active written legal sign-off exists.
"""
from sqlalchemy import CheckConstraint, Column, Date, DateTime, ForeignKey, Index, Numeric, String, Text, UniqueConstraint

from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

COMMISSION_STATUSES = ("CALCULATED", "APPROVED", "PAID", "REJECTED")
LAND_STATUSES = ("RECORDED", "VERIFIED", "CANCELLED")
LAND_HOLDER_TYPES = ("LEADER", "MEMBER")


class CommissionSignoff(Base, UUIDMixin, TimestampMixin):
    """Written legal approval to run the commission engine. Revoking keeps the row; revoking stops the engine again."""
    __tablename__ = "commission_signoffs"

    reference = Column(String(120), nullable=False)             # e.g. opinion letter number / date
    signed_by_name = Column(String(150), nullable=False)        # the advocate / firm who gave it
    note = Column(Text, nullable=True)
    recorded_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)
    revoked_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    revoke_reason = Column(Text, nullable=True)


class LeaderCommission(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_commissions"
    __table_args__ = (
        UniqueConstraint("booking_id", name="uq_leader_commission_booking"),
        CheckConstraint("status IN ('CALCULATED','APPROVED','PAID','REJECTED')", name="ck_leader_commission_status"),
        CheckConstraint("gross_amount >= 0 AND net_amount >= 0", name="ck_leader_commission_amounts"),
        Index("ix_leader_commission_leader_status", "leader_account_id", "status"),
    )

    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=False)
    member_registration_id = Column(PortableUUID, ForeignKey("member_registrations.id", ondelete="RESTRICT"), nullable=False)
    base_amount = Column(Numeric(14, 2), nullable=False)
    rate_percent = Column(Numeric(5, 2), nullable=False)
    gross_amount = Column(Numeric(14, 2), nullable=False)
    tds_percent = Column(Numeric(5, 2), nullable=False)
    tds_amount = Column(Numeric(14, 2), nullable=False)
    net_amount = Column(Numeric(14, 2), nullable=False)
    status = Column(String(12), default="CALCULATED", nullable=False, index=True)
    calculated_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    paid_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    payout_reference = Column(String(80), nullable=True)
    reject_reason = Column(Text, nullable=True)


class LeaderLandHolding(Base, UUIDMixin, TimestampMixin):
    """Company land recorded against a Leader or a Member (what the company holds / has allotted for that person).

    Office-recorded, second Admin verifies, never edited or deleted - a wrong entry is CANCELLED with a reason.
    """
    __tablename__ = "leader_land_holdings"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_land_holding_amount"),
        CheckConstraint("status IN ('RECORDED','VERIFIED','CANCELLED')", name="ck_land_holding_status"),
        CheckConstraint("holder_type IN ('LEADER','MEMBER')", name="ck_land_holding_holder_type"),
        Index("ix_land_holding_holder", "holder_type", "holder_user_id"),
    )

    holder_type = Column(String(8), nullable=False)
    holder_user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    land_record_id = Column(PortableUUID, ForeignKey("land_records.id", ondelete="RESTRICT"), nullable=True)
    description = Column(String(255), nullable=False)
    area_sqft = Column(Numeric(12, 2), nullable=True)
    amount = Column(Numeric(14, 2), nullable=False)
    reference_number = Column(String(80), nullable=True)
    invested_on = Column(Date, nullable=False)
    status = Column(String(12), default="RECORDED", nullable=False, index=True)
    recorded_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    cancel_reason = Column(Text, nullable=True)
