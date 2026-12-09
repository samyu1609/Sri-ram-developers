"""Phase 18 - Admin-managed Leader accounts.

``User`` stays the single source of truth for name, e-mail, mobile and password hash.
``LeaderAccount`` holds the generated identifiers, lifecycle status, address and business/KYC data.
"""
from sqlalchemy import (
    Boolean, CheckConstraint, Column, DDL, DateTime, ForeignKey, Index, Integer, String, Text,
    UniqueConstraint, event, text,
)
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models import leader_guards
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin

LEADER_STATUSES = ("DRAFT", "PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "REJECTED")
KYC_STATUSES = ("PENDING", "VERIFIED", "REJECTED")
BUSINESS_TYPES = ("INDIVIDUAL", "PROPRIETORSHIP", "PARTNERSHIP", "COMPANY")


class LeaderIdCounter(Base):
    """One row per YYYYMM; ``last_value`` only ever increases. Rows are never deleted."""
    __tablename__ = "leader_id_counters"

    period = Column(String(6), primary_key=True)
    last_value = Column(Integer, nullable=False)


class LeaderAccount(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_accounts"
    __table_args__ = (
        UniqueConstraint("id_period", "id_seq", name="uq_leader_accounts_period_seq"),
        Index("uq_leader_accounts_order_no", "order_no", unique=True),
        CheckConstraint("login_id LIKE 'SL-%'", name="ck_leader_accounts_login_prefix"),
        CheckConstraint("reference_id LIKE 'SM-%'", name="ck_leader_accounts_reference_prefix"),
        CheckConstraint("id_seq >= 1", name="ck_leader_accounts_seq_positive"),
        CheckConstraint(
            "status IN ('DRAFT','PENDING_VERIFICATION','ACTIVE','SUSPENDED','REJECTED')",
            name="ck_leader_accounts_status",
        ),
        CheckConstraint("kyc_status IN ('PENDING','VERIFIED','REJECTED')", name="ck_leader_accounts_kyc_status"),
        # One live registration per PAN; a rejected application does not block a corrected one.
        Index("uq_leader_accounts_pan_live", "pan_number", unique=True,
              postgresql_where=text("pan_number IS NOT NULL AND status <> 'REJECTED'"),
              sqlite_where=text("pan_number IS NOT NULL AND status <> 'REJECTED'")),
    )

    # RESTRICT: deleting the user (or the account) is blocked, so identifiers can never be recycled.
    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), unique=True, nullable=False, index=True)
    login_id = Column(String(30), unique=True, index=True, nullable=False)
    reference_id = Column(String(30), unique=True, index=True, nullable=False)
    id_period = Column(String(6), nullable=False, index=True)
    id_seq = Column(Integer, nullable=False)

    # Order-wise Leader number: handed out (1, 2, 3 ...) in the order the joining fee was VERIFIED. NULL until then.
    order_no = Column(Integer, nullable=True)

    status = Column(String(24), default="DRAFT", nullable=False, index=True)
    status_reason = Column(Text, nullable=True)
    status_changed_at = Column(DateTime(timezone=True), nullable=True)

    address_line1 = Column(String(255), nullable=True)
    address_line2 = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    postal_code = Column(String(20), nullable=True)
    country = Column(String(100), default="India", nullable=False)

    business_name = Column(String(150), nullable=True)
    business_type = Column(String(20), nullable=True)
    pan_number = Column(String(10), nullable=True)
    gst_number = Column(String(15), nullable=True)

    kyc_status = Column(String(20), default="PENDING", nullable=False, index=True)
    kyc_note = Column(Text, nullable=True)
    kyc_verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    kyc_verified_at = Column(DateTime(timezone=True), nullable=True)

    email_verified_at = Column(DateTime(timezone=True), nullable=True)
    mobile_verified_at = Column(DateTime(timezone=True), nullable=True)
    activated_at = Column(DateTime(timezone=True), nullable=True)
    activation_sent_at = Column(DateTime(timezone=True), nullable=True)
    activation_send_count = Column(Integer, default=0, nullable=False)
    activation_delivery = Column(String(20), nullable=True)   # SENT / NOT_CONFIGURED / FAILED

    is_synthetic = Column(Boolean, default=False, nullable=False, index=True)
    created_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    version = Column(Integer, default=1, nullable=False)

    user = relationship("User", foreign_keys=[user_id], lazy="joined")


class LeaderActivationOtpChallenge(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "leader_activation_otp_challenges"
    __table_args__ = (
        CheckConstraint("attempts >= 0", name="ck_leader_activation_otp_attempts"),
        Index("ix_leader_activation_otp_token_created", "activation_token_id", "created_at"),
    )

    activation_token_id = Column(PortableUUID, ForeignKey("registration_activation_tokens.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    destination_hash = Column(String(64), nullable=False, index=True)
    code_hash = Column(String(64), nullable=False)
    provider = Column(String(20), nullable=False)
    delivery_status = Column(String(20), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    attempts = Column(Integer, default=0, nullable=False)
    verified = Column(Boolean, default=False, nullable=False)
    consumed_at = Column(DateTime(timezone=True), nullable=True)
    ip_address = Column(String(50), nullable=True, index=True)


def _attach(table, statements, dialect):
    for stmt in statements:
        event.listen(table, "after_create", DDL(stmt).execute_if(dialect=dialect))


_attach(LeaderAccount.__table__, leader_guards.SQLITE[:2], "sqlite")
_attach(LeaderIdCounter.__table__, leader_guards.SQLITE[2:], "sqlite")
_attach(LeaderAccount.__table__, leader_guards.POSTGRESQL[:2], "postgresql")
_attach(LeaderIdCounter.__table__, leader_guards.POSTGRESQL[2:], "postgresql")
