from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from backend.app.api.deps import require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import ConflictException, NotFoundException
from backend.app.core.logging import logger
from backend.app.core.roles import ADMIN_ROLES
from backend.app.models.auth import User
from backend.app.models.land import LandRecord, LayoutProject
from backend.app.schemas.base import APIResponse
from backend.app.schemas.land import (
    LandRecordCreate,
    LandRecordResponse,
    LandRecordUpdate,
    LandStatusUpdate,
    LayoutProjectCreate,
    LayoutProjectResponse,
    LayoutProjectUpdate,
)
from backend.app.services.audit_service import log_audit_event

router = APIRouter()


def _compute_total_price(area_sqft: Decimal, price_per_sqft: Decimal) -> Decimal:
    return (Decimal(area_sqft) * Decimal(price_per_sqft)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


# ==============================================================================
# LAYOUT PROJECTS (DTCP + TNRERA Sanctioned Master Layouts)
# ==============================================================================
@router.get("/projects", response_model=APIResponse[List[LayoutProjectResponse]])
def list_layout_projects(
    active_only: bool = Query(True),
    village: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Public listing of DTCP & TNRERA sanctioned layout projects."""
    query = db.query(LayoutProject)
    if active_only:
        query = query.filter(LayoutProject.is_active.is_(True))
    if village:
        query = query.filter(LayoutProject.village.ilike(f"%{village.strip()}%"))
    projects = query.order_by(LayoutProject.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(projects)} sanctioned layout projects",
        data=[LayoutProjectResponse.model_validate(p) for p in projects],
    )


@router.get("/projects/{project_id}", response_model=APIResponse[LayoutProjectResponse])
def get_layout_project(project_id: UUID, db: Session = Depends(get_db)):
    project = db.query(LayoutProject).filter(LayoutProject.id == project_id).first()
    if not project:
        raise NotFoundException("Layout project not found")
    return APIResponse(
        success=True,
        message="Layout project retrieved",
        data=LayoutProjectResponse.model_validate(project),
    )


@router.post("/projects", response_model=APIResponse[LayoutProjectResponse], status_code=status.HTTP_201_CREATED)
def create_layout_project(
    project_in: LayoutProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Create a DTCP & TNRERA registered layout project (ADMIN / SUPER_ADMIN only)."""
    existing = (
        db.query(LayoutProject)
        .filter(
            (LayoutProject.project_code == project_in.project_code)
            | (LayoutProject.name == project_in.name)
        )
        .first()
    )
    if existing:
        raise ConflictException("Layout project with this code or name already exists")

    project = LayoutProject(**project_in.model_dump())
    db.add(project)
    db.flush()
    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="layout_projects",
        entity_id=project.id,
        new_values={
            "project_code": project.project_code,
            "name": project.name,
            "dtcp_approval_number": project.dtcp_approval_number,
            "tnrera_registration_number": project.tnrera_registration_number,
            "village": project.village,
        },
    )
    db.commit()
    db.refresh(project)
    return APIResponse(
        success=True,
        message="Layout project created successfully",
        data=LayoutProjectResponse.model_validate(project),
    )


@router.patch("/projects/{project_id}", response_model=APIResponse[LayoutProjectResponse])
def update_layout_project(
    project_id: UUID,
    body: LayoutProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    project = db.query(LayoutProject).filter(LayoutProject.id == project_id).with_for_update().first()
    if not project:
        raise NotFoundException("Layout project not found")

    update_data = body.model_dump(exclude_unset=True)
    old_values = {k: getattr(project, k) for k in update_data}
    for k, v in update_data.items():
        setattr(project, k, v)

    log_audit_event(
        db,
        user_id=current_user.id,
        action="UPDATE",
        entity_name="layout_projects",
        entity_id=project.id,
        old_values=old_values,
        new_values=update_data,
    )
    db.commit()
    db.refresh(project)
    return APIResponse(
        success=True,
        message="Layout project updated",
        data=LayoutProjectResponse.model_validate(project),
    )


# ==============================================================================
# INDIVIDUAL PLOTS INVENTORY
# ==============================================================================
@router.get("", response_model=APIResponse[List[LandRecordResponse]])
def list_land_records(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    layout_project_id: Optional[UUID] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    facing_direction: Optional[str] = None,
    village: Optional[str] = None,
    featured_only: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    """Public listing of individual demarcated plots across sanctioned layout projects."""
    query = db.query(LandRecord)
    if layout_project_id:
        query = query.filter(LandRecord.layout_project_id == layout_project_id)
    if status_filter:
        query = query.filter(LandRecord.status == status_filter)
    if facing_direction:
        query = query.filter(LandRecord.facing_direction == facing_direction)
    if village:
        query = query.join(LayoutProject).filter(LayoutProject.village.ilike(f"%{village.strip()}%"))
    if featured_only is not None:
        query = query.filter(LandRecord.is_featured.is_(featured_only))

    total = query.count()
    records = query.order_by(LandRecord.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(records)} plot records",
        data=[LandRecordResponse.model_validate(r) for r in records],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.get("/{record_id}", response_model=APIResponse[LandRecordResponse])
def get_land_record(record_id: UUID, db: Session = Depends(get_db)):
    record = db.query(LandRecord).filter(LandRecord.id == record_id).first()
    if not record:
        raise NotFoundException("Plot record not found")
    return APIResponse(
        success=True,
        message="Plot record retrieved",
        data=LandRecordResponse.model_validate(record),
    )


@router.post("", response_model=APIResponse[LandRecordResponse], status_code=status.HTTP_201_CREATED)
def create_land_record(
    record_in: LandRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Add an individual plot under a sanctioned LayoutProject (ADMIN / SUPER_ADMIN only)."""
    project = db.query(LayoutProject).filter(LayoutProject.id == record_in.layout_project_id).first()
    if not project:
        raise NotFoundException("Referenced layout project not found")

    dup = (
        db.query(LandRecord)
        .filter(
            LandRecord.layout_project_id == record_in.layout_project_id,
            LandRecord.plot_number == record_in.plot_number,
        )
        .first()
    )
    if dup:
        raise ConflictException(f"Plot {record_in.plot_number} already exists in layout {project.name}")

    data = record_in.model_dump()
    data["total_price"] = _compute_total_price(record_in.area_sqft, record_in.price_per_sqft)
    record = LandRecord(**data)
    db.add(record)
    db.flush()

    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="land_records",
        entity_id=record.id,
        new_values={
            "layout_project_id": str(record.layout_project_id),
            "plot_number": record.plot_number,
            "area_sqft": record.area_sqft,
            "price_per_sqft": record.price_per_sqft,
            "total_price": record.total_price,
            "status": record.status,
        },
    )
    db.commit()
    db.refresh(record)
    logger.info(f"Plot {record.plot_number} created under layout {project.name} by {current_user.id}")
    return APIResponse(
        success=True,
        message="Plot created successfully",
        data=LandRecordResponse.model_validate(record),
    )


@router.patch("/{record_id}", response_model=APIResponse[LandRecordResponse])
def update_land_record(
    record_id: UUID,
    body: LandRecordUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    record = db.query(LandRecord).filter(LandRecord.id == record_id).with_for_update().first()
    if not record:
        raise NotFoundException("Plot record not found")

    update_data = body.model_dump(exclude_unset=True)
    old_values = {k: getattr(record, k) for k in update_data}
    if "area_sqft" in update_data or "price_per_sqft" in update_data:
        old_values["total_price"] = record.total_price

    for field, val in update_data.items():
        setattr(record, field, val)

    if "area_sqft" in update_data or "price_per_sqft" in update_data:
        record.total_price = _compute_total_price(record.area_sqft, record.price_per_sqft)
        update_data["total_price"] = record.total_price

    log_audit_event(
        db,
        user_id=current_user.id,
        action="UPDATE",
        entity_name="land_records",
        entity_id=record.id,
        old_values=old_values,
        new_values=update_data,
    )
    db.commit()
    db.refresh(record)
    return APIResponse(success=True, message="Plot updated", data=LandRecordResponse.model_validate(record))


@router.patch("/{record_id}/status", response_model=APIResponse[LandRecordResponse])
def update_land_status(
    record_id: UUID,
    body: LandStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Administrative plot status override with strict audit logging."""
    record = db.query(LandRecord).filter(LandRecord.id == record_id).with_for_update().first()
    if not record:
        raise NotFoundException("Plot record not found")

    old_status = record.status
    record.status = body.status
    log_audit_event(
        db,
        user_id=current_user.id,
        action="STATUS_CHANGE",
        entity_name="land_records",
        entity_id=record.id,
        old_values={"status": old_status},
        new_values={"status": record.status},
    )
    db.commit()
    db.refresh(record)
    return APIResponse(success=True, message="Plot status updated", data=LandRecordResponse.model_validate(record))
