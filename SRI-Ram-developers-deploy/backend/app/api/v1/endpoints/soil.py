from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from backend.app.api.deps import (
    get_current_active_user,
    get_optional_current_user,
    get_user_roles,
    require_roles,
)
from backend.app.core.database import get_db
from backend.app.core.exceptions import ForbiddenException, NotFoundException
from backend.app.core.logging import logger
from backend.app.core.roles import BACKOFFICE_ROLES, CUSTOMER, ENQUIRY_ROLES, MEMBER, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.soil import EstateAddonProject, SoilTestRequest, SoilTypeMaster
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import (
    EstateAddonCreate,
    EstateAddonResponse,
    EstateAddonUpdate,
    SoilTestRequestCreate,
    SoilTestRequestResponse,
    SoilTestUpdateRequest,
    SoilTypeResponse,
)
from backend.app.services.audit_service import log_audit_event
from backend.app.services.booking_service import generate_code

router = APIRouter()


@router.get("/types", response_model=APIResponse[List[SoilTypeResponse]])
def get_soil_types(db: Session = Depends(get_db)):
    """Educational module: Retrieve detailed geotechnical data for all 8 construction soil types."""
    soils = db.query(SoilTypeMaster).order_by(SoilTypeMaster.code.asc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(soils)} soil types",
        data=[SoilTypeResponse.model_validate(s) for s in soils],
        meta={
            "disclaimer": "Informational guide only. Site-specific geotechnical/agronomy lab testing is required before construction or commercial plantation."
        },
    )


