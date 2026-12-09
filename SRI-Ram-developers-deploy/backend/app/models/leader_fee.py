"""Phase 25 part 4B - one-time Leader joining fee (office-recorded) and its receipt.

Lifecycle:  RECORDED -> VERIFIED (receipt number issued) | REJECTED
            VERIFIED -> REFUNDED (only through an approved refund request; reason + second Admin)
Rows are never edited into another amount and never deleted. A receipt number exists only for a VERIFIED fee and is
kept even after a refund (the receipt then prints as refunded).
"""
from sqlalchemy import CheckConstraint, Column, Date, DateTime, ForeignKey, Index, Numeric, String, Text, text
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

FEE_METHODS = ("BANK_TRANSFER", "UPI", "CASH", "CHEQUE")
FEE_STATUSES = ("RECORDED", "VERIFIED", "REJECTED", "REFUNDED")
REFUND_STATES = ("NONE", "REQUESTED", "REJECTED", "APPROVED")


class LeaderFeePayment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_fee_payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_leader_fee_amount_positive"),
        CheckConstraint("status IN ('RECORDED','VERIFIED','REJECTED','REFUNDED')", name="ck_leader_fee_status"),
        CheckConstraint("method IN ('BANK_TRANSFER','UPI','CASH','CHEQUE')", name="ck_leader_fee_method"),
        CheckConstraint("refund_state IN ('NONE','REQUESTED','REJECTED','APPROVED')", name="ck_leader_fee_refund_state"),
        # One live (RECORDED / VERIFIED) fee per Leader; a REJECTED or REFUNDED one allows a new entry.
        Index("uq_leader_fee_live", "leader_account_id", unique=True,
              postgresql_where=text("status IN ('RECORDED','VERIFIED')"),
              sqlite_where=text("status IN ('RECORDED','VERIFIED')")),
        # The same bank/UPI/cheque reference can fund only one non-rejected entry.
        Index("uq_leader_fee_reference", "method", "reference_number", unique=True,
              postgresql_where=text("status <> 'REJECTED'"), sqlite_where=text("status <> 'REJECTED'")),
    )

    leader_account_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    amount = Column(Numeric(12, 2), nullable=False)
    method = Column(String(20), nullable=False)
    reference_number = Column(String(80), nullable=False)
    received_on = Column(Date, nullable=False)
    note = Column(Text, nullable=True)
    status = Column(String(12), default="RECORDED", nullable=False, index=True)

    recorded_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    receipt_number = Column(String(40), unique=True, nullable=True)
    reject_reason = Column(Text, nullable=True)

    refund_state = Column(String(12), default="NONE", nullable=False)
    refund_reason = Column(Text, nullable=True)
    refund_requested_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    refund_requested_at = Column(DateTime(timezone=True), nullable=True)
    refund_decided_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    refund_decided_at = Column(DateTime(timezone=True), nullable=True)
    refund_decision_note = Column(Text, nullable=True)
    refund_reference = Column(String(80), nullable=True)
