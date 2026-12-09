from decimal import Decimal
from sqlalchemy import Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin
from backend.app.services.reference_id_service import new_referral_reference_id


class ChannelPartner(Base, UUIDMixin, TimestampMixin):
    """Single-level RERA Registered Real Estate Agent / Channel Partner."""
    __tablename__ = "channel_partners"
    __table_args__ = (
        CheckConstraint(
            "default_brokerage_rate >= 2.00 AND default_brokerage_rate <= 5.00",
            name="ck_channel_partner_rate_bounds",
        ),
        CheckConstraint("referral_reference_id LIKE 'SRC-L-%'", name="ck_channel_partner_referral_prefix"),
    )

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    partner_code = Column(String(50), unique=True, index=True, nullable=True)  # Assigned on approval
    referral_reference_id = Column(String(64), unique=True, index=True, nullable=True)  # Assigned on approval
    rera_registration_number = Column(String(100), unique=True, index=True, nullable=False)
    rera_valid_until = Column(Date, nullable=True)
    agency_name = Column(String(150), nullable=True)
    pan_number = Column(String(20), index=True, nullable=False)
    gst_number = Column(String(30), nullable=True)
    bank_name = Column(String(100), nullable=True)
    bank_account_number = Column(String(50), nullable=True)
    bank_ifsc = Column(String(20), nullable=True)
    default_brokerage_rate = Column(Numeric(4, 2), default=Decimal("2.50"), nullable=False)
    verification_status = Column(String(30), default="PENDING", index=True, nullable=False)  # PENDING, VERIFIED, REJECTED, SUSPENDED
    rejection_reason = Column(Text, nullable=True)
    verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=False, nullable=False)

    # Relationships
    user = relationship("User", foreign_keys=[user_id], back_populates="channel_partner")
    verifier = relationship("User", foreign_keys=[verified_by])
    bookings = relationship("PlotBooking", back_populates="channel_partner")
    brokerage_records = relationship("BrokerageRecord", back_populates="channel_partner")


class BrokerageRecord(Base, UUIDMixin, TimestampMixin):
    """Single-level flat brokerage (2%-5%) strictly linked to one verified direct plot booking."""
    __tablename__ = "brokerage_ledger"
    __table_args__ = (
        UniqueConstraint("booking_id", name="uq_single_brokerage_per_booking"),
        CheckConstraint(
            "brokerage_rate_percent >= 2.00 AND brokerage_rate_percent <= 5.00",
            name="ck_brokerage_rate_bounds",
        ),
    )

    channel_partner_id = Column(
        PortableUUID,
        ForeignKey("channel_partners.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    booking_id = Column(
        PortableUUID,
        ForeignKey("plot_bookings.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    verified_payment_id = Column(
        PortableUUID,
        ForeignKey("payments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    sale_value = Column(Numeric(14, 2), nullable=False)
    brokerage_rate_percent = Column(Numeric(4, 2), nullable=False)
    gross_brokerage = Column(Numeric(12, 2), nullable=False)
    tds_rate_percent = Column(Numeric(4, 2), default=Decimal("5.00"), nullable=False)  # Sec 194H TDS
    tds_amount = Column(Numeric(12, 2), nullable=False)
    net_payable = Column(Numeric(12, 2), nullable=False)
    status = Column(String(30), default="CALCULATED", index=True, nullable=False)  # CALCULATED, APPROVED, PAID, REVERSED
    approved_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    payout_reference = Column(String(100), nullable=True)
    payout_date = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    channel_partner = relationship("ChannelPartner", back_populates="brokerage_records")
    booking = relationship("PlotBooking", back_populates="brokerage_record")
    verified_payment = relationship("Payment")
    approver = relationship("User", foreign_keys=[approved_by])
