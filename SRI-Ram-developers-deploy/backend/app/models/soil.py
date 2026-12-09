from decimal import Decimal
from sqlalchemy import Column, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableJSON, PortableUUID, TimestampMixin, UUIDMixin


class SoilTypeMaster(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "soil_types_master"

    code = Column(String(50), unique=True, index=True, nullable=False)
    name_en = Column(String(100), nullable=False)
    name_ta = Column(String(100), nullable=False)
    name_hi = Column(String(100), nullable=True)
    characteristics = Column(Text, nullable=False)
    water_retention = Column(String(100), nullable=False)
    drainage = Column(String(100), nullable=False)
    construction_suitability = Column(String(150), nullable=False)
    advantages = Column(Text, nullable=False)
    limitations = Column(Text, nullable=False)
    recommended_testing = Column(Text, nullable=False)
    bearing_capacity_range = Column(String(100), nullable=False)
    image_url = Column(String(500), nullable=True)


class SoilTestRequest(Base, UUIDMixin, TimestampMixin):
    """Geotechnical & agricultural soil health testing requests and lab reports."""
    __tablename__ = "soil_test_requests"

    user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    plot_id = Column(PortableUUID, ForeignKey("land_records.id", ondelete="SET NULL"), nullable=True, index=True)
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="SET NULL"), nullable=True, index=True)

    customer_name = Column(String(150), nullable=False)
    customer_phone = Column(String(20), index=True, nullable=False)
    customer_email = Column(String(255), nullable=True)
    site_location = Column(String(255), nullable=False)
    survey_number = Column(String(100), nullable=True)
    district = Column(String(100), default="Erode", nullable=False)
    preferred_test_date = Column(Date, nullable=True)
    suspected_soil_type = Column(String(100), nullable=True)
    test_category = Column(String(40), default="GEOTECHNICAL", nullable=False)  # GEOTECHNICAL, AGRO_SOIL_HEALTH, COMBINED
    purpose = Column(String(100), default="Residential House Construction", nullable=False)
    status = Column(String(50), default="PENDING", index=True, nullable=False)  # PENDING, SAMPLE_COLLECTED, TESTING, REPORT_GENERATED, COMPLETED
    assigned_engineer_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    report_pdf_url = Column(String(500), nullable=True)

    # Geotechnical Results
    bearing_capacity_measured = Column(String(100), nullable=True)

    # Agricultural Soil Health Metrics
    ph_level = Column(Numeric(4, 2), nullable=True)
    organic_carbon_percent = Column(Numeric(5, 2), nullable=True)
    nitrogen_kg_ha = Column(Numeric(7, 2), nullable=True)
    phosphorus_kg_ha = Column(Numeric(7, 2), nullable=True)
    potassium_kg_ha = Column(Numeric(7, 2), nullable=True)
    electrical_conductivity = Column(Numeric(6, 2), nullable=True)
    soil_health_grade = Column(String(30), nullable=True)  # OPTIMAL, GOOD, NEEDS_AMENDMENT
    recommended_crops = Column(Text, nullable=True)

    engineer_recommendations = Column(Text, nullable=True)

    # Relationships
    user = relationship("User", foreign_keys=[user_id])
    engineer = relationship("User", foreign_keys=[assigned_engineer_id])
    plot = relationship("LandRecord")
    booking = relationship("PlotBooking")


class EstateAddonProject(Base, UUIDMixin, TimestampMixin):
    """Post-sale optional Managed Farmland / Estate development add-on packages.

    Supports: FARMHOUSE_CONSTRUCTION, FRUIT_AGRO_PLANTATION, DRIP_IRRIGATION, SOLAR_SETUP
    linked cleanly to plot bookings and soil health reports.
    """
    __tablename__ = "estate_addon_projects"

    addon_code = Column(String(50), unique=True, index=True, nullable=False)  # SRC-EST-XXXX
    booking_id = Column(PortableUUID, ForeignKey("plot_bookings.id", ondelete="RESTRICT"), nullable=True, index=True)
    plot_id = Column(PortableUUID, ForeignKey("land_records.id", ondelete="SET NULL"), nullable=True, index=True)
    buyer_user_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    latest_soil_report_id = Column(
        PortableUUID,
        ForeignKey("soil_test_requests.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    assigned_supervisor_id = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    addon_type = Column(String(50), index=True, nullable=False)  # FARMHOUSE_CONSTRUCTION, FRUIT_AGRO_PLANTATION, DRIP_IRRIGATION, SOLAR_SETUP
    package_title = Column(String(150), nullable=False)
    scope_details = Column(PortableJSON, default=dict, nullable=True)
    estimated_cost = Column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    milestone_status = Column(String(40), default="PLANNED", index=True, nullable=False)  # PLANNED, SOIL_PREP, IN_PROGRESS, INSPECTION, COMPLETED, ON_HOLD
    completion_percent = Column(Integer, default=0, nullable=False)
    target_completion_date = Column(Date, nullable=True)
    maintenance_notes = Column(Text, nullable=True)

    # Relationships
    booking = relationship("PlotBooking", back_populates="estate_addons")
    plot = relationship("LandRecord")
    buyer_user = relationship("User", foreign_keys=[buyer_user_id])
    soil_report = relationship("SoilTestRequest", foreign_keys=[latest_soil_report_id])
    supervisor = relationship("User", foreign_keys=[assigned_supervisor_id])
