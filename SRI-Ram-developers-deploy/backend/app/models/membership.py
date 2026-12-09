from sqlalchemy import Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Integer, String, Text, Index
from sqlalchemy.orm import relationship
from backend.app.core.database import Base
from backend.app.models.base import PortableUUID, TimestampMixin, UUIDMixin
from backend.app.services.reference_id_service import new_referral_reference_id


class BuyerProfile(Base, UUIDMixin, TimestampMixin):
    """Plot Buyer Profile & KYC Vault entity (replaces legacy MLM subscription schemes)."""
    __tablename__ = "buyer_profiles"
    __table_args__ = (
        CheckConstraint("referral_reference_id LIKE 'SRC-M-%'", name="ck_buyer_referral_prefix"),
    )

    user_id = Column(
        PortableUUID,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=True,
        index=True,
    )
    buyer_code = Column(String(50), unique=True, index=True, nullable=False)  # SRC-BUY-YYYY-XXXX
    referral_reference_id = Column(String(64), unique=True, index=True, nullable=False, default=lambda: new_referral_reference_id("member"))
    full_name = Column(String(150), nullable=False)
    father_or_spouse_name = Column(String(150), nullable=False)
    dob = Column(Date, nullable=True)
    occupation = Column(String(100), nullable=True)
    mobile_number = Column(String(20), unique=True, index=True, nullable=False)
    email = Column(String(255), index=True, nullable=True)
    address = Column(Text, nullable=False)
    city = Column(String(100), default="Perundurai", nullable=False)
    taluk = Column(String(100), default="Perundurai", nullable=False)
    district = Column(String(100), default="Erode", nullable=False)
    state = Column(String(100), default="Tamil Nadu", nullable=False)
    pincode = Column(String(12), nullable=True)

    # Mandatory Statutory KYC & Refund Bank Details
    aadhaar_number = Column(String(20), index=True, nullable=False)
    pan_number = Column(String(20), index=True, nullable=True)
    bank_name = Column(String(100), nullable=True)
    bank_account_number = Column(String(50), nullable=True)
    bank_ifsc = Column(String(20), nullable=True)
    bank_branch = Column(String(100), nullable=True)

    co_applicant_name = Column(String(150), nullable=True)
    co_applicant_relationship = Column(String(50), nullable=True)
    nominee_name = Column(String(150), nullable=True)
    nominee_relationship = Column(String(50), nullable=True)

    kyc_status = Column(String(30), default="PENDING", index=True, nullable=False)  # PENDING, UNDER_REVIEW, VERIFIED, REJECTED
    profile_status = Column(String(30), default="PENDING", index=True, nullable=False)  # PENDING, KYC_VERIFIED, ACTIVE, BOOKED, COMPLETED
    leader_review_status = Column(String(30), default="NOT_REQUIRED", index=True, nullable=False)
    leader_reviewed_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    leader_reviewed_at = Column(DateTime(timezone=True), nullable=True)
    leader_rejection_reason = Column(Text, nullable=True)
    activation_required = Column(Boolean, default=False, nullable=False)
    assigned_agent_id = Column(
        PortableUUID,
        ForeignKey("channel_partners.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    assigned_staff_id = Column(
        PortableUUID,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    sponsor_buyer_id = Column(
        PortableUUID,
        ForeignKey("buyer_profiles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    sponsor_user_id = Column(
        PortableUUID,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    sponsor_code = Column(String(50), index=True, nullable=True)
    placement_side = Column(String(10), default="LEFT", nullable=True)  # LEFT, RIGHT (visual hierarchy only)
    tree_stage = Column(Integer, default=1, nullable=False)

    verified_by = Column(PortableUUID, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    kyc_notes = Column(Text, nullable=True)

    # Relationships
    user = relationship("User", foreign_keys=[user_id], back_populates="buyer_profile")
    verifier = relationship("User", foreign_keys=[verified_by])
    assigned_agent = relationship("ChannelPartner", foreign_keys=[assigned_agent_id])
    assigned_staff = relationship("User", foreign_keys=[assigned_staff_id])
    sponsor_buyer = relationship(
        "BuyerProfile",
        remote_side="BuyerProfile.id",
        foreign_keys=[sponsor_buyer_id],
    )
    sponsor_user = relationship("User", foreign_keys=[sponsor_user_id])
    bookings = relationship("PlotBooking", back_populates="buyer")
    documents = relationship("DocumentRecord", back_populates="buyer")


Index(
    "uq_buyer_sponsor_placement",
    BuyerProfile.sponsor_buyer_id,
    BuyerProfile.placement_side,
    unique=True,
    sqlite_where=BuyerProfile.sponsor_buyer_id.is_not(None),
    postgresql_where=BuyerProfile.sponsor_buyer_id.is_not(None),
)
