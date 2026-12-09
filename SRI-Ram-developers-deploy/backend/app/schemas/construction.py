from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

ConstructionStatus = Literal[
    "REQUESTED",
    "VERIFIED",
    "INSPECTED",
    "ESTIMATED",
    "ESTIMATE_APPROVED",
    "AGREEMENT_SIGNED",
    "IN_PROGRESS",
    "QUALITY_VERIFIED",
    "COMPLETED",
    "HANDED_OVER",
    "REJECTED",
]


class ConstructionRequestCreate(BaseModel):
    buyer_id: UUID
    plot_id: UUID
    booking_id: Optional[UUID] = None
    requirements: str = Field(..., min_length=5, max_length=2000)
    supporting_doc_url: Optional[str] = None


class ConstructionStageUpdate(BaseModel):
    status: ConstructionStatus
    assigned_engineer_id: Optional[UUID] = None
    inspection_findings: Optional[str] = None
    site_photo_url: Optional[str] = None
    estimate_amount: Optional[Decimal] = None
    estimate_items: Optional[List[Dict[str, Any]]] = None
    approved_amount: Optional[Decimal] = None
    approval_remarks: Optional[str] = None
    agreement_number: Optional[str] = None
    signed_agreement_url: Optional[str] = None
    quality_checklist: Optional[Dict[str, Any]] = None
    defects_notes: Optional[str] = None
    completion_certificate_no: Optional[str] = None
    handover_acknowledged_by: Optional[str] = None


class ConstructionMilestoneCreate(BaseModel):
    sequence_no: int = Field(1, ge=1)
    title: str = Field(..., min_length=2, max_length=160)
    planned_date: Optional[str] = None
    notes: Optional[str] = None


class ConstructionMilestoneUpdate(BaseModel):
    actual_date: Optional[str] = None
    progress_percent: Optional[int] = Field(None, ge=0, le=100)
    status: Optional[Literal["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"]] = None
    notes: Optional[str] = None


class ConstructionExpenseCreate(BaseModel):
    expense_type: Literal["MATERIAL", "LABOUR"]
    description: str = Field(..., min_length=2, max_length=255)
    quantity: Decimal = Field(Decimal("1"), gt=0)
    unit_cost: Decimal = Field(..., ge=0)
    expense_date: Optional[str] = None


class ConstructionProgressCreate(BaseModel):
    milestone_id: Optional[UUID] = None
    summary: str = Field(..., min_length=3, max_length=2000)
    photo_url: Optional[str] = None
    document_url: Optional[str] = None


class ConstructionMilestoneResponse(BaseModel):
    id: UUID
    project_id: UUID
    sequence_no: int
    title: str
    planned_date: Optional[str] = None
    actual_date: Optional[str] = None
    progress_percent: int
    status: str
    notes: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class ConstructionExpenseResponse(BaseModel):
    id: UUID
    project_id: UUID
    expense_type: str
    description: str
    quantity: Decimal
    unit_cost: Decimal
    total_cost: Decimal
    expense_date: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class ConstructionProgressResponse(BaseModel):
    id: UUID
    project_id: UUID
    milestone_id: Optional[UUID] = None
    summary: str
    photo_url: Optional[str] = None
    document_url: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ConstructionProjectResponse(BaseModel):
    id: UUID
    project_code: str
    buyer_id: UUID
    plot_id: UUID
    booking_id: Optional[UUID] = None
    assigned_engineer_id: Optional[UUID] = None
    status: str
    requirements: str
    supporting_doc_url: Optional[str] = None
    inspection_date: Optional[datetime] = None
    inspection_findings: Optional[str] = None
    site_photo_url: Optional[str] = None
    estimate_amount: Decimal
    estimate_items: Optional[List[Dict[str, Any]]] = None
    approved_amount: Decimal
    approval_remarks: Optional[str] = None
    agreement_number: Optional[str] = None
    agreement_date: Optional[datetime] = None
    signed_agreement_url: Optional[str] = None
    quality_checklist: Optional[Dict[str, Any]] = None
    defects_notes: Optional[str] = None
    completion_certificate_no: Optional[str] = None
    completion_date: Optional[datetime] = None
    handover_date: Optional[datetime] = None
    handover_acknowledged_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    buyer_name: str = ""
    plot_number: str = ""
    total_expenses: Decimal = Decimal("0")
    milestones: List[ConstructionMilestoneResponse] = []
    expenses: List[ConstructionExpenseResponse] = []
    progress_logs: List[ConstructionProgressResponse] = []
    model_config = ConfigDict(from_attributes=True)
