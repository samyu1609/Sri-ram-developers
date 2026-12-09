"""Phase 18 request/response schemas for Admin Leader management."""
import re
from datetime import date, datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from backend.app.schemas.enterprise import _normalize_indian_phone

LeaderStatus = Literal["DRAFT", "PENDING_VERIFICATION", "ACTIVE", "SUSPENDED", "REJECTED"]
KycStatus = Literal["PENDING", "VERIFIED", "REJECTED"]
BusinessType = Literal["INDIVIDUAL", "PROPRIETORSHIP", "PARTNERSHIP", "COMPANY"]

_PAN = re.compile(r"[A-Z]{5}\d{4}[A-Z]")
_GST = re.compile(r"\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]")
_POSTAL = re.compile(r"\d{6}")


def mask_pan(pan: Optional[str]) -> Optional[str]:
    return None if not pan else pan[:2] + "*" * 6 + pan[-2:]


def _clean(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    v = " ".join(v.split())
    return v or None


class _Fields(BaseModel):
    """Shared validators. ``extra='forbid'`` means generated IDs, status, user_id etc. are rejected with 422."""
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @field_validator("mobile", check_fields=False)
    @classmethod
    def _mobile(cls, v):
        return None if v is None else _normalize_indian_phone(v)

    @field_validator("pan_number", check_fields=False)
    @classmethod
    def _pan_v(cls, v):
        if v is None or not v.strip():
            return None
        v = v.strip().upper()
        if not _PAN.fullmatch(v):
            raise ValueError("Invalid PAN format (expected e.g. ABCDE1234F)")
        return v

    @field_validator("gst_number", check_fields=False)
    @classmethod
    def _gst_v(cls, v):
        if v is None or not v.strip():
            return None
        v = v.strip().upper()
        if not _GST.fullmatch(v):
            raise ValueError("Invalid GSTIN format (15 characters, e.g. 33ABCDE1234F1Z5)")
        return v

    @field_validator("postal_code", check_fields=False)
    @classmethod
    def _postal_v(cls, v):
        if v is None or not v.strip():
            return None
        if not _POSTAL.fullmatch(v.strip()):
            raise ValueError("PIN code must be 6 digits")
        return v.strip()

    @field_validator("full_name", "address_line1", "address_line2", "city", "state", "business_name",
                     check_fields=False)
    @classmethod
    def _text(cls, v):
        return _clean(v)


class LeaderCreate(_Fields):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    mobile: str = Field(..., min_length=10, max_length=20)
    address_line1: str = Field(..., min_length=3, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    postal_code: str = Field(..., min_length=6, max_length=6)
    business_name: str = Field(..., min_length=2, max_length=150)
    business_type: BusinessType
    pan_number: str = Field(..., min_length=10, max_length=10)
    gst_number: Optional[str] = Field(None, max_length=15)


class LeaderUpdate(_Fields):
    """Only fields an Admin may change. IDs, status, KYC decision and user link are not accepted."""
    expected_version: Optional[int] = Field(None, ge=1)
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    mobile: Optional[str] = Field(None, min_length=10, max_length=20)
    address_line1: Optional[str] = Field(None, min_length=3, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: Optional[str] = Field(None, min_length=2, max_length=100)
    state: Optional[str] = Field(None, min_length=2, max_length=100)
    postal_code: Optional[str] = Field(None, max_length=6)
    business_name: Optional[str] = Field(None, min_length=2, max_length=150)
    business_type: Optional[BusinessType] = None
    pan_number: Optional[str] = Field(None, max_length=10)
    gst_number: Optional[str] = Field(None, max_length=15)


class KycDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: Literal["VERIFIED", "REJECTED", "PENDING"]
    note: Optional[str] = Field(None, max_length=1000)


class StatusChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: LeaderStatus
    reason: Optional[str] = Field(None, max_length=1000)


class SlotGrantCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    extra_slots: int = Field(..., ge=1, le=20)
    reason: str = Field(..., min_length=10, max_length=1000)


class SlotRevoke(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(..., min_length=10, max_length=1000)


class ReasonBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: Optional[str] = Field(None, max_length=1000)


class DemoSeedRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    count: int = Field(32, ge=1, le=32)


class LeaderOut(BaseModel):
    model_config = ConfigDict(from_attributes=False)
    id: UUID
    login_id: str
    reference_id: str
    order_no: Optional[int] = None
    status: LeaderStatus
    status_reason: Optional[str] = None
    kyc_status: KycStatus
    kyc_note: Optional[str] = None
    kyc_verified_at: Optional[datetime] = None
    full_name: str
    email: str
    mobile: Optional[str] = None
    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    postal_code: Optional[str] = None
    country: str
    business_name: Optional[str] = None
    business_type: Optional[str] = None
    pan_masked: Optional[str] = None
    gst_number: Optional[str] = None
    email_verified_at: Optional[datetime] = None
    mobile_verified_at: Optional[datetime] = None
    activated_at: Optional[datetime] = None
    activation_sent_at: Optional[datetime] = None
    activation_send_count: int = 0
    activation_delivery: Optional[str] = None
    is_synthetic: bool
    version: int
    created_at: datetime
    updated_at: datetime
    allowed_transitions: List[str] = []
    missing_required: List[str] = []


class ActivationInspect(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(..., min_length=32, max_length=200)


class ActivationOtpVerify(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(..., min_length=32, max_length=200, repr=False)
    code: str = Field(..., min_length=4, max_length=8, repr=False)


class ActivationDetailsConfirm(_Fields):
    """Leader confirms the details the office recorded. Only the address may be corrected here;
    name, mobile, e-mail, PAN and business identity stay office-controlled (they are KYC-verified)."""
    token: str = Field(..., min_length=32, max_length=200, repr=False)
    confirmed: bool
    address_line1: Optional[str] = Field(None, min_length=3, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: Optional[str] = Field(None, min_length=2, max_length=100)
    state: Optional[str] = Field(None, min_length=2, max_length=100)
    postal_code: Optional[str] = Field(None, max_length=6)

    @field_validator("confirmed")
    @classmethod
    def _must_confirm(cls, v):
        if v is not True:
            raise ValueError("Please confirm that your details are correct")
        return v


class ActivationComplete(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(..., min_length=32, max_length=200)
    password: str = Field(..., min_length=12, max_length=128, repr=False)
    confirm_password: str = Field(..., min_length=12, max_length=128, repr=False)


# ---- Phase 25 part 4B: Leader joining fee
from datetime import date as _date  # noqa: E402
from decimal import Decimal as _Decimal  # noqa: E402
from typing import Literal as _Literal  # noqa: E402


class FeeRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    amount: _Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    method: _Literal["BANK_TRANSFER", "UPI", "CASH", "CHEQUE"]
    reference_number: str = Field(..., min_length=3, max_length=80)
    received_on: _date
    note: Optional[str] = Field(None, max_length=1000)


class FeeDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: _Literal["VERIFY", "REJECT"]
    reason: Optional[str] = Field(None, max_length=1000)


class FeeRefundRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(..., min_length=10, max_length=1000)


class FeeRefundDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: _Literal["APPROVE", "REJECT"]
    note: str = Field(..., min_length=10, max_length=1000)
    approval_reference: Optional[str] = Field(None, max_length=80)