@router.post("/test-request", response_model=APIResponse[SoilTestRequestResponse], status_code=status.HTTP_201_CREATED)
def submit_soil_test_request(
    req_in: SoilTestRequestCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """Submit geotechnical bearing or agricultural soil health analysis request."""
    req = SoilTestRequest(
        user_id=current_user.id if current_user else None,
        plot_id=req_in.plot_id,
        booking_id=req_in.booking_id,
        customer_name=req_in.customer_name,
        customer_phone=req_in.customer_phone,
        customer_email=req_in.customer_email,
        site_location=req_in.site_location,
        survey_number=req_in.survey_number,
        district=req_in.district,
        preferred_test_date=req_in.preferred_test_date,
        suspected_soil_type=req_in.suspected_soil_type,
        test_category=req_in.test_category,
        purpose=req_in.purpose,
        status="PENDING",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    logger.info(f"Soil test request {req.id} submitted ({req.test_category}) for {req.site_location}")
    return APIResponse(
        success=True,
        message="Soil test inquiry received. Our geotechnical & agro team will coordinate sampling.",
        data=SoilTestRequestResponse.model_validate(req),
    )


@router.get("/my-test-requests", response_model=APIResponse[List[SoilTestRequestResponse]])
def list_my_soil_test_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Customer / Buyer portal: Retrieve soil test & agro health reports linked to own plots or account."""
    owned_booking_rows = (
        db.query(PlotBooking.id, PlotBooking.plot_id)
        .filter(PlotBooking.buyer_user_id == current_user.id)
        .all()
    )
    owned_booking_ids = [r[0] for r in owned_booking_rows]
    owned_plot_ids = [r[1] for r in owned_booking_rows if r[1] is not None]

    conditions = [SoilTestRequest.user_id == current_user.id]
    if owned_booking_ids:
        conditions.append(SoilTestRequest.booking_id.in_(owned_booking_ids))
    if owned_plot_ids:
        conditions.append(SoilTestRequest.plot_id.in_(owned_plot_ids))

    from sqlalchemy import or_

    rows = (
        db.query(SoilTestRequest)
        .filter(or_(*conditions))
        .order_by(SoilTestRequest.created_at.desc())
        .all()
    )
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} buyer soil test reports",
        data=[SoilTestRequestResponse.model_validate(r) for r in rows],
    )


@router.get("/test-requests", response_model=APIResponse[List[SoilTestRequestResponse]])
def list_soil_test_requests(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    test_category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    """Backoffice & Sales/Engineers: List geotechnical and agro soil health test requests."""
    query = db.query(SoilTestRequest)
    if not get_user_roles(current_user).intersection(BACKOFFICE_ROLES):
        query = query.filter(SoilTestRequest.assigned_engineer_id == current_user.id)
    if test_category:
        query = query.filter(SoilTestRequest.test_category == test_category)
    total = query.count()
    rows = query.order_by(SoilTestRequest.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} soil test requests",
        data=[SoilTestRequestResponse.model_validate(r) for r in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.patch("/test-requests/{request_id}", response_model=APIResponse[SoilTestRequestResponse])
def update_soil_test_report(
    request_id: UUID,
    body: SoilTestUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    """Update geotechnical bearing capacity and/or agricultural soil health metrics (pH, NPK, EC, crops)."""
    req = db.query(SoilTestRequest).filter(SoilTestRequest.id == request_id).with_for_update().first()
    if not req:
        raise NotFoundException("Soil test request not found")
    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES):
        if req.assigned_engineer_id not in {None, current_user.id}:
            raise NotFoundException("Soil test request not found")
        req.assigned_engineer_id = current_user.id

    old_status = req.status
    req.status = body.status_update
    if body.bearing_capacity is not None:
        req.bearing_capacity_measured = body.bearing_capacity
    if body.ph_level is not None:
        req.ph_level = body.ph_level
    if body.organic_carbon_percent is not None:
        req.organic_carbon_percent = body.organic_carbon_percent
    if body.nitrogen_kg_ha is not None:
        req.nitrogen_kg_ha = body.nitrogen_kg_ha
    if body.phosphorus_kg_ha is not None:
        req.phosphorus_kg_ha = body.phosphorus_kg_ha
    if body.potassium_kg_ha is not None:
        req.potassium_kg_ha = body.potassium_kg_ha
    if body.electrical_conductivity is not None:
        req.electrical_conductivity = body.electrical_conductivity
    if body.soil_health_grade is not None:
        req.soil_health_grade = body.soil_health_grade
    if body.recommended_crops is not None:
        req.recommended_crops = body.recommended_crops
    if body.report_pdf_url is not None:
        req.report_pdf_url = body.report_pdf_url
    if body.recommendations is not None:
        req.engineer_recommendations = body.recommendations

    log_audit_event(
        db,
        user_id=current_user.id,
        action="SOIL_REPORT_UPDATE",
        entity_name="soil_test_requests",
        entity_id=req.id,
        old_values={"status": old_status},
        new_values={
            "status": req.status,
            "bearing_capacity_measured": req.bearing_capacity_measured,
            "soil_health_grade": req.soil_health_grade,
            "ph_level": req.ph_level,
        },
    )
    db.commit()
    db.refresh(req)
    return APIResponse(
        success=True,
        message="Soil health & geotechnical report updated",
        data=SoilTestRequestResponse.model_validate(req),
    )


# ==============================================================================
# POST-SALE MANAGED FARMLAND / ESTATE ADD-ON TRACKING
# ==============================================================================
@router.post("/estate-addons", response_model=APIResponse[EstateAddonResponse], status_code=status.HTTP_201_CREATED)
def create_estate_addon(
    req: EstateAddonCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Create an optional post-sale managed farmland estate add-on linked to a plot & soil report."""
    roles = get_user_roles(current_user)
    is_backoffice = bool(roles.intersection(BACKOFFICE_ROLES))
    is_staff = bool(roles.intersection(STAFF_ROLES))
    if not roles.intersection(set(BACKOFFICE_ROLES + STAFF_ROLES + [CUSTOMER, MEMBER])):
        raise ForbiddenException("This role cannot create a buyer estate add-on")

    buyer_user_id = current_user.id
    plot_id = req.plot_id

    if req.booking_id:
        booking = db.query(PlotBooking).filter(PlotBooking.id == req.booking_id).first()
        if not booking:
            raise NotFoundException("Plot booking not found")
        if not is_backoffice and booking.buyer_user_id != current_user.id:
            assigned = bool(is_staff and db.query(BuyerProfile.id).filter(
                BuyerProfile.id == booking.buyer_id,
                BuyerProfile.assigned_staff_id == current_user.id,
            ).first())
            if not assigned:
                raise ForbiddenException("Cannot create estate add-ons for another buyer's booking")
        buyer_user_id = booking.buyer_user_id
        plot_id = plot_id or booking.plot_id
    else:
        raise AppException("Estate add-ons must be linked to an existing buyer booking", status_code=400)

    if req.latest_soil_report_id:
        report = db.query(SoilTestRequest).filter(SoilTestRequest.id == req.latest_soil_report_id).first()
        if not report:
            raise NotFoundException("Referenced soil health report not found")

    addon = EstateAddonProject(
        addon_code=generate_code("SRC-EST", 6),
        booking_id=req.booking_id,
        plot_id=plot_id,
        buyer_user_id=buyer_user_id,
        latest_soil_report_id=req.latest_soil_report_id,
        assigned_supervisor_id=current_user.id if (is_backoffice or is_staff) else None,
        addon_type=req.addon_type,
        package_title=req.package_title,
        scope_details=req.scope_details or {},
        estimated_cost=req.estimated_cost,
        milestone_status="PLANNED",
        completion_percent=0,
        target_completion_date=req.target_completion_date,
        maintenance_notes=req.maintenance_notes,
    )
    db.add(addon)
    db.flush()

    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="estate_addon_projects",
        entity_id=addon.id,
        new_values={
            "addon_code": addon.addon_code,
            "addon_type": addon.addon_type,
            "booking_id": str(addon.booking_id) if addon.booking_id else None,
            "estimated_cost": addon.estimated_cost,
        },
    )
    db.commit()
    db.refresh(addon)
    return APIResponse(
        success=True,
        message=f"Estate add-on {addon.addon_code} ({addon.addon_type}) created",
        data=EstateAddonResponse.model_validate(addon),
    )


@router.get("/estate-addons", response_model=APIResponse[List[EstateAddonResponse]])
def list_estate_addons(
    addon_type: Optional[str] = None,
    booking_id: Optional[UUID] = None,
    milestone_status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """List post-sale estate add-ons (buyers view own; backoffice view all)."""
    roles = get_user_roles(current_user)
    query = db.query(EstateAddonProject)
    if roles.intersection(STAFF_ROLES):
        query = query.filter(EstateAddonProject.assigned_supervisor_id == current_user.id)
    elif not roles.intersection(BACKOFFICE_ROLES):
        query = query.filter(EstateAddonProject.buyer_user_id == current_user.id)
    if addon_type:
        query = query.filter(EstateAddonProject.addon_type == addon_type)
    if booking_id:
        query = query.filter(EstateAddonProject.booking_id == booking_id)
    if milestone_status:
        query = query.filter(EstateAddonProject.milestone_status == milestone_status)

    rows = query.order_by(EstateAddonProject.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} estate add-on projects",
        data=[EstateAddonResponse.model_validate(r) for r in rows],
    )


@router.patch("/estate-addons/{addon_id}", response_model=APIResponse[EstateAddonResponse])
def update_estate_addon(
    addon_id: UUID,
    body: EstateAddonUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    """Update estate development milestone progress, completion percent, or linked soil report."""
    addon = db.query(EstateAddonProject).filter(EstateAddonProject.id == addon_id).with_for_update().first()
    if not addon:
        raise NotFoundException("Estate add-on project not found")
    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES):
        assigned_staff = bool(
            roles.intersection(STAFF_ROLES)
            and addon.assigned_supervisor_id == current_user.id
        )
        if not assigned_staff:
            raise NotFoundException("Estate add-on project not found")

    if body.latest_soil_report_id:
        report = db.query(SoilTestRequest).filter(SoilTestRequest.id == body.latest_soil_report_id).first()
        if not report:
            raise NotFoundException("Referenced soil health report not found")

    update_data = body.model_dump(exclude_unset=True)
    old_values = {k: getattr(addon, k) for k in update_data}
    for k, v in update_data.items():
        setattr(addon, k, v)
    addon.assigned_supervisor_id = current_user.id

    if body.milestone_status == "COMPLETED" and "completion_percent" not in update_data:
        addon.completion_percent = 100

    log_audit_event(
        db,
        user_id=current_user.id,
        action="UPDATE",
        entity_name="estate_addon_projects",
        entity_id=addon.id,
        old_values=old_values,
        new_values=update_data,
    )
    db.commit()
    db.refresh(addon)
    return APIResponse(
        success=True,
        message=f"Estate add-on {addon.addon_code} updated ({addon.milestone_status}, {addon.completion_percent}%)",
        data=EstateAddonResponse.model_validate(addon),
    )
