from decimal import Decimal
from sqlalchemy import Column, Date, DateTime, ForeignKey, Index, Numeric, String, Text, text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableJSON, PortableUUID, TimestampMixin, UUIDMixin


class PlotBooking(Base, UUIDMixin, TimestampMixin):
    """Direct plot booking, blocking, and statutory conveyance lifecycle.

    Database-level partial unique index guarantees two active bookings cannot exist
    for the same plot simultaneously.
    """
    __tablename__ = "plot_bookings"
    __table_args__ = (
        Index(
            "uq_active_booking_per_plot",
            "plot_id",
            unique=True,
            postgresql_where=text("booking_status != 'CANCELLED'"),
            sqlite_where=text("booking_status != 'CANCELLED'"),
        ),
    )

    booking_number = Column(String(50), unique=True, index=True, nullable=False)  # SRC-BK-YYYY-XXXX
    plot_id = Column(PortableUUID, ForeignKey("land_records.id", ondelete="RESTRICT"), nullable=False, index=True)
    buyer_id = Column(PortableUUID, ForeignKey("buyer_profiles.id", ondelete="RESTRICT"), nullable=False, index=True)
    buyer_user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    channel_partner_id = Column(
        PortableUUID,
        ForeignKey("channel_partners.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    sales_exec_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Booking & Statutory Conveyance State Machine:
    # BLOCKED -> BOOKED -> AGREEMENT_SIGNED -> REGISTERED (or CANCELLED)
    booking_status = Column(String(40), default="BLOCKED", index=True, nullable=False)
    blocked_until = Column(DateTime(timezone=True), nullable=True)
    booking_date = Column(DateTime(timezone=True), nullable=False)

    agreed_total_price = Column(Numeric(14, 2), nullable=False)
    total_paid_amount = Column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    pending_balance = Column(Numeric(14, 2), nullable=False)

    # Statutory Conveyance & Registration Vault Metadata
    sale_agreement_number = Column(String(100), nullable=True)
    sale_agreement_date = Column(Date, nullable=True)
    patta_number = Column(String(100), nullable=True)
    chitta_extract_ref = Column(String(100), nullable=True)
    fmb_sketch_ref = Column(String(100), nullable=True)
    ec_document_ref = Column(String(100), nullable=True)
    sale_deed_number = Column(String(100), nullable=True)
    sub_registrar_office = Column(String(150), default="Sub-Registrar Office, Perundurai", nullable=True)
    registration_date = Column(Date, nullable=True)

    document_attachments = Column(PortableJSON, default=list, nullable=True)
    legal_officer_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    legal_clearance_notes = Column(Text, nullable=True)
    cancellation_reason = Column(Text, nullable=True)
    cancelled_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    plot = relationship("LandRecord")
    buyer = relationship("BuyerProfile", back_populates="bookings")
    buyer_user = relationship("User", foreign_keys=[buyer_user_id], back_populates="bookings")
    channel_partner = relationship("ChannelPartner", back_populates="bookings")
    sales_exec = relationship("User", foreign_keys=[sales_exec_id])
    legal_officer = relationship("User", foreign_keys=[legal_officer_id])
    milestones = relationship(
        "BookingMilestone",
        back_populates="booking",
        cascade="all, delete-orphan",
        order_by="BookingMilestone.stage_order",
    )
    payments = relationship("Payment", back_populates="booking")
    ledger_entries = relationship("FinancialTransaction", back_populates="booking")
    documents = relationship("DocumentRecord", back_populates="booking")
    brokerage_record = relationship("BrokerageRecord", back_populates="booking", uselist=False)
    estate_addons = relationship("EstateAddonProject", back_populates="booking")
