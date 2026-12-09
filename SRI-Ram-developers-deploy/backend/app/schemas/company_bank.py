import re
from typing import Optional
from uuid import UUID
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

_IFSC = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
_ACCOUNT = re.compile(r"^[0-9]{9,18}$")
_UPI = re.compile(r"^[A-Za-z0-9.\-_]{2,64}@[A-Za-z][A-Za-z0-9.\-]{1,30}$")


def _clean(v: Optional[str]) -> Optional[str]:
    v = (v or "").strip()
    return v or None


class CompanyBankCreate(BaseModel):
    label: str = Field(..., min_length=2, max_length=80)
    account_name: str = Field(..., min_length=2, max_length=150)
    bank_name: str = Field(..., min_length=2, max_length=100)
    branch_name: Optional[str] = Field(None, max_length=100)
    account_number: str
    ifsc: str
    account_type: str = Field("CURRENT", pattern="^(CURRENT|SAVINGS|ESCROW)$")
    upi_id: Optional[str] = Field(None, max_length=100)
    purpose: Optional[str] = Field(None, max_length=200)
    make_primary: bool = False
    change_reason: str = Field(..., max_length=500)

    @field_validator("account_number")
    @classmethod
    def _acc(cls, v: str) -> str:
        v = re.sub(r"\s+", "", v or "")
        if not _ACCOUNT.match(v):
            raise ValueError("Account number must be 9 to 18 digits")
        return v

    @field_validator("ifsc")
    @classmethod
    def _ifsc(cls, v: str) -> str:
        v = (v or "").strip().upper()
        if not _IFSC.match(v):
            raise ValueError("IFSC must look like SBIN0001234")
        return v

    @field_validator("upi_id")
    @classmethod
    def _upi(cls, v: Optional[str]) -> Optional[str]:
        v = _clean(v)
        if v and not _UPI.match(v):
            raise ValueError("UPI id must look like name@bank")
        return v

    @field_validator("change_reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 10:
            raise ValueError("A reason of at least 10 characters is required")
        return v


class CompanyBankUpdate(BaseModel):
    """Account number and IFSC are deliberately absent: they cannot be edited."""
    label: Optional[str] = Field(None, min_length=2, max_length=80)
    account_name: Optional[str] = Field(None, min_length=2, max_length=150)
    bank_name: Optional[str] = Field(None, min_length=2, max_length=100)
    branch_name: Optional[str] = Field(None, max_length=100)
    upi_id: Optional[str] = Field(None, max_length=100)
    purpose: Optional[str] = Field(None, max_length=200)
    is_active: Optional[bool] = None
    is_primary: Optional[bool] = None
    change_reason: str = Field(..., max_length=500)

    @field_validator("upi_id")
    @classmethod
    def _upi(cls, v: Optional[str]) -> Optional[str]:
        v = _clean(v)
        if v and not _UPI.match(v):
            raise ValueError("UPI id must look like name@bank")
        return v

    @field_validator("change_reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 10:
            raise ValueError("A reason of at least 10 characters is required")
        return v


class CompanyBankResponse(BaseModel):
    id: UUID
    label: str
    account_name: str
    bank_name: str
    branch_name: Optional[str] = None
    account_number: str
    ifsc: str
    account_type: str
    upi_id: Optional[str] = None
    purpose: Optional[str] = None
    is_active: bool
    is_primary: bool
    updated_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)
