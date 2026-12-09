import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator


def _normalize_indian_phone(v: str) -> str:
    cleaned = re.sub(r"[\s\-()]", "", v.strip())
    if cleaned.startswith("+91"):
        cleaned = cleaned[3:]
    elif cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:]
    if not re.fullmatch(r"[6-9]\d{9}", cleaned):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return cleaned


def _normalize_aadhaar(v: str) -> str:
    digits = re.sub(r"[\s\-]", "", v.strip())
    if not re.fullmatch(r"\d{12}", digits):
        raise ValueError("Aadhaar number must be exactly 12 digits")
    return digits


def _normalize_pan(v: Optional[str]) -> Optional[str]:
    if v is None or not v.strip():
        return None
    cleaned = v.strip().upper()
    if not re.fullmatch(r"[A-Z]{5}\d{4}[A-Z]", cleaned):
        raise ValueError("Invalid PAN format (expected e.g. ABCDE1234F)")
    return cleaned


def _normalize_ifsc(v: Optional[str]) -> Optional[str]:
    if v is None or not v.strip():
        return None
    cleaned = v.strip().upper()
    if not re.fullmatch(r"[A-Z]{4}0[A-Z0-9]{6}", cleaned):
        raise ValueError("Invalid IFSC code format")
    return cleaned


# ==============================================================================
# BUYER PROFILE & KYC VAULT
# ==============================================================================
KYCStatus = Literal["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED"]


class BuyerProfileCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    father_or_spouse_name: str = Field(..., min_length=2, max_length=150)
    dob: Optional[date] = None
    occupation: Optional[str] = Field(None, max_length=100)
    mobile_number: str = Field(..., min_length=10, max_length=20)
    email: Optional[EmailStr] = None
    address: str = Field(..., min_length=5)
    city: str = "Perundurai"
    taluk: str = "Perundurai"
    district: str = "Erode"
    state: str = "Tamil Nadu"
    pincode: Optional[str] = Field(None, max_length=12)

    aadhaar_number: str = Field(..., min_length=12, max_length=16)
    pan_number: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None

    co_applicant_name: Optional[str] = None
    co_applicant_relationship: Optional[str] = None
    nominee_name: Optional[str] = None
    nominee_relationship: Optional[str] = None
    sponsor_code: Optional[str] = Field(None, min_length=8, max_length=64)
    placement_side: Optional[Literal["LEFT", "RIGHT"]] = None

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        return _normalize_indian_phone(v)

    @field_validator("aadhaar_number")
    @classmethod
    def validate_aadhaar(cls, v: str) -> str:
        return _normalize_aadhaar(v)

    @field_validator("pan_number")
    @classmethod
    def validate_pan(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_pan(v)

    @field_validator("bank_ifsc")
    @classmethod
    def validate_ifsc(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_ifsc(v)


class BuyerKYCReview(BaseModel):
    kyc_status: Literal["UNDER_REVIEW", "VERIFIED", "REJECTED"]
    kyc_notes: Optional[str] = None

    @field_validator("kyc_notes")
    @classmethod
    def require_rejection_reason(cls, v: Optional[str], info):
        if info.data.get("kyc_status") == "REJECTED" and (not v or len(v.strip()) < 5):
            raise ValueError("A rejection reason of at least 5 characters is required")
        return v.strip() if v else v


class MemberApplicationCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    father_or_spouse_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    mobile_number: str = Field(..., min_length=10, max_length=20)
    address: str = Field(..., min_length=5)
    city: str = Field("Perundurai", max_length=100)
    district: str = Field("Erode", max_length=100)
    pincode: Optional[str] = Field(None, max_length=12)
    aadhaar_number: str = Field(..., min_length=12, max_length=16)
    pan_number: Optional[str] = None
    referral_reference_id: str = Field(..., min_length=8, max_length=64)
    aadhaar_document_url: str = Field(..., min_length=8, max_length=500)
    address_document_url: str = Field(..., min_length=8, max_length=500)
    pan_document_url: Optional[str] = Field(None, min_length=8, max_length=500)

    @field_validator("mobile_number")
    @classmethod
    def validate_application_mobile(cls, v: str) -> str:
        return _normalize_indian_phone(v)

    @field_validator("aadhaar_number")
    @classmethod
    def validate_application_aadhaar(cls, v: str) -> str:
        return _normalize_aadhaar(v)

    @field_validator("pan_number")
    @classmethod
    def validate_application_pan(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_pan(v)


class RegistrationSetPassword(BaseModel):
    token: str = Field(..., min_length=32, max_length=200)
    password: str = Field(..., min_length=12, max_length=128)


class BuyerProfileResponse(BaseModel):
    id: UUID
    user_id: Optional[UUID] = None
    buyer_code: str
    referral_reference_id: str
    full_name: str
    father_or_spouse_name: str
    dob: Optional[date] = None
    occupation: Optional[str] = None
    mobile_number: str
    email: Optional[str] = None
    address: str
    city: str
    taluk: str
    district: str
    state: str
    pincode: Optional[str] = None
    aadhaar_number: str
    pan_number: Optional[str] = None
    bank_name: Optional[str] = None
    bank_ifsc: Optional[str] = None
    nominee_name: Optional[str] = None
    nominee_relationship: Optional[str] = None
    kyc_status: str
    leader_review_status: str = "NOT_REQUIRED"
    kyc_notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("aadhaar_number", mode="before")
    @classmethod
    def mask_aadhaar(cls, v: str) -> str:
        digits = re.sub(r"\D", "", v or "")
        if len(digits) >= 4:
            return f"XXXX-XXXX-{digits[-4:]}"
        return "XXXX-XXXX-XXXX"


# ==============================================================================
# RERA CHANNEL PARTNER & SINGLE-LEVEL BROKERAGE
# ==============================================================================
PartnerVerificationStatus = Literal["PENDING", "VERIFIED", "SUSPENDED"]
BrokeragePayoutStatus = Literal["CALCULATED", "APPROVED", "PAID", "REVERSED"]


class ChannelPartnerCreate(BaseModel):
    rera_registration_number: str = Field(..., min_length=4, max_length=100)
    rera_valid_until: Optional[date] = None
    agency_name: Optional[str] = Field(None, max_length=150)
    pan_number: str = Field(..., min_length=10, max_length=20)
    gst_number: Optional[str] = Field(None, max_length=30)
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc: Optional[str] = None
    default_brokerage_rate: Decimal = Field(Decimal("2.50"), ge=Decimal("2.00"), le=Decimal("5.00"))
    user_id: Optional[UUID] = None

    @field_validator("pan_number")
    @classmethod
    def validate_pan(cls, v: str) -> str:
        res = _normalize_pan(v)
        assert res is not None
        return res

    @field_validator("bank_ifsc")
    @classmethod
    def validate_ifsc(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_ifsc(v)


class LeaderInviteCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: str = Field(..., min_length=10, max_length=20)
    rera_registration_number: str = Field(..., min_length=4, max_length=100)
    rera_valid_until: Optional[date] = None
    agency_name: Optional[str] = Field(None, max_length=150)
    pan_number: str = Field(..., min_length=10, max_length=20)
    default_brokerage_rate: Decimal = Field(Decimal("2.50"), ge=Decimal("2.00"), le=Decimal("5.00"))

    @field_validator("pan_number")
    @classmethod
    def validate_invite_pan(cls, v: str) -> str:
        normalized = _normalize_pan(v)
        assert normalized is not None
        return normalized

    @field_validator("phone")
    @classmethod
    def validate_invite_phone(cls, v: str) -> str:
        return _normalize_indian_phone(v)


class RegistrationReviewDecision(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    reason: Optional[str] = Field(None, max_length=1000)

    @field_validator("reason")
    @classmethod
    def require_rejection_reason(cls, v: Optional[str], info):
        if info.data.get("decision") == "REJECTED" and (not v or len(v.strip()) < 5):
            raise ValueError("A rejection reason of at least 5 characters is required")
        return v.strip() if v else v


class LeaderApplicationDocumentCreate(BaseModel):
    document_type: Literal["RERA_LICENSE", "IDENTITY_PROOF", "ADDRESS_PROOF"]
    title: str = Field(..., min_length=3, max_length=200)
    approval_number: str = Field(..., min_length=2, max_length=100)
    issuing_authority: str = Field(..., min_length=2, max_length=150)
    file_url: str = Field(..., min_length=8, max_length=500)
    document_date: Optional[date] = None


class ChannelPartnerVerifyRequest(BaseModel):
    verification_status: Literal["VERIFIED", "REJECTED", "SUSPENDED"]
    rejection_reason: Optional[str] = Field(None, max_length=1000)
    default_brokerage_rate: Optional[Decimal] = Field(None, ge=Decimal("2.00"), le=Decimal("5.00"))

    @field_validator("rejection_reason")
    @classmethod
    def require_partner_rejection_reason(cls, v: Optional[str], info):
        if info.data.get("verification_status") == "REJECTED" and (not v or len(v.strip()) < 5):
            raise ValueError("A rejection reason of at least 5 characters is required")
        return v.strip() if v else v


class ChannelPartnerResponse(BaseModel):
    id: UUID
    user_id: UUID
    partner_code: Optional[str] = None
    referral_reference_id: Optional[str] = None
    rera_registration_number: str
    rera_valid_until: Optional[date] = None
    agency_name: Optional[str] = None
    pan_number: str
    default_brokerage_rate: Decimal
    verification_status: str
    is_active: bool
    created_at: datetime
    rejection_reason: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class BrokerageCalculateRequest(BaseModel):
    booking_id: UUID
    brokerage_rate_percent: Optional[Decimal] = Field(None, ge=Decimal("2.00"), le=Decimal("5.00"))
    tds_rate_percent: Decimal = Field(Decimal("5.00"), ge=Decimal("0.00"), le=Decimal("20.00"))
    notes: Optional[str] = None


class BrokeragePayoutUpdate(BaseModel):
    status: Literal["APPROVED", "PAID", "REVERSED"]
    payout_reference: Optional[str] = None
    notes: Optional[str] = None


class BrokerageRecordResponse(BaseModel):
    id: UUID
    channel_partner_id: UUID
    booking_id: UUID
    verified_payment_id: Optional[UUID] = None
    sale_value: Decimal
    brokerage_rate_percent: Decimal
    gross_brokerage: Decimal
    tds_rate_percent: Decimal
    tds_amount: Decimal
    net_payable: Decimal
    status: str
    payout_reference: Optional[str] = None
    payout_date: Optional[datetime] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# PLOT BOOKINGS & STAGE-WISE MILESTONES
# ==============================================================================
BookingStatus = Literal["BLOCKED", "BOOKED", "AGREEMENT_SIGNED", "REGISTERED", "CANCELLED"]
MilestoneStatus = Literal["PENDING", "PARTIALLY_PAID", "PAID", "COMPLETED"]


class PlotBlockRequest(BaseModel):
    plot_id: UUID
    buyer_id: Optional[UUID] = None
    channel_partner_id: Optional[UUID] = None
    hold_hours: int = Field(48, ge=1, le=72)
    notes: Optional[str] = None


class PlotBookingCreate(BaseModel):
    plot_id: UUID
    buyer_id: Optional[UUID] = None
    channel_partner_id: Optional[UUID] = None
    token_due_percent: Decimal = Field(Decimal("10.00"), ge=Decimal("5.00"), le=Decimal("30.00"))
    notes: Optional[str] = None


class BookingStatusUpdate(BaseModel):
    booking_status: BookingStatus
    sale_agreement_number: Optional[str] = None
    sale_agreement_date: Optional[date] = None
    patta_number: Optional[str] = None
    chitta_extract_ref: Optional[str] = None
    fmb_sketch_ref: Optional[str] = None
    ec_document_ref: Optional[str] = None
    sale_deed_number: Optional[str] = None
    sub_registrar_office: Optional[str] = None
    registration_date: Optional[date] = None
    legal_clearance_notes: Optional[str] = None
    cancellation_reason: Optional[str] = None


class BookingMilestoneUpdate(BaseModel):
    due_date: Optional[date] = None
    status: Optional[MilestoneStatus] = None
    notes: Optional[str] = None


class BookingMilestoneResponse(BaseModel):
    id: UUID
    booking_id: UUID
    stage_order: int
    stage_code: str
    milestone_name: str
    tranche_percent: Decimal
    cumulative_percent: Decimal
    due_amount: Decimal
    paid_amount: Decimal
    pending_amount: Decimal
    status: str
    due_date: Optional[date] = None
    completed_at: Optional[datetime] = None
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class PlotBookingResponse(BaseModel):
    id: UUID
    booking_number: str
    plot_id: UUID
    buyer_id: UUID
    buyer_user_id: UUID
    channel_partner_id: Optional[UUID] = None
    sales_exec_id: Optional[UUID] = None
    booking_status: str
    blocked_until: Optional[datetime] = None
    booking_date: datetime
    agreed_total_price: Decimal
    total_paid_amount: Decimal
    pending_balance: Decimal
    sale_agreement_number: Optional[str] = None
    sale_agreement_date: Optional[date] = None
    patta_number: Optional[str] = None
    chitta_extract_ref: Optional[str] = None
    fmb_sketch_ref: Optional[str] = None
    ec_document_ref: Optional[str] = None
    sale_deed_number: Optional[str] = None
    sub_registrar_office: Optional[str] = None
    registration_date: Optional[date] = None
    legal_clearance_notes: Optional[str] = None
    milestones: List[BookingMilestoneResponse] = []
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# STAGE-WISE MILESTONE PAYMENTS & RECEIPTS
# ==============================================================================
PaymentStageCode = Literal[
    "TOKEN_ADVANCE",
    "SALE_AGREEMENT_30",
    "DEVELOPMENT_REGISTRATION_70",
    "COMPLETED",
]
PaymentMethod = Literal["CASH", "UPI", "NEFT", "RTGS", "IMPS", "CHEQUE", "DD", "CARD", "NET_BANKING"]


class PaymentCreate(BaseModel):
    booking_id: UUID
    milestone_id: Optional[UUID] = None
    payment_stage: PaymentStageCode = "TOKEN_ADVANCE"
    amount: Decimal = Field(..., gt=0)
    payment_method: PaymentMethod
    transaction_reference: str = Field(..., min_length=3, max_length=100)
    bank_name: Optional[str] = None
    branch_name: Optional[str] = None
    notes: Optional[str] = None


class PaymentResponse(BaseModel):
    id: UUID
    user_id: UUID
    booking_id: Optional[UUID] = None
    milestone_id: Optional[UUID] = None
    receipt_number: Optional[str] = None
    transaction_reference: str
    payment_stage: Optional[str] = None
    amount: Decimal
    currency: str
    payment_method: str
    status: str
    refunded_amount: Decimal = Decimal("0.00")
    payment_date: Optional[datetime] = None
    verified_at: Optional[datetime] = None
    notes: Optional[str] = None
    created_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def receipt_available(self) -> bool:
        """True only for a verified (or later refunded) payment that has an issued receipt number."""
        return bool(self.receipt_number) and self.status in ("VERIFIED", "REFUNDED")

    model_config = ConfigDict(from_attributes=True)


class TransactionResponse(BaseModel):
    id: UUID
    payment_id: Optional[UUID] = None
    booking_id: Optional[UUID] = None
    milestone_id: Optional[UUID] = None
    user_id: UUID
    transaction_type: str
    amount: Decimal
    booking_paid_after: Optional[Decimal] = None
    booking_balance_after: Optional[Decimal] = None
    status: str
    receipt_number: Optional[str] = None
    reference_number: str
    description: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# DOCUMENTS, STATUTORY APPROVALS & KYC VAULT
# ==============================================================================
DocumentType = Literal[
    "DTCP", "RERA", "CMDA", "LOCAL_BODY", "LAYOUT_PLAN", "SOIL_TEST", "LEGAL_OPINION",
    "KYC_AADHAAR", "KYC_PAN", "KYC_ADDRESS", "SALE_AGREEMENT", "PATTA", "CHITTA",
    "EC_RECORD", "FMB_SKETCH", "SALE_DEED", "HANDOVER_CERT",
]


class DocumentRecordCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    document_type: DocumentType
    layout_project_id: Optional[UUID] = None
    buyer_id: Optional[UUID] = None
    booking_id: Optional[UUID] = None
    project_name: Optional[str] = None
    approval_number: str = Field(..., min_length=2, max_length=100)
    issuing_authority: str = Field(..., min_length=2, max_length=150)
    document_date: Optional[date] = None
    file_url: str = Field(..., min_length=2, max_length=500)
    file_size_bytes: int = Field(0, ge=0)
    is_public: bool = False
    description: Optional[str] = None


class DocumentVerifyRequest(BaseModel):
    verification_status: Literal["VERIFIED", "REJECTED"]
    description: Optional[str] = None


class DocumentRecordResponse(BaseModel):
    id: UUID
    title: str
    document_type: str
    layout_project_id: Optional[UUID] = None
    buyer_id: Optional[UUID] = None
    booking_id: Optional[UUID] = None
    project_name: Optional[str] = None
    approval_number: str
    issuing_authority: str
    document_date: Optional[date] = None
    file_url: str
    file_size_bytes: int
    is_public: Optional[bool] = False
    verification_status: Optional[str] = "PENDING"
    is_verified: bool
    description: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# SOIL & MANAGED FARMLAND ESTATE ADD-ONS
# ==============================================================================
class SoilTypeResponse(BaseModel):
    id: UUID
    code: str
    name_en: str
    name_ta: str
    name_hi: Optional[str] = None
    characteristics: str
    water_retention: str
    drainage: str
    construction_suitability: str
    advantages: str
    limitations: str
    recommended_testing: str
    bearing_capacity_range: str

    model_config = ConfigDict(from_attributes=True)


class SoilTestRequestCreate(BaseModel):
    customer_name: str = Field(..., min_length=2)
    customer_phone: str = Field(..., min_length=10)
    customer_email: Optional[EmailStr] = None
    site_location: str = Field(..., min_length=3)
    survey_number: Optional[str] = None
    district: str = "Erode"
    preferred_test_date: Optional[date] = None
    suspected_soil_type: Optional[str] = None
    test_category: Literal["GEOTECHNICAL", "AGRO_SOIL_HEALTH", "COMBINED"] = "GEOTECHNICAL"
    purpose: str = "Residential House Construction"
    plot_id: Optional[UUID] = None
    booking_id: Optional[UUID] = None


class SoilTestUpdateRequest(BaseModel):
    status_update: Literal["PENDING", "SAMPLE_COLLECTED", "TESTING", "REPORT_GENERATED", "COMPLETED"]
    bearing_capacity: Optional[str] = None
    ph_level: Optional[Decimal] = Field(None, ge=0, le=14)
    organic_carbon_percent: Optional[Decimal] = Field(None, ge=0, le=100)
    nitrogen_kg_ha: Optional[Decimal] = Field(None, ge=0)
    phosphorus_kg_ha: Optional[Decimal] = Field(None, ge=0)
    potassium_kg_ha: Optional[Decimal] = Field(None, ge=0)
    electrical_conductivity: Optional[Decimal] = Field(None, ge=0)
    soil_health_grade: Optional[Literal["OPTIMAL", "GOOD", "NEEDS_AMENDMENT"]] = None
    recommended_crops: Optional[str] = None
    report_pdf_url: Optional[str] = None
    recommendations: Optional[str] = None


class SoilTestRequestResponse(BaseModel):
    id: UUID
    plot_id: Optional[UUID] = None
    booking_id: Optional[UUID] = None
    customer_name: str
    customer_phone: str
    customer_email: Optional[str] = None
    site_location: str
    survey_number: Optional[str] = None
    district: str
    test_category: Optional[str] = None
    status: str
    bearing_capacity_measured: Optional[str] = None
    ph_level: Optional[Decimal] = None
    organic_carbon_percent: Optional[Decimal] = None
    nitrogen_kg_ha: Optional[Decimal] = None
    phosphorus_kg_ha: Optional[Decimal] = None
    potassium_kg_ha: Optional[Decimal] = None
    electrical_conductivity: Optional[Decimal] = None
    soil_health_grade: Optional[str] = None
    recommended_crops: Optional[str] = None
    report_pdf_url: Optional[str] = None
    engineer_recommendations: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


EstateAddonType = Literal[
    "FARMHOUSE_CONSTRUCTION",
    "FRUIT_AGRO_PLANTATION",
    "DRIP_IRRIGATION",
    "SOLAR_SETUP",
]
EstateMilestoneStatus = Literal[
    "PLANNED", "SOIL_PREP", "IN_PROGRESS", "INSPECTION", "COMPLETED", "ON_HOLD"
]


class EstateAddonCreate(BaseModel):
    booking_id: Optional[UUID] = None
    plot_id: Optional[UUID] = None
    latest_soil_report_id: Optional[UUID] = None
    addon_type: EstateAddonType
    package_title: str = Field(..., min_length=3, max_length=150)
    scope_details: Optional[Dict[str, Any]] = None
    estimated_cost: Decimal = Field(Decimal("0.00"), ge=0)
    target_completion_date: Optional[date] = None
    maintenance_notes: Optional[str] = None


class EstateAddonUpdate(BaseModel):
    milestone_status: Optional[EstateMilestoneStatus] = None
    completion_percent: Optional[int] = Field(None, ge=0, le=100)
    latest_soil_report_id: Optional[UUID] = None
    estimated_cost: Optional[Decimal] = Field(None, ge=0)
    target_completion_date: Optional[date] = None
    maintenance_notes: Optional[str] = None
    scope_details: Optional[Dict[str, Any]] = None


class EstateAddonResponse(BaseModel):
    id: UUID
    addon_code: str
    booking_id: Optional[UUID] = None
    plot_id: Optional[UUID] = None
    buyer_user_id: Optional[UUID] = None
    latest_soil_report_id: Optional[UUID] = None
    addon_type: str
    package_title: str
    scope_details: Optional[Dict[str, Any]] = None
    estimated_cost: Decimal
    milestone_status: str
    completion_percent: int
    target_completion_date: Optional[date] = None
    maintenance_notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==============================================================================
# SITE VISITS & EMPLOYEES
# ==============================================================================
class SiteVisitCreate(BaseModel):
    customer_name: str = Field(..., min_length=2)
    customer_phone: str = Field(..., min_length=10)
    customer_email: Optional[EmailStr] = None
    project_name: str = "Sri Ram City - Royal Enclave Phase 1"
    plot_id: Optional[UUID] = None
    scheduled_datetime: datetime
    pickup_required: bool = False
    pickup_location: Optional[str] = None


class SiteVisitResponse(BaseModel):
    id: UUID
    customer_name: str
    customer_phone: str
    customer_email: Optional[str] = None
    project_name: str
    scheduled_datetime: datetime
    pickup_required: bool
    pickup_location: Optional[str] = None
    status: str
    feedback: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EmployeeCreate(BaseModel):
    user_id: UUID
    employee_id_code: str
    department: str
    designation: str
    joining_date: date
    assigned_territory: str = "Perundurai & Erode Region"
    emergency_contact: Optional[str] = None


class EmployeeResponse(BaseModel):
    id: UUID
    user_id: UUID
    employee_id_code: str
    department: str
    designation: str
    joining_date: date
    assigned_territory: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
