from sqlalchemy import Boolean, Column, Date, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin


class DocumentRecord(Base, UUIDMixin, TimestampMixin):
    """Unified vault for Public Statutory Approvals (DTCP/RERA) and Buyer KYC / Conveyance Deeds."""
    __tablename__ = "document_records"

    title = Column(String(200), nullable=False)
    # Public: DTCP, RERA, CMDA, LOCAL_BODY, LAYOUT_PLAN, SOIL_TEST, LEGAL_OPINION
    # Buyer/Booking Vault: KYC_AADHAAR, KYC_PAN, KYC_ADDRESS, SALE_AGREEMENT, PATTA, CHITTA, EC_RECORD, FMB_SKETCH, SALE_DEED, HANDOVER_CERT
    document_type = Column(String(50), index=True, nullable=False)
    layout_project_id = Column(
        PortableUUID,
        ForeignKey("layout_projects.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    buyer_id = Column(
        PortableUUID,
        ForeignKey("buyer_profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    channel_partner_id = Column(
        PortableUUID,
        ForeignKey("channel_partners.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    booking_id = Column(
        PortableUUID,
        ForeignKey("plot_bookings.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    uploaded_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    project_name = Column(String(150), nullable=True)
    approval_number = Column(String(100), index=True, nullable=False)  # Registration, Deed, EC, Patta or KYC ref no.
    issuing_authority = Column(String(150), nullable=False)
    document_date = Column(Date, nullable=True)
    file_url = Column(String(500), nullable=False)
    file_size_bytes = Column(Integer, default=0, nullable=False)
    is_public = Column(Boolean, default=True, index=True, nullable=False)
    verification_status = Column(String(30), default="PENDING", index=True, nullable=False)  # PENDING, VERIFIED, REJECTED
    is_verified = Column(Boolean, default=False, nullable=False)
    verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    description = Column(Text, nullable=True)

    # Relationships
    layout_project = relationship("LayoutProject", back_populates="documents")
    buyer = relationship("BuyerProfile", back_populates="documents")
    booking = relationship("PlotBooking", back_populates="documents")
    uploader = relationship("User", foreign_keys=[uploaded_by])
    verifier = relationship("User", foreign_keys=[verified_by])
