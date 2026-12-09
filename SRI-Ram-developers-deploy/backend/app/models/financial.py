from sqlalchemy import Boolean, CheckConstraint, Column, DDL, DateTime, ForeignKey, Index, Numeric, String, Text, UniqueConstraint, event, text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models import finance_guards
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class Payment(Base, UUIDMixin, TimestampMixin):
    """Plot buyer milestone payment receipt (NEFT/RTGS, IMPS, UPI, Cheque, DD)."""
    __tablename__ = "payments"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=False, index=True)
    milestone_id = Column(PortableUUID, ForeignKey("booking_milestones.id", ondelete="SET NULL"), nullable=True, index=True)

    # Phase 21 part 2: NULL until the payment is VERIFIED. Then SRC-RCPT-YYYY-NNNNNN (gapless per-year counter).
    # (Rows issued before this phase keep their older SRC-RCPT-YYYY-<8 hex> number.)
    receipt_number = Column(String(60), unique=True, index=True, nullable=True)
    # A number handed out at submission by the old code for a payment that was never verified. It is NOT a receipt;
    # the migration moved it here so nothing was lost. Never shown to customers.
    withdrawn_provisional_ref = Column(String(60), nullable=True)
    # Phase 21 part 3: total of approved (possibly partial) refunds. status becomes REFUNDED only when this equals amount.
    refunded_amount = Column(Numeric(14, 2), nullable=False, default=0, server_default="0")
    transaction_reference = Column(String(100), unique=True, index=True, nullable=False)
    payment_stage = Column(String(50), index=True, nullable=False)  # TOKEN_ADVANCE, SALE_AGREEMENT_30, DEVELOPMENT_REGISTRATION_70, COMPLETED
    amount = Column(Numeric(14, 2), nullable=False)
    currency = Column(String(10), default="INR", nullable=False)
    payment_method = Column(String(50), nullable=False)  # UPI, NEFT, RTGS, IMPS, CHEQUE, DD, CARD, NET_BANKING
    payment_gateway = Column(String(50), default="MANUAL", nullable=True)
    bank_name = Column(String(100), nullable=True)
    branch_name = Column(String(100), nullable=True)
    status = Column(String(30), default="PENDING", index=True, nullable=False)  # PENDING, VERIFIED, REJECTED, REFUNDED
    payment_date = Column(DateTime(timezone=True), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    user = relationship("User", foreign_keys=[user_id], back_populates="payments")
    verifier = relationship("User", foreign_keys=[verified_by])
    booking = relationship("PlotBooking", back_populates="payments")
    milestone = relationship("BookingMilestone", back_populates="payments")
    transactions = relationship("FinancialTransaction", back_populates="payment")


class FinancialTransaction(Base, UUIDMixin, TimestampMixin):
    """Immutable plot booking escrow / milestone ledger entry (no MLM wallet deductions)."""
    __tablename__ = "financial_transactions"

    payment_id = Column(PortableUUID, ForeignKey("payments.id", ondelete="SET NULL"), nullable=True, index=True)
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=False, index=True)
    milestone_id = Column(PortableUUID, ForeignKey("booking_milestones.id", ondelete="SET NULL"), nullable=True, index=True)
    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)

    transaction_type = Column(String(50), nullable=False)  # MILESTONE_RECEIPT, TOKEN_RECEIPT, REFUND, ADJUSTMENT
    amount = Column(Numeric(14, 2), nullable=False)
    booking_paid_after = Column(Numeric(14, 2), nullable=False)
    booking_balance_after = Column(Numeric(14, 2), nullable=False)
    status = Column(String(30), default="COMPLETED", index=True, nullable=False)
    receipt_number = Column(String(60), index=True, nullable=True)
    reference_number = Column(String(100), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)

    # Relationships
    payment = relationship("Payment", back_populates="transactions")
    booking = relationship("PlotBooking", back_populates="ledger_entries")
    milestone = relationship("BookingMilestone")
    user = relationship("User")


class PaymentRefundRequest(Base, UUIDMixin):
    """Phase 21 - maker/checker refund request. A refund can only reach the ledger through an APPROVED request.

    Rows are never deleted; once decided they are frozen by database triggers (see ``finance_guards``).
    Full-payment refunds only: ``amount`` is always the verified payment's amount.
    """
    __tablename__ = "payment_refund_requests"
    __table_args__ = (
        CheckConstraint("length(trim(reason)) >= 10", name="ck_refund_reason_len"),
        CheckConstraint("amount > 0", name="ck_refund_amount_positive"),
        CheckConstraint("status IN ('PENDING','APPROVED','REJECTED')", name="ck_refund_status"),
        Index("ix_refund_payment_status", "payment_id", "status"),
    )

    payment_id = Column(PortableUUID, ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False, index=True)
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=False, index=True)
    amount = Column(Numeric(14, 2), nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="PENDING", index=True)
    requested_by = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    requested_at = Column(DateTime(timezone=True), nullable=False)
    decided_by = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=True, index=True)
    decided_at = Column(DateTime(timezone=True), nullable=True)
    decision_note = Column(Text, nullable=True)
    approval_reference = Column(String(60), nullable=True)
    ledger_reference = Column(String(100), nullable=True)   # reference_number of the REFUND ledger entry, once approved


