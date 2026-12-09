from decimal import Decimal
from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class BookingMilestone(Base, UUIDMixin, TimestampMixin):
    """Stage-wise real estate milestone schedule linked to a direct PlotBooking.

    Standard stages:
      1. TOKEN_ADVANCE                -> Token Advance
      2. SALE_AGREEMENT_30            -> Sale Agreement - 30%
      3. DEVELOPMENT_REGISTRATION_70  -> Development/Registration - 70%
      4. COMPLETED                    -> Completed
    """
    __tablename__ = "booking_milestones"
    __table_args__ = (
        UniqueConstraint("booking_id", "stage_order", name="uq_booking_milestone_order"),
    )

    booking_id = Column(
        PortableUUID,
        ForeignKey("plot_bookings.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    stage_order = Column(Integer, nullable=False)
    stage_code = Column(String(50), index=True, nullable=False)
    milestone_name = Column(String(120), nullable=False)
    tranche_percent = Column(Numeric(5, 2), nullable=False)
    cumulative_percent = Column(Numeric(5, 2), nullable=False)
    due_amount = Column(Numeric(14, 2), nullable=False)
    paid_amount = Column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    pending_amount = Column(Numeric(14, 2), nullable=False)
    status = Column(String(30), default="PENDING", index=True, nullable=False)  # PENDING, PARTIALLY_PAID, PAID, COMPLETED
    due_date = Column(Date, nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    booking = relationship("PlotBooking", back_populates="milestones")
    payments = relationship("Payment", back_populates="milestone")
