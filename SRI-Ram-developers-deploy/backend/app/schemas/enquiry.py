from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID
import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class EnquiryBase(BaseModel):
    prospect_name: str = Field(..., min_length=2, max_length=150)
    prospect_phone: str = Field(..., min_length=10, max_length=20)
    # Digits only after normalisation; accepts +91 / spaces / dashes
    @field_validator("prospect_phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = re.sub(r"[\s\-()]", "", v)
        if cleaned.startswith("+91"):
            cleaned = cleaned[3:]
        elif cleaned.startswith("91") and len(cleaned) == 12:
            cleaned = cleaned[2:]
        if not re.fullmatch(r"[6-9]\d{9}", cleaned):
            raise ValueError("Enter a valid 10-digit Indian mobile number")
        return cleaned

    prospect_email: Optional[EmailStr] = None
    interested_project: Optional[str] = None
    preferred_budget: Optional[Decimal] = Field(None, ge=0)
    notes: Optional[str] = Field(None, max_length=2000)


EnquiryStatus = Literal["NEW", "CONTACTED", "SITE_VISIT_SCHEDULED", "CONVERTED", "CLOSED"]


class EnquiryCreate(EnquiryBase):
    """Public submission. Status and assignment are server-controlled."""


class EnquiryUpdate(BaseModel):
    status: Optional[EnquiryStatus] = None
    assigned_staff_id: Optional[UUID] = None
    notes: Optional[str] = Field(None, max_length=2000)


class EnquiryResponse(EnquiryBase):
    id: UUID
    status: str
    assigned_staff_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

