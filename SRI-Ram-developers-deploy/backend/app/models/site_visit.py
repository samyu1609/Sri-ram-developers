from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class SiteVisit(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "site_visits"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    enquiry_id = Column(PortableUUID, ForeignKey("enquiries.id", ondelete="SET NULL"), nullable=True, index=True)
    plot_id = Column(PortableUUID, ForeignKey("land_records.id", ondelete="SET NULL"), nullable=True, index=True)

    customer_name = Column(String(150), nullable=False)
    customer_phone = Column(String(20), index=True, nullable=False)
    customer_email = Column(String(255), nullable=True)
    project_name = Column(String(150), nullable=False)
    scheduled_datetime = Column(DateTime(timezone=True), nullable=False)

    pickup_required = Column(Boolean, default=False, nullable=False)
    pickup_location = Column(String(255), nullable=True)

    status = Column(String(50), default="SCHEDULED", index=True, nullable=False)
    assigned_staff_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    feedback = Column(Text, nullable=True)
    staff_notes = Column(Text, nullable=True)

    # Relationships
    user = relationship("User", foreign_keys=[user_id])
    enquiry = relationship("Enquiry")
    plot = relationship("LandRecord")
    assigned_staff = relationship("User", foreign_keys=[assigned_staff_id])
