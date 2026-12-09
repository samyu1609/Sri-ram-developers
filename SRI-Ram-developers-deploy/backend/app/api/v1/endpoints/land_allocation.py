from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, FINANCE_ROLES, RERA_AGENT, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.land import LandRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.stage import BookingMilestone
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import (
    BookingStatusUpdate,
    PlotBlockRequest,
    PlotBookingCreate,
    PlotBookingResponse,
)
from backend.app.services.audit_service import log_audit_event
from backend.app.services.booking_service import atomic_block_or_book_plot
from backend.app.services.registration_workflow_service import notify_user

router = APIRouter()


def _resolve_buyer_for_booking(
    db: Session,
    buyer_id: Optional[UUID],
    current_user: User,
) -> BuyerProfile:
    roles = get_user_roles(current_user)
    is_backoffice = bool(roles.intersection(BACKOFFICE_ROLES))
    if buyer_id:
        buyer = db.query(BuyerProfile).filter(BuyerProfile.id == buyer_id).first()
        if not buyer:
            raise NotFoundException("Buyer profile not found")
        if not is_backoffice and buyer.user_id != current_user.id:
            assigned_staff = bool(
                roles.intersection(STAFF_ROLES)
                and buyer.assigned_staff_id == current_user.id
            )
            if not assigned_staff:
                raise ForbiddenException("Cannot book a plot using another buyer's profile")
        return buyer

    buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
    if not buyer:
        raise AppException(
            "Complete your Buyer Profile & KYC onboarding before blocking or booking a plot",
            status_code=400,
            error_code="BUYER_PROFILE_REQUIRED",
        )
    return buyer


@router.post("/block", response_model=APIResponse[PlotBookingResponse], status_code=status.HTTP_201_CREATED)
def block_plot(
    req: PlotBlockRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Place a concurrency-locked temporary block hold on an AVAILABLE plot."""
    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES) and roles.intersection({RERA_AGENT, "LEADER"}):
        raise ForbiddenException("RERA Channel Partners must route buyer plot blocks through sales/buyer accounts")

    buyer = _resolve_buyer_for_booking(db, req.buyer_id, current_user)
    if req.channel_partner_id and not roles.intersection(BACKOFFICE_ROLES):
        if buyer.assigned_agent_id != req.channel_partner_id:
            raise ForbiddenException("Cannot attribute a booking to an unassigned channel partner")
    sales_exec_id = current_user.id if roles.intersection(BACKOFFICE_ROLES) else None
    booking = atomic_block_or_book_plot(
        db,
        plot_id=req.plot_id,
        buyer=buyer,
        actor_user_id=current_user.id,
        target_status="BLOCKED",
        channel_partner_id=req.channel_partner_id,
        sales_exec_id=sales_exec_id,
        hold_hours=req.hold_hours,
        notes=req.notes,
    )
    return APIResponse(
        success=True,
        message=f"Plot blocked under booking {booking.booking_number}",
        data=PlotBookingResponse.model_validate(booking),
    )


@router.post("/book", response_model=APIResponse[PlotBookingResponse], status_code=status.HTTP_201_CREATED)
def book_plot(
    req: PlotBookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Create a direct Plot Booking (or promote caller's BLOCKED plot to BOOKED) with transaction locking."""
    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES) and roles.intersection({RERA_AGENT, "LEADER"}):
        raise ForbiddenException("RERA Channel Partners cannot self-confirm plot bookings")

    buyer = _resolve_buyer_for_booking(db, req.buyer_id, current_user)
    if req.channel_partner_id and not roles.intersection(BACKOFFICE_ROLES):
        if buyer.assigned_agent_id != req.channel_partner_id:
            raise ForbiddenException("Cannot attribute a booking to an unassigned channel partner")
    sales_exec_id = current_user.id if roles.intersection(BACKOFFICE_ROLES) else None
    booking = atomic_block_or_book_plot(
        db,
        plot_id=req.plot_id,
        buyer=buyer,
        actor_user_id=current_user.id,
        target_status="BOOKED",
        channel_partner_id=req.channel_partner_id,
        sales_exec_id=sales_exec_id,
        token_percent=req.token_due_percent,
        notes=req.notes,
    )
    return APIResponse(
        success=True,
        message=f"Plot booked successfully ({booking.booking_number})",
        data=PlotBookingResponse.model_validate(booking),
    )


