from sqlalchemy import Boolean, Column, Date, ForeignKey, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class Employee(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "employees"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    employee_id_code = Column(String(50), unique=True, index=True, nullable=False)
    department = Column(String(100), nullable=False)  # Sales, Accounts, Legal, Engineering, Estate Operations
    designation = Column(String(100), nullable=False)
    joining_date = Column(Date, nullable=False)
    assigned_territory = Column(String(150), default="Perundurai & Erode Region", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    emergency_contact = Column(String(20), nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    user = relationship("User")
