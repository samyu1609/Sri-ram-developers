from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


LandStatus = Literal["AVAILABLE", "BLOCKED", "BOOKED", "REGISTERED"]
FacingDirection = Literal[
    "NORTH", "SOUTH", "EAST", "WEST", "NORTH_EAST", "NORTH_WEST", "SOUTH_EAST", "SOUTH_WEST"
]
LegalStatus = Literal["VERIFIED", "IN_PROGRESS", "PENDING"]
ProjectType = Literal["RESIDENTIAL_LAYOUT", "MANAGED_FARMLAND", "AGRO_ESTATE"]


class LayoutProjectBase(BaseModel):
    project_code: str = Field(..., min_length=2, max_length=50)
    name: str = Field(..., min_length=2, max_length=150)
    project_type: ProjectType = "RESIDENTIAL_LAYOUT"
    dtcp_approval_number: str = Field(..., min_length=3, max_length=100)
    tnrera_registration_number: str = Field(..., min_length=3, max_length=100)
    village: str = Field(..., min_length=2, max_length=120)
    taluk: str = Field("Perundurai", max_length=100)
    district: str = Field("Erode", max_length=100)
    state: str = Field("Tamil Nadu", max_length=100)
    survey_numbers: str = Field(..., min_length=1, max_length=255)
    location: str = Field(..., min_length=2, max_length=255)
    total_extent_acres: Optional[Decimal] = Field(None, gt=0)
    layout_plan_url: Optional[str] = None
    google_maps_url: Optional[str] = None
    description: Optional[str] = None
    is_active: bool = True


class LayoutProjectCreate(LayoutProjectBase):
    pass


class LayoutProjectUpdate(BaseModel):
    name: Optional[str] = None
    project_type: Optional[ProjectType] = None
    dtcp_approval_number: Optional[str] = None
    tnrera_registration_number: Optional[str] = None
    village: Optional[str] = None
    taluk: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    survey_numbers: Optional[str] = None
    location: Optional[str] = None
    total_extent_acres: Optional[Decimal] = Field(None, gt=0)
    layout_plan_url: Optional[str] = None
    google_maps_url: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class LayoutProjectResponse(LayoutProjectBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LandRecordBase(BaseModel):
    layout_project_id: UUID
    plot_number: str = Field(..., min_length=1, max_length=50)
    survey_number: str = Field(..., min_length=1, max_length=100)
    area_sqft: Decimal = Field(..., gt=0)
    facing_direction: FacingDirection = "EAST"
    plot_dimensions: str = Field("30 x 40 ft", max_length=100)
    road_width_ft: Decimal = Field(Decimal("30.00"), gt=0)
    price_per_sqft: Decimal = Field(..., gt=0)
    status: LandStatus = "AVAILABLE"
    legal_clearance_status: LegalStatus = "VERIFIED"
    water_facility: bool = True
    electricity_facility: bool = True
    nearby_landmarks: Optional[str] = None
    boundaries: Optional[str] = None
    description: Optional[str] = None
    site_photo_url: Optional[str] = None
    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None
    is_featured: bool = False


class LandRecordCreate(LandRecordBase):
    """total_price is strictly computed server-side as area_sqft * price_per_sqft."""


class LandRecordUpdate(BaseModel):
    survey_number: Optional[str] = None
    plot_number: Optional[str] = None
    area_sqft: Optional[Decimal] = Field(None, gt=0)
    facing_direction: Optional[FacingDirection] = None
    plot_dimensions: Optional[str] = None
    road_width_ft: Optional[Decimal] = Field(None, gt=0)
    price_per_sqft: Optional[Decimal] = Field(None, gt=0)
    legal_clearance_status: Optional[LegalStatus] = None
    water_facility: Optional[bool] = None
    electricity_facility: Optional[bool] = None
    nearby_landmarks: Optional[str] = None
    boundaries: Optional[str] = None
    description: Optional[str] = None
    site_photo_url: Optional[str] = None
    is_featured: Optional[bool] = None


class LandStatusUpdate(BaseModel):
    status: LandStatus


class LandRecordResponse(LandRecordBase):
    id: UUID
    layout_project_id: Optional[UUID] = None
    area_sqft: Optional[Decimal] = Decimal("0")
    facing_direction: Optional[FacingDirection] = "EAST"
    total_price: Optional[Decimal] = Decimal("0")
    status: str = "AVAILABLE"
    layout_name: str = ""
    village: str = ""
    dtcp_approval_number: str = ""
    tnrera_registration_number: str = ""
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
