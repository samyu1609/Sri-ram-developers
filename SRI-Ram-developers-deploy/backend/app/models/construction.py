from sqlalchemy import Column, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableJSON, PortableUUID, TimestampMixin, UUIDMixin


class ConstructionProject(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "construction_projects"

    project_code = Column(String(40), unique=True, nullable=False, index=True)
    buyer_id = Column(PortableUUID, ForeignKey("buyer_profiles.id", ondelete="RESTRICT"), nullable=False, index=True)
    plot_id = Column(PortableUUID, ForeignKey("land_records.id", ondelete="RESTRICT"), nullable=False, index=True)
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="SET NULL"), nullable=True, index=True)
    assigned_engineer_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    status = Column(String(40), default="REQUESTED", nullable=False, index=True)
    requirements = Column(Text, nullable=False)
    supporting_doc_url = Column(Text, nullable=True)

    # Inspection & Estimate
    inspection_date = Column(DateTime(timezone=True), nullable=True)
    inspection_findings = Column(Text, nullable=True)
    site_photo_url = Column(Text, nullable=True)
    estimate_amount = Column(Numeric(14, 2), default=0, nullable=False)
    estimate_items = Column(PortableJSON, nullable=True)
    approved_amount = Column(Numeric(14, 2), default=0, nullable=False)
    approval_remarks = Column(Text, nullable=True)

    # Agreement
    agreement_number = Column(String(60), nullable=True)
    agreement_date = Column(DateTime(timezone=True), nullable=True)
    signed_agreement_url = Column(Text, nullable=True)

    # Quality, Completion & Handover
    quality_checklist = Column(PortableJSON, nullable=True)
    defects_notes = Column(Text, nullable=True)
    completion_certificate_no = Column(String(60), nullable=True)
    completion_date = Column(DateTime(timezone=True), nullable=True)
    handover_date = Column(DateTime(timezone=True), nullable=True)
    handover_acknowledged_by = Column(String(120), nullable=True)

    milestones = relationship("ConstructionMilestone", back_populates="project", cascade="all, delete-orphan")
    expenses = relationship("ConstructionExpense", back_populates="project", cascade="all, delete-orphan")
    progress_logs = relationship("ConstructionProgressLog", back_populates="project", cascade="all, delete-orphan")


class ConstructionMilestone(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "construction_milestones"

    project_id = Column(PortableUUID, ForeignKey("construction_projects.id", ondelete="CASCADE"), nullable=False, index=True)
    sequence_no = Column(Integer, default=1, nullable=False)
    title = Column(String(160), nullable=False)
    planned_date = Column(String(30), nullable=True)
    actual_date = Column(String(30), nullable=True)
    progress_percent = Column(Integer, default=0, nullable=False)
    status = Column(String(30), default="PENDING", nullable=False)
    notes = Column(Text, nullable=True)

    project = relationship("ConstructionProject", back_populates="milestones")


class ConstructionExpense(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "construction_expenses"

    project_id = Column(PortableUUID, ForeignKey("construction_projects.id", ondelete="CASCADE"), nullable=False, index=True)
    expense_type = Column(String(20), nullable=False)  # MATERIAL | LABOUR
    description = Column(String(255), nullable=False)
    quantity = Column(Numeric(12, 2), default=1, nullable=False)
    unit_cost = Column(Numeric(12, 2), default=0, nullable=False)
    total_cost = Column(Numeric(14, 2), default=0, nullable=False)
    expense_date = Column(String(30), nullable=True)
    recorded_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    project = relationship("ConstructionProject", back_populates="expenses")


class ConstructionProgressLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "construction_progress_logs"

    project_id = Column(PortableUUID, ForeignKey("construction_projects.id", ondelete="CASCADE"), nullable=False, index=True)
    milestone_id = Column(PortableUUID, ForeignKey("construction_milestones.id", ondelete="SET NULL"), nullable=True)
    summary = Column(Text, nullable=False)
    photo_url = Column(Text, nullable=True)
    document_url = Column(Text, nullable=True)
    logged_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    project = relationship("ConstructionProject", back_populates="progress_logs")
