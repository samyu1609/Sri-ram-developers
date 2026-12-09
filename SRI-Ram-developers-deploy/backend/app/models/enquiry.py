from sqlalchemy import Column, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class Enquiry(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "enquiries"

    prospect_name = Column(String(150), nullable=False)
    prospect_phone = Column(String(20), index=True, nullable=False)
    prospect_email = Column(String(255), nullable=True)
    interested_project = Column(String(150), nullable=True)
    preferred_budget = Column(Numeric(14, 2), nullable=True)
    status = Column(String(50), default="NEW", index=True, nullable=False)
    assigned_staff_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    notes = Column(Text, nullable=True)

    # Relationships
    assigned_staff = relationship("User", foreign_keys=[assigned_staff_id])
