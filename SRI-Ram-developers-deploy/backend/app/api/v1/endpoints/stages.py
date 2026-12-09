from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.core.roles import BACKOFFICE_ROLES, FINANCE_ROLES
from backend.app.models.auth import User
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.stage import BookingMilestone
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import BookingMilestoneResponse, BookingMilestoneUpdate
from backend.app.services.audit_service import log_audit_event

router = APIRouter()

RERA_MILESTONE_TEMPLATE = [
    {
        "stage_order": 1,
        "stage_code": "TOKEN_ADVANCE",
        "milestone_name": "Token Advance",
        "default_tranche_percent": "10.00",
        "cumulative_percent": "10.00",
        "description": "Initial booking confirmation token advance held against plot allocation.",
    },
    {
        "stage_order": 2,
        "stage_code": "SALE_AGREEMENT_30",
        "milestone_name": "Sale Agreement - 30%",
        "default_tranche_percent": "20.00",
        "cumulative_percent": "30.00",
        "description": "Cumulative 30% tranche completed upon registered Agreement of Sale execution.",
    },
    {
        "stage_order": 3,
        "stage_code": "DEVELOPMENT_REGISTRATION_70",
        "milestone_name": "Development/Registration - 70%",
        "default_tranche_percent": "70.00",
        "cumulative_percent": "100.00",
        "description": "Remaining 70% tranche cleared against site infrastructure readiness and Sub-Registrar Sale Deed registration.",
    },
    {
        "stage_order": 4,
        "stage_code": "COMPLETED",
        "milestone_name": "Completed",
        "default_tranche_percent": "0.00",
        "cumulative_percent": "100.00",
        "description": "Full payment reconciled, Sale Deed registered, computerized Patta/EC handed over.",
    },
]


@router.get("/milestones/template")
def get_milestone_template():
    """Public reference for RERA-compliant stage-wise real estate payment milestones."""
    return APIResponse(
        success=True,
        message="Standard stage-wise plot payment milestone schedule",
        data=RERA_MILESTONE_TEMPLATE,
    )


@router.get("/bookings/{booking_id}/milestones")
def get_booking_milestones(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve stage-wise milestone payment schedule and pending balances for a plot booking."""
    booking = db.query(PlotBooking).filter(PlotBooking.id == booking_id).first()
    if not booking:
        raise NotFoundException("Plot booking not found")

    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES):
        is_owner = booking.buyer_user_id == current_user.id
        partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
        is_agent = bool(partner and booking.channel_partner_id == partner.id)
        if not (is_owner or is_agent):
            raise ForbiddenException("Access denied to milestones for this booking")

    milestones = (
        db.query(BookingMilestone)
        .filter(BookingMilestone.booking_id == booking.id)
        .order_by(BookingMilestone.stage_order.asc())
        .all()
    )
    return APIResponse(
        success=True,
        message=f"Retrieved {len(milestones)} milestones for booking {booking.booking_number}",
        data={
            "booking_id": str(booking.id),
            "booking_number": booking.booking_number,
            "booking_status": booking.booking_status,
            "agreed_total_price": str(booking.agreed_total_price),
            "total_paid_amount": str(booking.total_paid_amount),
            "pending_balance": str(booking.pending_balance),
            "milestones": [BookingMilestoneResponse.model_validate(m) for m in milestones],
        },
    )


@router.get("/my-milestones")
def get_my_milestones(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Buyer portal: View payment milestones across all own plot bookings."""
    bookings = (
        db.query(PlotBooking)
        .filter(PlotBooking.buyer_user_id == current_user.id)
        .order_by(PlotBooking.created_at.desc())
        .all()
    )
    items = [
        {
            "booking_id": str(b.id),
            "booking_number": b.booking_number,
            "booking_status": b.booking_status,
            "agreed_total_price": str(b.agreed_total_price),
            "total_paid_amount": str(b.total_paid_amount),
            "pending_balance": str(b.pending_balance),
            "milestones": [BookingMilestoneResponse.model_validate(m) for m in b.milestones],
        }
        for b in bookings
    ]
    return APIResponse(
        success=True,
        message=f"Retrieved milestone schedules for {len(items)} plot bookings",
        data=items,
    )


@router.patch("/milestones/{milestone_id}", response_model=APIResponse[BookingMilestoneResponse])
def update_milestone(
    milestone_id: UUID,
    body: BookingMilestoneUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Accounts/Admin: Update milestone due date, notes, or mark final Completed checkpoint."""
    milestone = db.query(BookingMilestone).filter(BookingMilestone.id == milestone_id).with_for_update().first()
    if not milestone:
        raise NotFoundException("Booking milestone not found")

    old_values = {
        "due_date": milestone.due_date,
        "status": milestone.status,
        "notes": milestone.notes,
    }
    if body.due_date is not None:
        milestone.due_date = body.due_date
    if body.notes is not None:
        milestone.notes = body.notes
    if body.status is not None:
        if body.status == "COMPLETED" and milestone.pending_amount > 0:
            raise AppException(
                "Cannot mark milestone COMPLETED while pending_amount > 0",
                status_code=400,
                error_code="MILESTONE_BALANCE_PENDING",
            )
        milestone.status = body.status
        if body.status in ("PAID", "COMPLETED") and milestone.completed_at is None:
            milestone.completed_at = datetime.now(timezone.utc)

    log_audit_event(
        db,
        user_id=current_user.id,
        action="UPDATE",
        entity_name="booking_milestones",
        entity_id=milestone.id,
        old_values=old_values,
        new_values={
            "due_date": milestone.due_date,
            "status": milestone.status,
            "notes": milestone.notes,
        },
    )
    db.commit()
    db.refresh(milestone)
    return APIResponse(
        success=True,
        message="Booking milestone updated",
        data=BookingMilestoneResponse.model_validate(milestone),
    )