class PaymentEvidence(Base, UUIDMixin, TimestampMixin):
    """Phase 21 part 3 - what a payment gateway callback (or, later, a bank statement line) reported.

    EVIDENCE ONLY. A row here never verifies a payment, issues a receipt or touches a balance; Accounts still
    verifies. Personal data from the provider (e-mail, phone, VPA, card) is deliberately NOT stored.
    References are stored upper-cased and trimmed so they can be compared with ``payments.transaction_reference``.
    """
    __tablename__ = "payment_evidence"
    __table_args__ = (
        UniqueConstraint("provider", "event_id", name="uq_payment_evidence_provider_event"),
        CheckConstraint("amount > 0", name="ck_evidence_amount_positive"),
        CheckConstraint("evidence_status IN ('CAPTURED','FAILED','REFUNDED')", name="ck_evidence_status"),
    )

    source = Column(String(20), nullable=False, default="GATEWAY", index=True)      # GATEWAY | BANK_STATEMENT
    provider = Column(String(30), nullable=False, index=True)                       # e.g. razorpay
    event_id = Column(String(120), nullable=False)                                  # provider's unique event id (idempotency)
    event_type = Column(String(60), nullable=False)                                 # e.g. payment.captured
    evidence_status = Column(String(20), nullable=False, index=True)
    gateway_payment_id = Column(String(100), nullable=True, index=True)
    gateway_order_id = Column(String(100), nullable=True)
    bank_reference = Column(String(100), nullable=True, index=True)                 # RRN / bank transaction id
    upi_reference = Column(String(100), nullable=True, index=True)                  # UPI transaction id
    amount = Column(Numeric(14, 2), nullable=False)
    currency = Column(String(10), nullable=False, default="INR")
    method = Column(String(30), nullable=True)
    occurred_at = Column(DateTime(timezone=True), nullable=True)
    payload_sha256 = Column(String(64), nullable=False)
    matched_payment_id = Column(PortableUUID, ForeignKey("payments.id", ondelete="SET NULL"), nullable=True, index=True)
    match_note = Column(String(200), nullable=True)
    # Bank-statement lines only: the (trimmed) narration for Accounts, and upper-cased text that references are searched in.
    narration = Column(String(200), nullable=True)
    search_text = Column(String(400), nullable=True)
    batch_id = Column(String(40), nullable=True, index=True)       # one id per uploaded statement file


class CompanyBankAccount(Base, UUIDMixin, TimestampMixin):
    """Phase 21 part 3 - the company's receiving bank accounts shown to buyers as payment instructions.

    Never deleted. Account number / IFSC can never be edited (add a new account and deactivate the old one), so a
    change of destination is always a visible, audited event. Exactly one active account may be primary."""
    __tablename__ = "company_bank_accounts"
    __table_args__ = (
        UniqueConstraint("ifsc", "account_number", name="uq_company_bank_account"),
        Index("uq_company_bank_primary", "is_primary", unique=True,
              sqlite_where=text("is_primary = 1"), postgresql_where=text("is_primary")),
    )

    label = Column(String(80), nullable=False)
    account_name = Column(String(150), nullable=False)
    bank_name = Column(String(100), nullable=False)
    branch_name = Column(String(100), nullable=True)
    account_number = Column(String(18), nullable=False)
    ifsc = Column(String(11), nullable=False)
    account_type = Column(String(20), nullable=False, default="CURRENT")
    upi_id = Column(String(100), nullable=True)
    purpose = Column(String(200), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    is_primary = Column(Boolean, nullable=False, default=False)
    updated_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)


def _attach(table, statements, dialect):
    for stmt in statements:
        event.listen(table, "after_create", DDL(stmt).execute_if(dialect=dialect))


_attach(Payment.__table__, finance_guards.RECEIPT_SQLITE, "sqlite")
_attach(Payment.__table__, finance_guards.RECEIPT_POSTGRESQL, "postgresql")
_attach(FinancialTransaction.__table__, finance_guards.LEDGER_SQLITE, "sqlite")
_attach(FinancialTransaction.__table__, finance_guards.LEDGER_POSTGRESQL, "postgresql")
_attach(PaymentRefundRequest.__table__, finance_guards.REFUND_SQLITE, "sqlite")
_attach(PaymentRefundRequest.__table__, finance_guards.REFUND_POSTGRESQL, "postgresql")
_attach(PaymentEvidence.__table__, finance_guards.EVIDENCE_SQLITE, "sqlite")
_attach(PaymentEvidence.__table__, finance_guards.EVIDENCE_POSTGRESQL, "postgresql")