@router.get("/my-bookings", response_model=APIResponse[List[PlotBookingResponse]])
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve authenticated buyer's plot bookings, milestones, paid/pending totals and registration records."""
    bookings = (
        db.query(PlotBooking)
        .filter(PlotBooking.buyer_user_id == current_user.id)
        .order_by(PlotBooking.created_at.desc())
        .all()
    )
    return APIResponse(
        success=True,
        message=f"Retrieved {len(bookings)} plot booking records",
        data=[PlotBookingResponse.model_validate(b) for b in bookings],
        meta={
            "legal_distinction_notice": "Ownership transfers only upon registered Sale Deed execution and Sub-Registrar Patta mutation."
        },
    )


@router.get("/all", response_model=APIResponse[List[PlotBookingResponse]])
def list_all_bookings(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    booking_status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([*BACKOFFICE_ROLES, RERA_AGENT, *STAFF_ROLES])),
):
    """Backoffice sees all bookings; RERA_AGENT sees strictly direct bookings attributed to them."""
    roles = get_user_roles(current_user)
    query = db.query(PlotBooking)
    if roles.intersection(STAFF_ROLES):
        query = query.join(BuyerProfile, PlotBooking.buyer_id == BuyerProfile.id).filter(
            BuyerProfile.assigned_staff_id == current_user.id
        )
    elif not roles.intersection(BACKOFFICE_ROLES):
        partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
        if not partner:
            return APIResponse(success=True, message="Retrieved 0 bookings", data=[], meta={"total": 0})
        query = query.filter(PlotBooking.channel_partner_id == partner.id)

    if booking_status:
        query = query.filter(PlotBooking.booking_status == booking_status)

    total = query.count()
    rows = query.order_by(PlotBooking.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} bookings",
        data=[PlotBookingResponse.model_validate(r) for r in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.get("/{booking_id}", response_model=APIResponse[PlotBookingResponse])
def get_booking_detail(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    booking = db.query(PlotBooking).filter(PlotBooking.id == booking_id).first()
    if not booking:
        raise NotFoundException("Plot booking not found")

    roles = get_user_roles(current_user)
    if not roles.intersection(BACKOFFICE_ROLES):
        is_owner = booking.buyer_user_id == current_user.id
        partner = db.query(ChannelPartner).filter(ChannelPartner.user_id == current_user.id).first()
        is_assigned_agent = bool(partner and booking.channel_partner_id == partner.id)
        assigned_buyer = bool(roles.intersection(STAFF_ROLES)) and bool(db.query(BuyerProfile.id).filter(
            BuyerProfile.id == booking.buyer_id,
            BuyerProfile.assigned_staff_id == current_user.id,
        ).first())
        if not (is_owner or is_assigned_agent or assigned_buyer):
            raise ForbiddenException("Access denied to this booking")

    return APIResponse(
        success=True,
        message="Booking details retrieved",
        data=PlotBookingResponse.model_validate(booking),
    )


@router.patch("/{booking_id}/status", response_model=APIResponse[PlotBookingResponse])
def update_booking_status(
    booking_id: UUID,
    body: BookingStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Advance statutory conveyance status (ADMIN, SUPER_ADMIN, ACCOUNTS) with deed validation & audit log."""
    booking = db.query(PlotBooking).filter(PlotBooking.id == booking_id).with_for_update().first()
    if not booking:
        raise NotFoundException("Plot booking not found")

    plot = db.query(LandRecord).filter(LandRecord.id == booking.plot_id).with_for_update().first()
    if not plot:
        raise NotFoundException("Linked plot not found")

    if booking.booking_status == "CANCELLED" and body.booking_status != "CANCELLED":
        raise AppException("Cancelled bookings cannot be reactivated; create a new plot booking", status_code=400)

    old_status = booking.booking_status
    old_plot_status = plot.status

    if body.sale_agreement_number is not None:
        booking.sale_agreement_number = body.sale_agreement_number
    if body.sale_agreement_date is not None:
        booking.sale_agreement_date = body.sale_agreement_date
    if body.patta_number is not None:
        booking.patta_number = body.patta_number
    if body.chitta_extract_ref is not None:
        booking.chitta_extract_ref = body.chitta_extract_ref
    if body.fmb_sketch_ref is not None:
        booking.fmb_sketch_ref = body.fmb_sketch_ref
    if body.ec_document_ref is not None:
        booking.ec_document_ref = body.ec_document_ref
    if body.sale_deed_number is not None:
        booking.sale_deed_number = body.sale_deed_number
    if body.sub_registrar_office is not None:
        booking.sub_registrar_office = body.sub_registrar_office
    if body.registration_date is not None:
        booking.registration_date = body.registration_date
    if body.legal_clearance_notes is not None:
        booking.legal_clearance_notes = body.legal_clearance_notes

    if body.booking_status == "AGREEMENT_SIGNED":
        if not booking.sale_agreement_number:
            raise AppException(
                "sale_agreement_number is required when marking AGREEMENT_SIGNED",
                status_code=400,
                error_code="AGREEMENT_NUMBER_REQUIRED",
            )
        plot.status = "BOOKED"

    elif body.booking_status == "REGISTERED":
        if not (booking.sale_deed_number and booking.patta_number):
            raise AppException(
                "Both sale_deed_number and patta_number are required to register ownership",
                status_code=400,
                error_code="REGISTRATION_DOCS_REQUIRED",
            )
        if booking.pending_balance > 0:
            raise AppException(
                f"Cannot register plot while pending balance ({booking.pending_balance} INR) remains unpaid",
                status_code=400,
                error_code="BALANCE_PENDING",
            )
        plot.status = "REGISTERED"
        # Auto-complete final handover milestone if balance is 0
        final_milestone = (
            db.query(BookingMilestone)
            .filter(BookingMilestone.booking_id == booking.id, BookingMilestone.stage_order == 4)
            .first()
        )
        if final_milestone:
            final_milestone.status = "COMPLETED"
            final_milestone.completed_at = datetime.now(timezone.utc)

    elif body.booking_status == "BOOKED":
        booking.blocked_until = None
        plot.status = "BOOKED"

    elif body.booking_status == "CANCELLED":
        if old_status == "REGISTERED":
            raise AppException("Registered sale deed bookings cannot be cancelled via status API", status_code=400)
        booking.cancelled_at = datetime.now(timezone.utc)
        booking.cancellation_reason = body.cancellation_reason
        plot.status = "AVAILABLE"

    booking.booking_status = body.booking_status
    booking.legal_officer_id = current_user.id

    log_audit_event(
        db,
        user_id=current_user.id,
        action="STATUS_CHANGE",
        entity_name="plot_bookings",
        entity_id=booking.id,
        old_values={"booking_status": old_status},
        new_values={
            "booking_status": booking.booking_status,
            "patta_number": booking.patta_number,
            "sale_deed_number": booking.sale_deed_number,
        },
    )
    if plot.status != old_plot_status:
        log_audit_event(
            db,
            user_id=current_user.id,
            action="STATUS_CHANGE",
            entity_name="land_records",
            entity_id=plot.id,
            old_values={"status": old_plot_status},
            new_values={"status": plot.status, "booking_id": str(booking.id)},
        )
    if booking.booking_status != old_status:
        notify_user(db, booking.buyer_user_id, "Booking update",
                    f"Your booking {booking.booking_number} is now {booking.booking_status.replace('_', ' ').title()}.",
                    "BOOKING", dedupe_key=f"booking:{booking.id}:{booking.booking_status}")

    db.commit()
    db.refresh(booking)
    return APIResponse(
        success=True,
        message=f"Booking transitioned to {booking.booking_status}",
        data=PlotBookingResponse.model_validate(booking),
    )
