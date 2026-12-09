"""Schemas for restored Customer Profile & Compliant Visual Hierarchy Tree endpoints."""
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field


CustomerProfileStatus = Literal[
    "PENDING",
    "KYC_VERIFIED",
    "ACTIVE",
    "BOOKED",
    "COMPLETED",
]

PlacementSide = Literal["LEFT", "RIGHT"]


class CustomerCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    father_or_spouse_name: str = Field("Self", min_length=2, max_length=150)
    dob: Optional[date] = None
    occupation: Optional[str] = Field(None, max_length=100)
    mobile_number: str = Field(..., min_length=10, max_length=20)
    email: Optional[EmailStr] = None
    address: str = Field(..., min_length=3)
    city: str = Field("Perundurai", max_length=100)
    taluk: str = Field("Perundurai", max_length=100)
    district: str = Field("Erode", max_length=100)
    state: str = Field("Tamil Nadu", max_length=100)
    pincode: Optional[str] = Field(None, max_length=12)
    aadhaar_number: str = Field(..., min_length=4, max_length=20)
    pan_number: Optional[str] = Field(None, max_length=20)
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    co_applicant_name: Optional[str] = None
    co_applicant_relationship: Optional[str] = None
    nominee_name: Optional[str] = None
    nominee_relationship: Optional[str] = None
    profile_status: CustomerProfileStatus = "PENDING"
    assigned_agent_id: Optional[UUID] = None
    assigned_staff_id: Optional[UUID] = None
    sponsor_code: Optional[str] = None
    placement_side: Optional[PlacementSide] = None
    tree_stage: int = Field(1, ge=1, le=7)


class CustomerUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    father_or_spouse_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile_number: Optional[str] = Field(None, min_length=10, max_length=20)
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    city: Optional[str] = None
    taluk: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    pan_number: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    nominee_name: Optional[str] = None
    nominee_relationship: Optional[str] = None
    profile_status: Optional[CustomerProfileStatus] = None
    assigned_agent_id: Optional[UUID] = None
    assigned_staff_id: Optional[UUID] = None
    sponsor_code: Optional[str] = None
    placement_side: Optional[PlacementSide] = None
    tree_stage: Optional[int] = Field(None, ge=1, le=7)
    kyc_notes: Optional[str] = None


class CustomerStatusUpdateRequest(BaseModel):
    profile_status: CustomerProfileStatus
    kyc_notes: Optional[str] = None


class CustomerPlotSummary(BaseModel):
    booking_id: UUID
    booking_number: str
    booking_status: str
    plot_id: UUID
    plot_number: str
    layout_name: str
    area_sqft: Decimal
    agreed_total_price: Decimal
    total_paid_amount: Decimal
    pending_balance: Decimal
    current_stage: str


class CustomerDetailResponse(BaseModel):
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
    bank_account_number: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    nominee_name: Optional[str] = None
    nominee_relationship: Optional[str] = None
    kyc_status: str
    profile_status: str
    kyc_notes: Optional[str] = None
    joined_date: datetime
    created_at: datetime
    assigned_agent_id: Optional[UUID] = None
    assigned_staff_id: Optional[UUID] = None
    assigned_agent_name: Optional[str] = None
    assigned_agent_code: Optional[str] = None
    sponsor_buyer_id: Optional[UUID] = None
    sponsor_user_id: Optional[UUID] = None
    sponsor_code: Optional[str] = None
    sponsor_name: Optional[str] = None
    placement_side: Optional[str] = None
    tree_stage: int = 1
    allocated_plots_count: int = 0
    allocated_plot_label: Optional[str] = None
    allocated_stage: str = "Onboarding"
    total_invested: Decimal = Decimal("0.00")
    total_commission: Decimal = Decimal("0.00")
    left_branch_count: int = 0
    right_branch_count: int = 0
    plots: List[CustomerPlotSummary] = []

    model_config = ConfigDict(from_attributes=True)


class HierarchyTreeNode(BaseModel):
    id: str
    buyer_id: Optional[str] = None
    member_id: str
    name: str
    full_name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    stage: int = 1
    tier: str = "Buyer"
    plan_name: str = "Direct Plot Buyer"
    status: str = "PENDING"
    profile_status: str = "PENDING"
    kyc_status: str = "PENDING"
    node_type: Literal["COMPANY", "RERA_AGENT", "BUYER"] = "BUYER"
    placement_side: Optional[str] = None
    sponsor_id: Optional[str] = None
    sponsor_name: Optional[str] = None
    assigned_agent_name: Optional[str] = None
    allocated_plot: Optional[str] = None
    allocated_stage: Optional[str] = None
    total_investment: float = 0.0
    created_at: Optional[str] = None
    left_count: int = 0
    right_count: int = 0
    total_downline: int = 0
    total_direct: int = 0
    left: Optional[Dict[str, Any]] = None
    right: Optional[Dict[str, Any]] = None
    children: List[Dict[str, Any]] = []
    has_children: bool = False
