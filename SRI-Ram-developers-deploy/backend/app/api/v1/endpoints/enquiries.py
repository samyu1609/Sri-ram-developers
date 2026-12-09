from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_optional_current_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import NotFoundException, AppException
from backend.app.core.logging import logger
from backend.app.core.roles import ADMIN_ROLES, ENQUIRY_ROLES, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.enquiry import Enquiry
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enquiry import EnquiryCreate, EnquiryResponse, EnquiryUpdate, EnquiryStatus

router = APIRouter()


@router.post("", response_model=APIResponse[EnquiryResponse], status_code=status.HTTP_201_CREATED)
def submit_enquiry(
    enquiry_in: EnquiryCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """Public or Staff CRM: submit a property enquiry (auto-assigns non-admin staff caller)."""
    assigned_staff_id = None
    if current_user is not None:
        roles = get_user_roles(current_user)
        if roles.intersection(ENQUIRY_ROLES) and not roles.intersection(ADMIN_ROLES):
            assigned_staff_id = current_user.id

    enquiry = Enquiry(**enquiry_in.model_dump(), status="NEW", assigned_staff_id=assigned_staff_id)
    db.add(enquiry)
    db.commit()
    db.refresh(enquiry)
    return APIResponse(
        success=True,
        message="Your enquiry has been received. Our team will contact you shortly.",
        data=EnquiryResponse.model_validate(enquiry),
    )


@router.get("", response_model=APIResponse[List[EnquiryResponse]])
def list_enquiries(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    status_filter: Optional[EnquiryStatus] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    """Staff/admin only. Plain staff see only enquiries assigned to them."""
    query = db.query(Enquiry)
    roles = get_user_roles(current_user)
    if not roles.intersection(ADMIN_ROLES):
        query = query.filter(Enquiry.assigned_staff_id == current_user.id)
    if status_filter:
        query = query.filter(Enquiry.status == status_filter)
    total = query.count()
    rows = query.order_by(Enquiry.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} enquiries",
        data=[EnquiryResponse.model_validate(e) for e in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.patch("/{enquiry_id}", response_model=APIResponse[EnquiryResponse])
def update_enquiry(
    enquiry_id: UUID,
    body: EnquiryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ENQUIRY_ROLES)),
):
    """Update status / notes. Only back-office roles may (re)assign."""
    enquiry = db.query(Enquiry).filter(Enquiry.id == enquiry_id).with_for_update().first()
    if not enquiry:
        raise NotFoundException("Enquiry not found")
    roles = get_user_roles(current_user)
    is_admin = bool(roles.intersection(ADMIN_ROLES))
    if not is_admin and enquiry.assigned_staff_id != current_user.id:
        raise NotFoundException("Enquiry not found")
    if body.assigned_staff_id is not None:
        if not is_admin:
            raise AppException("Only admins can assign enquiries", status_code=403, error_code="FORBIDDEN")
        assignee = db.query(User).filter(User.id == body.assigned_staff_id, User.is_active.is_(True)).first()
        if not assignee or not get_user_roles(assignee).intersection(STAFF_ROLES):
            raise NotFoundException("Assigned staff user not found")
        enquiry.assigned_staff_id = body.assigned_staff_id
    if body.status is not None:
        enquiry.status = body.status
    if body.notes is not None:
        enquiry.notes = body.notes
    db.commit()
    db.refresh(enquiry)
    logger.info(f"Enquiry {enquiry.id} updated by user {current_user.id}")
    return APIResponse(success=True, message="Enquiry updated", data=EnquiryResponse.model_validate(enquiry))
