"""Phase 20 - request schemas for the portfolio / reassignment API. Responses are plain dicts built by the service."""
from uuid import UUID

from pydantic import BaseModel, Field


class ReassignBody(BaseModel):
    to_leader_id: UUID
    reason: str = Field(..., min_length=10, max_length=1000)
    # Reference of the Admin approval (ticket / approval note number). Stored in the immutable ledger.
    approval_reference: str = Field(..., min_length=3, max_length=60)
