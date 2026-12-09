from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


class RefundRequestCreate(BaseModel):
    reason: str = Field(..., max_length=1000)
    # Omitted = refund everything not yet refunded. Give an amount for a PARTIAL refund.
    amount: Optional[Decimal] = Field(None, gt=0, max_digits=14, decimal_places=2)

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 10:
            raise ValueError("A refund reason of at least 10 characters is required")
        return v


class RefundDecision(BaseModel):
    decision: Literal["APPROVE", "REJECT"]
    note: str = Field(..., max_length=1000)
    approval_reference: Optional[str] = Field(None, max_length=60)

    @field_validator("note")
    @classmethod
    def _note(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 5:
            raise ValueError("A decision note of at least 5 characters is required")
        return v
