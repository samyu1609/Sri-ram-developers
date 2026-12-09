from sqlalchemy import Boolean, Column, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class LayoutProject(Base, UUIDMixin, TimestampMixin):
    """DTCP & TNRERA sanctioned residential layout or managed farmland project."""
    __tablename__ = "layout_projects"

    project_code = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(150), unique=True, index=True, nullable=False)
    project_type = Column(String(50), default="RESIDENTIAL_LAYOUT", nullable=False)  # RESIDENTIAL_LAYOUT, MANAGED_FARMLAND, AGRO_ESTATE
    dtcp_approval_number = Column(String(100), index=True, nullable=False)
    tnrera_registration_number = Column(String(100), index=True, nullable=False)
    village = Column(String(120), index=True, nullable=False)
    taluk = Column(String(100), default="Perundurai", nullable=False)
    district = Column(String(100), default="Erode", nullable=False)
    state = Column(String(100), default="Tamil Nadu", nullable=False)
    survey_numbers = Column(String(255), nullable=False)
    location = Column(String(255), nullable=False)
    total_extent_acres = Column(Numeric(8, 2), nullable=True)
    layout_plan_url = Column(String(500), nullable=True)
    google_maps_url = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    plots = relationship("LandRecord", back_populates="layout_project", cascade="all, delete-orphan")
    documents = relationship("DocumentRecord", back_populates="layout_project")


class LandRecord(Base, UUIDMixin, TimestampMixin):
    """Individual demarcated plot belonging to a sanctioned LayoutProject."""
    __tablename__ = "land_records"
    __table_args__ = (
        UniqueConstraint("layout_project_id", "plot_number", name="uq_layout_plot_number"),
    )

    layout_project_id = Column(
        PortableUUID,
        ForeignKey("layout_projects.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    plot_number = Column(String(50), index=True, nullable=False)
    survey_number = Column(String(100), index=True, nullable=False)
    area_sqft = Column(Numeric(12, 2), nullable=False)
    facing_direction = Column(String(30), default="EAST", nullable=False)  # NORTH, SOUTH, EAST, WEST, NORTH_EAST, etc.
    plot_dimensions = Column(String(100), default="30 x 40 ft", nullable=False)
    road_width_ft = Column(Numeric(5, 2), default=30.0, nullable=False)
    price_per_sqft = Column(Numeric(10, 2), nullable=False)
    total_price = Column(Numeric(14, 2), nullable=False)  # Server-computed: area_sqft * price_per_sqft
    status = Column(String(30), default="AVAILABLE", index=True, nullable=False)  # AVAILABLE, BLOCKED, BOOKED, REGISTERED
    legal_clearance_status = Column(String(50), default="VERIFIED", nullable=False)
    water_facility = Column(Boolean, default=True, nullable=False)
    electricity_facility = Column(Boolean, default=True, nullable=False)
    nearby_landmarks = Column(Text, nullable=True)
    boundaries = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    site_photo_url = Column(String(500), nullable=True)
    latitude = Column(Numeric(9, 6), nullable=True)
    longitude = Column(Numeric(9, 6), nullable=True)
    is_featured = Column(Boolean, default=False, nullable=False)

    # Relationships
    layout_project = relationship("LayoutProject", back_populates="plots", lazy="joined")

    @property
    def layout_name(self) -> str:
        return self.layout_project.name if self.layout_project else ""

    @property
    def village(self) -> str:
        return self.layout_project.village if self.layout_project else ""

    @property
    def dtcp_approval_number(self) -> str:
        return self.layout_project.dtcp_approval_number if self.layout_project else ""

    @property
    def tnrera_registration_number(self) -> str:
        return self.layout_project.tnrera_registration_number if self.layout_project else ""
