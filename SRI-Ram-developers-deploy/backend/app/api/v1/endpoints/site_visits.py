from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from backend.app.api.deps import require_roles, get_optional_current_user, get_user_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import NotFoundException
from backend.app.core.logging import logger
from backend.app.core.roles import ADMIN_ROLES, ENQUIRY_ROLES, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.site_visit import SiteVisit
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import SiteVisitCreate, SiteVisitResponse

router = APIRouter()


@router.post("", response_model=APIResponse[SiteVisitResponse], status_code=status.HTTP_201_CREATED)
@router.post("/book", response_model=APIResponse[SiteVisitResponse], status_code=status.HTTP_201_CREATED)
def book_site_visit(
    visit_in: SiteVisitCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """Schedule a physical site visit to Sri Ram City layouts with optional pickup."""
    visit = SiteVisit(
        user_id=current_user.id if current_user else None,
        customer_name=visit_in.customer_name,
        customer_phone=visit_in.customer_phone,
        customer_email=visit_in.customer_email,
        project_name=visit_in.project_name,
        plot_id=visit_in.plot_id,
        scheduled_datetime=visit_in.scheduled_datetime,
        pickup_required=visit_in.pickup_required,
        pickup_location=visit_in.pickup_location,
        status="SCHEDULED",
    )
    db.add(visit)
    db.commit()
    db.refresh(visit)
    logger.info(f"Site visit booked for {visit.customer_name} at {visit.project_name}")
    return APIResponse(
        success=True,
        message="Site visit scheduled. Our executive will coordinate transport and reception.",
        data=SiteVisitResponse.model_validate(visit),
    )


@router.get("", response_model=APIResponse[List[SiteVisitResponse]])
def list_site_visits(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    """Staff & Admin CRM: View scheduled property site visits."""
    query = db.query(SiteVisit)
    if not get_user_roles(current_user).intersection(ADMIN_ROLES):
        query = query.filter(SiteVisit.assigned_staff_id == current_user.id)
    if status_filter:
        query = query.filter(SiteVisit.status == status_filter)
    total = query.count()
    rows = query.order_by(SiteVisit.scheduled_datetime.asc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} site visits",
        data=[SiteVisitResponse.model_validate(r) for r in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.patch("/{visit_id}")
def update_site_visit(
    visit_id: UUID,
    status_update: str = Query(..., pattern="^(SCHEDULED|CONFIRMED|COMPLETED|CANCELLED|NO_SHOW)$"),
    feedback: Optional[str] = None,
    assigned_staff_id: Optional[UUID] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    visit = db.query(SiteVisit).filter(SiteVisit.id == visit_id).with_for_update().first()
    if not visit:
        raise NotFoundException("Site visit record not found")
    roles = get_user_roles(current_user)
    is_admin = bool(roles.intersection(ADMIN_ROLES))
    if not is_admin and visit.assigned_staff_id != current_user.id:
        raise NotFoundException("Site visit record not found")
    if assigned_staff_id is not None:
        if not is_admin:
            from backend.app.core.exceptions import AppException
            raise AppException("Only admins can reassign site visits", status_code=403, error_code="FORBIDDEN")
        target = db.query(User).filter(User.id == assigned_staff_id, User.is_active.is_(True)).first()
        if not target or not any(role.name in STAFF_ROLES for role in target.roles):
            raise NotFoundException("Assigned STAFF user not found")
    visit.status = status_update
    if assigned_staff_id is not None:
        visit.assigned_staff_id = assigned_staff_id
    elif is_admin and not visit.assigned_staff_id:
        visit.assigned_staff_id = current_user.id
    if feedback is not None:
        visit.feedback = feedback
    db.commit()
    return APIResponse(success=True, message=f"Site visit status updated to {status_update}")
