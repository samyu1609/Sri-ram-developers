"""Phase 19 - request/response schemas. Sensitive values are write-only; responses carry masked forms only."""
import re
from datetime import date
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

MOBILE_RE = re.compile(r"^[6-9]\d{9}$")
PAN_RE = re.compile(r"^[A-Z]{5}\d{4}[A-Z]$")
IFSC_RE = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")

# Verhoeff tables (Aadhaar checksum)
_D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],
      [5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]]
_P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],
      [4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]]


def aadhaar_valid(num: str) -> bool:
    if not re.fullmatch(r"[2-9]\d{11}", num):
        return False
    c = 0
    for i, ch in enumerate(reversed(num)):
        c = _D[c][_P[i % 8][int(ch)]]
    return c == 0


def canonical_mobile(raw: str) -> str:
    digits = re.sub(r"[\s\-()]", "", raw or "")
    if digits.startswith("+91"):
        digits = digits[3:]
    elif digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if not MOBILE_RE.fullmatch(digits):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return "+91" + digits


class InvitationToken(BaseModel):
    token: str = Field(..., min_length=20, max_length=200, repr=False)


class LeaderReference(BaseModel):
    reference_id: str = Field(..., min_length=12, max_length=30)

    @field_validator("reference_id")
    @classmethod
    def _leader_reference(cls, value: str) -> str:
        value = value.strip().upper()
        if not re.fullmatch(r"SM-\d{6}-\d{3,}", value):
            raise ValueError("Enter a valid Leader reference ID")
        return value


class RegistrationStart(InvitationToken):
    full_name: str = Field(..., min_length=2, max_length=150)
    father_or_spouse_name: Optional[str] = Field(None, max_length=150)
    dob: date
    gender: Optional[str] = Field(None, pattern="^(MALE|FEMALE|OTHER)$")
    mobile: str
    email: EmailStr
    address_line1: str = Field(..., min_length=3, max_length=255)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    postal_code: str = Field(..., pattern=r"^\d{6}$")
    # Collected only when COLLECT_* flags are on; otherwise the server rejects them.
    aadhaar_number: Optional[str] = Field(None, repr=False)
    pan_number: Optional[str] = Field(None, repr=False)
    bank_account_number: Optional[str] = Field(None, repr=False)
    bank_ifsc: Optional[str] = None
    bank_name: Optional[str] = Field(None, max_length=100)

    @field_validator("full_name", "father_or_spouse_name", "city", "state", "address_line1", "bank_name")
    @classmethod
    def _strip(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("mobile")
    @classmethod
    def _mobile(cls, v):
        return canonical_mobile(v)

    @field_validator("dob")
    @classmethod
    def _adult(cls, v: date):
        today = date.today()
        age = today.year - v.year - ((today.month, today.day) < (v.month, v.day))
        if age < 18 or age > 110:
            raise ValueError("Applicant must be an adult (18 or older)")
        return v

    @field_validator("aadhaar_number")
    @classmethod
    def _aadhaar(cls, v):
        if v is None or v == "":
            return None
        v = re.sub(r"\s", "", v)
        if not aadhaar_valid(v):
            raise ValueError("Aadhaar number is not valid")
        return v

    @field_validator("pan_number")
    @classmethod
    def _pan(cls, v):
        if v is None or v == "":
            return None
        v = v.strip().upper()
        if not PAN_RE.fullmatch(v):
            raise ValueError("PAN format is not valid")
        return v

    @field_validator("bank_account_number")
    @classmethod
    def _acct(cls, v):
        if v is None or v == "":
            return None
        v = re.sub(r"\s", "", v)
        if not re.fullmatch(r"\d{9,18}", v):
            raise ValueError("Bank account number must be 9-18 digits")
        return v

    @field_validator("bank_ifsc")
    @classmethod
    def _ifsc(cls, v):
        if v is None or v == "":
            return None
        v = v.strip().upper()
        if not IFSC_RE.fullmatch(v):
            raise ValueError("IFSC format is not valid")
        return v


class OtpSend(BaseModel):
    channel: str = Field(..., pattern="^(MOBILE|EMAIL)$")


class OtpVerify(OtpSend):
    code: str = Field(..., min_length=4, max_length=10, repr=False)


class PasswordSet(BaseModel):
    password: str = Field(..., min_length=1, max_length=128, repr=False)
    confirm_password: str = Field(..., min_length=1, max_length=128, repr=False)


class ConsentSubmit(BaseModel):
    accept_privacy_notice: bool
    accept_terms: bool
    privacy_notice_version: str = Field(..., max_length=20)
    terms_version: str = Field(..., max_length=20)


class RejectBody(BaseModel):
    reason: str = Field(..., min_length=5, max_length=1000)


class ApproveBody(BaseModel):
    note: Optional[str] = Field(None, max_length=1000)


class RegistrationStatusOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    status: str
    mobile_masked: str
    email_masked: str
    mobile_verified: bool
    email_verified: bool
    password_set: bool
    consent_accepted: bool
    status_reason: Optional[str] = None
    member_login_id: Optional[str] = None     # only once APPROVED
    privacy_notice_version: Optional[str] = None
    terms_version: Optional[str] = None


def mask_mobile(m: str) -> str:
    return m[:3] + "*" * max(len(m) - 5, 1) + m[-2:] if m else ""


def mask_email(e: str) -> str:
    local, _, dom = (e or "").partition("@")
    return f"{local[:1]}{'*' * max(len(local) - 1, 1)}@{dom}"
