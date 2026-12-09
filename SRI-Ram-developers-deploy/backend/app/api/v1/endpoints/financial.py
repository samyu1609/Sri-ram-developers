from decimal import Decimal
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, require_permissions, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, FINANCE_ROLES, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.financial import FinancialTransaction, Payment
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.stage import BookingMilestone
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import (
    BookingMilestoneResponse,
    PaymentCreate,
    PaymentResponse,
    TransactionResponse,
)
from backend.app.schemas.refunds import RefundDecision, RefundRequestCreate
from backend.app.services import receipt_service, refund_service
from backend.app.services.audit_service import log_audit_event
from backend.app.services.booking_service import generate_code, verify_or_reject_payment
from backend.app.services.registration_workflow_service import notify_admins, notify_user

router = APIRouter()


@router.post("/payments", response_model=APIResponse[PaymentResponse], status_code=status.HTTP_201_CREATED)
def submit_payment_record(
    pay_in: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Buyer or Backoffice submits a stage-wise plot payment receipt for Accounts verification."""
    booking = db.query(PlotBooking).filter(PlotBooking.id == pay_in.booking_id).first()
    if not booking:
        raise NotFoundException("Plot booking not found")

    roles = get_user_roles(current_user)
    is_backoffice = bool(roles.intersection(BACKOFFICE_ROLES))
    assigned_staff = bool(
        roles.intersection(STAFF_ROLES)
        and db.query(BuyerProfile.id).filter(
            BuyerProfile.id == booking.buyer_id,
            BuyerProfile.assigned_staff_id == current_user.id,
        ).first()
    )
    if not is_backoffice and booking.buyer_user_id != current_user.id and not assigned_staff:
        raise ForbiddenException("You can only submit payments for your own plot bookings")

    if booking.booking_status == "CANCELLED":
        raise AppException("Cannot submit payment for a cancelled booking", status_code=400)

    if pay_in.amount > booking.pending_balance:
        raise AppException(
            f"Submitted amount ({pay_in.amount}) exceeds pending booking balance ({booking.pending_balance})",
            status_code=400,
            error_code="OVERPAYMENT_NOT_ALLOWED",
        )

    existing = db.query(Payment).filter(Payment.transaction_reference == pay_in.transaction_reference.strip()).first()
    if existing:
        raise ConflictException("A payment record with this bank/UPI reference already exists")

    milestone_id = pay_in.milestone_id
    if milestone_id:
        ms = (
            db.query(BookingMilestone)
            .filter(BookingMilestone.id == milestone_id, BookingMilestone.booking_id == booking.id)
            .first()
        )
        if not ms:
            raise NotFoundException("Referenced milestone does not belong to this booking")
    else:
        ms = (
            db.query(BookingMilestone)
            .filter(
                BookingMilestone.booking_id == booking.id,
                BookingMilestone.stage_code == pay_in.payment_stage,
            )
            .first()
        )
        milestone_id = ms.id if ms else None

    # Phase 21 part 2: NO receipt number at submission. A receipt is issued only after Accounts verifies the
    # payment (booking_service.verify_or_reject_payment). Until then the customer's handle is the bank/UPI reference.
    payment = Payment(
        user_id=booking.buyer_user_id,
        booking_id=booking.id,
        milestone_id=milestone_id,
        receipt_number=None,
        transaction_reference=pay_in.transaction_reference.strip(),
        payment_stage=pay_in.payment_stage,
        amount=pay_in.amount,
        currency="INR",
        payment_method=pay_in.payment_method,
        bank_name=pay_in.bank_name,
        branch_name=pay_in.branch_name,
        status="PENDING",
        notes=pay_in.notes,
    )
    db.add(payment)
    db.flush()

    log_audit_event(
        db,
        user_id=current_user.id,
        action="PAYMENT_SUBMIT",
        entity_name="payments",
        entity_id=payment.id,
        new_values={
            "transaction_reference": payment.transaction_reference,
            "booking_id": str(booking.id),
            "payment_stage": payment.payment_stage,
            "amount": payment.amount,
            "status": "PENDING",
        },
    )
    notify_admins(
        db, "Payment awaiting verification",
        f"A payment of INR {payment.amount} (ref {payment.transaction_reference}) for booking "
        f"{booking.booking_number} is pending verification.",
        dedupe_key=f"payment:{payment.id}:SUBMITTED",
    )
    # The buyer gets a "pending" notice too (payment pending -> verified / rejected is notified in booking_service).
    notify_user(
        db, payment.user_id, "Payment received - pending verification",
        f"Your payment of INR {payment.amount} (ref {payment.transaction_reference}) is waiting for Accounts "
        "verification. A receipt is issued only after it is verified.", "PAYMENT",
        dedupe_key=f"payment:{payment.id}:PENDING",
    )
    db.commit()
    db.refresh(payment)
    return APIResponse(
        success=True,
        message=(f"Payment submitted (reference {payment.transaction_reference}). It stays Pending until Accounts "
                 "verifies it; a receipt is issued only after verification."),
        data=PaymentResponse.model_validate(payment),
    )


@router.get("/payments", response_model=APIResponse[List[PaymentResponse]])
def list_payments(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    booking_id: Optional[UUID] = None,
    payment_stage: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve plot payment receipts (buyers view own; backoffice view all)."""
    roles = get_user_roles(current_user)
    query = db.query(Payment)
    if roles.intersection(STAFF_ROLES):
        query = query.join(PlotBooking, Payment.booking_id == PlotBooking.id).join(
            BuyerProfile, PlotBooking.buyer_id == BuyerProfile.id
        ).filter(BuyerProfile.assigned_staff_id == current_user.id)
    elif not roles.intersection(BACKOFFICE_ROLES):
        query = query.filter(Payment.user_id == current_user.id)
    if booking_id:
        query = query.filter(Payment.booking_id == booking_id)
    if payment_stage:
        query = query.filter(Payment.payment_stage == payment_stage)
    if status_filter:
        query = query.filter(Payment.status == status_filter)

    total = query.count()
    rows = query.order_by(Payment.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} payment records",
        data=[PaymentResponse.model_validate(r) for r in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.patch("/payments/{payment_id}/verify", response_model=APIResponse[PaymentResponse])
def verify_payment(
    payment_id: UUID,
    status_update: str = Query(..., pattern="^(VERIFIED|REJECTED|REFUNDED)$"),
    notes: Optional[str] = None,
    evidence_override_reason: Optional[str] = Query(None, max_length=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
):
    """Accounts/Admin: Reconcile stage-wise plot payment, update pending balance & audit trail.

    Refunds are NOT available here: they need a reason and a second person's approval
    (POST /payments/{id}/refund-requests then POST /refund-requests/{id}/decision)."""
    if status_update == "REFUNDED":
        raise AppException(
            "Refunds require an approved refund request. Use POST /financial/payments/{id}/refund-requests.",
            status_code=400, error_code="REFUND_REQUIRES_APPROVAL",
        )
    payment = verify_or_reject_payment(
        db,
        payment_id=payment_id,
        new_status=status_update,
        actor_user_id=current_user.id,
        notes=notes,
        evidence_override_reason=evidence_override_reason,
    )
    return APIResponse(
        success=True,
        message=(f"Payment {payment.transaction_reference} marked {status_update}"
                 + (f"; receipt {payment.receipt_number} issued" if status_update == "VERIFIED" else "; no receipt issued")),
        data=PaymentResponse.model_validate(payment),
    )


@router.get("/transactions", response_model=APIResponse[List[TransactionResponse]])
def list_transactions(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    booking_id: Optional[UUID] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Retrieve immutable booking escrow & milestone payment ledger entries."""
    roles = get_user_roles(current_user)
    query = db.query(FinancialTransaction)
    if roles.intersection(STAFF_ROLES):
        query = query.join(PlotBooking, FinancialTransaction.booking_id == PlotBooking.id).join(
            BuyerProfile, PlotBooking.buyer_id == BuyerProfile.id
        ).filter(BuyerProfile.assigned_staff_id == current_user.id)
    elif not roles.intersection(BACKOFFICE_ROLES):
        query = query.filter(FinancialTransaction.user_id == current_user.id)
    if booking_id:
        query = query.filter(FinancialTransaction.booking_id == booking_id)

    total = query.count()
    rows = query.order_by(FinancialTransaction.created_at.desc()).offset(skip).limit(limit).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} ledger transactions",
        data=[TransactionResponse.model_validate(r) for r in rows],
        meta={"total": total, "skip": skip, "limit": limit},
    )


@router.get("/bookings/{booking_id}/summary")
def get_booking_financial_summary(
    booking_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Return authoritative booking balance summary, paid/pending totals, milestones and receipts."""
    booking = db.query(PlotBooking).filter(PlotBooking.id == booking_id).first()
    if not booking:
        raise NotFoundException("Plot booking not found")

    roles = get_user_roles(current_user)
    staff_assigned = bool(roles.intersection(STAFF_ROLES)) and bool(
        db.query(BuyerProfile.id).filter(
            BuyerProfile.id == booking.buyer_id,
            BuyerProfile.assigned_staff_id == current_user.id,
        ).first()
    )
    if not roles.intersection(BACKOFFICE_ROLES) and booking.buyer_user_id != current_user.id and not staff_assigned:
        raise ForbiddenException("Access denied to financial summary for this booking")

    milestones = (
        db.query(BookingMilestone)
        .filter(BookingMilestone.booking_id == booking.id)
        .order_by(BookingMilestone.stage_order.asc())
        .all()
    )
    receipts = (
        db.query(Payment)
        .filter(Payment.booking_id == booking.id)
        .order_by(Payment.created_at.asc())
        .all()
    )

    return APIResponse(
        success=True,
        message=f"Financial summary for booking {booking.booking_number}",
        data={
            "booking_id": str(booking.id),
            "booking_number": booking.booking_number,
            "booking_status": booking.booking_status,
            "agreed_total_price": str(booking.agreed_total_price),
            "total_paid_amount": str(booking.total_paid_amount),
            "pending_balance": str(booking.pending_balance),
            "milestones": [BookingMilestoneResponse.model_validate(m) for m in milestones],
            "receipts": [PaymentResponse.model_validate(p) for p in receipts],
        },
    )


# ------------------------------------------------------------------ Phase 21 part 2: receipt PDF (verified payments only)
@router.get("/payments/{payment_id}/receipt")
def download_receipt_pdf(
    payment_id: UUID,
    request: Request,
    disposition: str = Query("attachment", pattern="^(attachment|inline)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Official receipt PDF. 409 RECEIPT_NOT_ISSUED unless the payment is VERIFIED and has a receipt number.

    ``disposition=inline`` lets the browser open it for printing. Same access rule as the booking summary:
    the buyer, the assigned staff member, or Accounts/Admin. Each download is audited."""
    payment = db.query(Payment).filter(Payment.id == payment_id).first()
    if not payment:
        raise NotFoundException("Payment record not found")
    booking = db.query(PlotBooking).filter(PlotBooking.id == payment.booking_id).first()
    roles = get_user_roles(current_user)
    staff_assigned = bool(roles.intersection(STAFF_ROLES)) and bool(
        booking and db.query(BuyerProfile.id).filter(
            BuyerProfile.id == booking.buyer_id,
            BuyerProfile.assigned_staff_id == current_user.id,
        ).first()
    )
    if not roles.intersection(BACKOFFICE_ROLES) and payment.user_id != current_user.id and not staff_assigned:
        raise ForbiddenException("Access denied to this receipt")
    pdf = receipt_service.receipt_pdf_for_payment(db, payment)   # raises 409 when no receipt was issued
    log_audit_event(
        db, user_id=current_user.id, action="RECEIPT_DOWNLOAD", entity_name="payments", entity_id=payment.id,
        new_values={"receipt_number": payment.receipt_number, "disposition": disposition},
        ip_address=_ip(request),
    )
    db.commit()
    safe_name = "".join(ch for ch in str(payment.receipt_number) if ch.isalnum() or ch in "-_")
    return Response(
        content=pdf, media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disposition}; filename="{safe_name}.pdf"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


# ------------------------------------------------------------------ Phase 21: approval-gated refunds
def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


@router.post("/payments/{payment_id}/refund-requests", status_code=status.HTTP_201_CREATED)
def request_payment_refund(
    payment_id: UUID, body: RefundRequestCreate, request: Request,
    current_user: User = Depends(require_roles(FINANCE_ROLES)),
    _perm: User = Depends(require_permissions("payments:refund")),
    db: Session = Depends(get_db),
):
    """Accounts/Admin: ask for a full or PARTIAL (``amount``) refund of a VERIFIED payment. Nothing moves until a different Admin approves."""
    data = refund_service.request_refund(db, current_user, payment_id, body.reason, _ip(request), body.amount)
    return APIResponse(success=True, message="Refund request recorded; awaiting Admin approval", data=data)


@router.get("/refund-requests")
def list_refund_requests(
    status_filter: Optional[str] = Query(None, alias="status", pattern="^(PENDING|APPROVED|REJECTED)$"),
    page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
    _r: User = Depends(require_roles(FINANCE_ROLES)),
    _perm: User = Depends(require_permissions("payments:read")),
    db: Session = Depends(get_db),
):
    items, total = refund_service.list_refunds(db, status=status_filter, page=page, page_size=page_size)
    return APIResponse(success=True, message="Refund requests", data=items,
                       meta={"page": page, "page_size": page_size, "total": total,
                             "total_pages": max((total + page_size - 1) // page_size, 1)})


@router.post("/refund-requests/{request_id}/decision")
def decide_refund_request(
    request_id: UUID, body: RefundDecision, request: Request,
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
    _perm: User = Depends(require_permissions("payments:refund")),
    db: Session = Depends(get_db),
):
    """Admin only, and never the requester. APPROVE reverses the payment atomically and appends a REFUND ledger entry."""
    data = refund_service.decide_refund(db, current_user, request_id, body.decision, body.note,
                                        body.approval_reference, _ip(request))
    return APIResponse(success=True, message=f"Refund request {data['status'].lower()}", data=data)
