"""Domain services for atomic Plot Booking locking, stage milestone creation, and payment allocation."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable, Optional
from uuid import UUID
import uuid
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, ConflictException, NotFoundException
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.financial import FinancialTransaction, Payment
from backend.app.models.land import LandRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.stage import BookingMilestone
from backend.app.services import gateway_evidence_service
from backend.app.services.audit_service import log_audit_event
from backend.app.services.receipt_service import next_receipt_number
from backend.app.services.registration_workflow_service import notify_user

TWO_DP = Decimal("0.01")


def _q2(val: Decimal) -> Decimal:
    return val.quantize(TWO_DP, rounding=ROUND_HALF_UP)


def generate_code(prefix: str, length: int = 8) -> str:
    year = datetime.now(timezone.utc).year
    return f"{prefix}-{year}-{uuid.uuid4().hex[:length].upper()}"


def create_booking_milestones(
    db: Session,
    booking: PlotBooking,
    token_percent: Decimal = Decimal("10.00"),
) -> list[BookingMilestone]:
    """Create the 4 RERA real-estate milestones summing cleanly to booking.agreed_total_price."""
    total = _q2(Decimal(booking.agreed_total_price))
    token_pct = _q2(Decimal(token_percent))
    agreement_cum_pct = Decimal("30.00")

    token_due = _q2(total * token_pct / Decimal("100"))
    agreement_cum_due = _q2(total * agreement_cum_pct / Decimal("100"))
    agreement_due = agreement_cum_due - token_due
    dev_reg_due = total - token_due - agreement_due

    specs = [
        {
            "stage_order": 1,
            "stage_code": "TOKEN_ADVANCE",
            "milestone_name": "Token Advance",
            "tranche_percent": token_pct,
            "cumulative_percent": token_pct,
            "due_amount": token_due,
        },
        {
            "stage_order": 2,
            "stage_code": "SALE_AGREEMENT_30",
            "milestone_name": "Sale Agreement - 30%",
            "tranche_percent": agreement_cum_pct - token_pct,
            "cumulative_percent": agreement_cum_pct,
            "due_amount": agreement_due,
        },
        {
            "stage_order": 3,
            "stage_code": "DEVELOPMENT_REGISTRATION_70",
            "milestone_name": "Development/Registration - 70%",
            "tranche_percent": Decimal("70.00"),
            "cumulative_percent": Decimal("100.00"),
            "due_amount": dev_reg_due,
        },
        {
            "stage_order": 4,
            "stage_code": "COMPLETED",
            "milestone_name": "Completed",
            "tranche_percent": Decimal("0.00"),
            "cumulative_percent": Decimal("100.00"),
            "due_amount": Decimal("0.00"),
        },
    ]

    milestones = []
    for s in specs:
        m = BookingMilestone(
            booking_id=booking.id,
            stage_order=s["stage_order"],
            stage_code=s["stage_code"],
            milestone_name=s["milestone_name"],
            tranche_percent=s["tranche_percent"],
            cumulative_percent=s["cumulative_percent"],
            due_amount=s["due_amount"],
            paid_amount=Decimal("0.00"),
            pending_amount=s["due_amount"],
            status="PENDING",
        )
        db.add(m)
        milestones.append(m)
    return milestones


def _validate_channel_partner(
    db: Session,
    channel_partner_id: Optional[UUID],
    buyer_user_id: UUID,
) -> Optional[ChannelPartner]:
    if not channel_partner_id:
        return None
    partner = db.query(ChannelPartner).filter(ChannelPartner.id == channel_partner_id).first()
    if not partner:
        raise NotFoundException("Channel partner not found")
    if not partner.is_active or partner.verification_status != "VERIFIED":
        raise AppException(
            "Assigned RERA channel partner is not active or verified",
            status_code=400,
            error_code="PARTNER_NOT_VERIFIED",
        )
    if partner.user_id == buyer_user_id:
        raise AppException(
            "Self-referral brokerage on buyer's own plot purchase is prohibited",
            status_code=400,
            error_code="SELF_BROKERAGE_FORBIDDEN",
        )
    return partner


def atomic_block_or_book_plot(
    db: Session,
    *,
    plot_id: UUID,
    buyer: BuyerProfile,
    actor_user_id: UUID,
    target_status: str,  # "BLOCKED" or "BOOKED"
    channel_partner_id: Optional[UUID] = None,
    sales_exec_id: Optional[UUID] = None,
    hold_hours: int = 48,
    token_percent: Decimal = Decimal("10.00"),
    notes: Optional[str] = None,
) -> PlotBooking:
    """Acquire DB-level row lock + conditional status CAS + partial unique index guard."""
    if target_status not in ("BLOCKED", "BOOKED"):
        raise AppException("Invalid initial booking status", status_code=400)

    _validate_channel_partner(db, channel_partner_id, buyer.user_id or actor_user_id)

    # Row-level FOR UPDATE lock on PostgreSQL
    plot = db.query(LandRecord).filter(LandRecord.id == plot_id).with_for_update().first()
    if not plot:
        raise NotFoundException("Plot not found")

    now = datetime.now(timezone.utc)
    buyer_user_id = buyer.user_id or actor_user_id

    # If promoting this buyer's own active BLOCKED hold -> BOOKED
    if target_status == "BOOKED" and plot.status == "BLOCKED":
        existing_booking = (
            db.query(PlotBooking)
            .filter(PlotBooking.plot_id == plot_id, PlotBooking.booking_status == "BLOCKED")
            .with_for_update()
            .first()
        )
        if existing_booking and existing_booking.buyer_id == buyer.id:
            old_plot_status = plot.status
            plot.status = "BOOKED"
            existing_booking.booking_status = "BOOKED"
            existing_booking.blocked_until = None
            existing_booking.booking_date = now
            if channel_partner_id and not existing_booking.channel_partner_id:
                existing_booking.channel_partner_id = channel_partner_id
            log_audit_event(
                db,
                user_id=actor_user_id,
                action="STATUS_CHANGE",
                entity_name="land_records",
                entity_id=plot.id,
                old_values={"status": old_plot_status},
                new_values={"status": "BOOKED", "booking_id": str(existing_booking.id)},
            )
            log_audit_event(
                db,
                user_id=actor_user_id,
                action="UPDATE",
                entity_name="plot_bookings",
                entity_id=existing_booking.id,
                old_values={"booking_status": "BLOCKED"},
                new_values={"booking_status": "BOOKED"},
            )
            db.commit()
            db.refresh(existing_booking)
            return existing_booking
        raise ConflictException("This plot is currently blocked by another buyer")

    if plot.status != "AVAILABLE":
        raise ConflictException(f"Plot {plot.plot_number} is currently {plot.status} and cannot be booked")

    # Compare-and-set atomic plot status update (blocks concurrent writers on SQLite and PG)
    updated_rows = (
        db.query(LandRecord)
        .filter(LandRecord.id == plot_id, LandRecord.status == "AVAILABLE")
        .update({"status": target_status}, synchronize_session="fetch")
    )
    if updated_rows != 1:
        db.rollback()
        raise ConflictException(f"Plot {plot.plot_number} was locked by a concurrent transaction")

    agreed_price = _q2(Decimal(plot.total_price))
    booking = PlotBooking(
        booking_number=generate_code("SRC-BK", 6),
        plot_id=plot.id,
        buyer_id=buyer.id,
        buyer_user_id=buyer_user_id,
        channel_partner_id=channel_partner_id,
        sales_exec_id=sales_exec_id,
        booking_status=target_status,
        blocked_until=(now + timedelta(hours=hold_hours)) if target_status == "BLOCKED" else None,
        booking_date=now,
        agreed_total_price=agreed_price,
        total_paid_amount=Decimal("0.00"),
        pending_balance=agreed_price,
        legal_clearance_notes=notes,
    )
    try:
        db.add(booking)
        db.flush()
        create_booking_milestones(db, booking, token_percent=token_percent)
        log_audit_event(
            db,
            user_id=actor_user_id,
            action="STATUS_CHANGE",
            entity_name="land_records",
            entity_id=plot.id,
            old_values={"status": "AVAILABLE"},
            new_values={"status": target_status, "booking_number": booking.booking_number},
        )
        log_audit_event(
            db,
            user_id=actor_user_id,
            action="CREATE",
            entity_name="plot_bookings",
            entity_id=booking.id,
            old_values=None,
            new_values={
                "booking_number": booking.booking_number,
                "plot_id": str(plot.id),
                "buyer_id": str(buyer.id),
                "booking_status": target_status,
                "agreed_total_price": agreed_price,
            },
        )
        notify_user(db, buyer_user_id, "Booking update",
                    f"Your booking {booking.booking_number} for plot {plot.plot_number} is {target_status.replace('_', ' ').title()}.",
                    "BOOKING", dedupe_key=f"booking:{booking.id}:{target_status}")
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException(f"Concurrent booking conflict detected for plot {plot.plot_number}") from exc

    db.refresh(booking)
    return booking


def verify_or_reject_payment(
    db: Session,
    *,
    payment_id: UUID,
    new_status: str,  # VERIFIED, REJECTED, REFUNDED
    actor_user_id: UUID,
    notes: Optional[str] = None,
    commit: bool = True,
    evidence_override_reason: Optional[str] = None,
    refund_amount: Optional[Decimal] = None,
) -> Payment:
    """Atomically verify or refund a plot payment, update milestones & booking balances, and log audit."""
    payment = db.query(Payment).filter(Payment.id == payment_id).with_for_update().first()
    if not payment:
        raise NotFoundException("Payment record not found")

    if payment.status == new_status:
        raise ConflictException(f"Payment is already {new_status}")

    booking = db.query(PlotBooking).filter(PlotBooking.id == payment.booking_id).with_for_update().first()
    if not booking:
        raise NotFoundException("Associated plot booking not found")

    if booking.booking_status == "CANCELLED" and new_status == "VERIFIED":
        raise AppException("Cannot verify payment for a cancelled plot booking", status_code=400)

    old_payment_status = payment.status
    old_booking_snapshot = {
        "booking_status": booking.booking_status,
        "total_paid_amount": booking.total_paid_amount,
        "pending_balance": booking.pending_balance,
    }
    now = datetime.now(timezone.utc)

    if new_status == "VERIFIED":
        if old_payment_status != "PENDING":
            raise AppException(f"Only PENDING payments can be verified (current: {old_payment_status})", status_code=400)

        amt = _q2(Decimal(payment.amount))
        if amt > _q2(Decimal(booking.pending_balance)):
            raise AppException(
                f"Payment amount ({amt}) exceeds booking pending balance ({booking.pending_balance})",
                status_code=400,
                error_code="OVERPAYMENT_REJECTED",
            )

        # Phase 21 part 3: when REQUIRE_PAYMENT_EVIDENCE is on, a payment is verified only if a gateway callback /
        # bank statement line quotes the same reference with the exact same amount - or the caller gives a
        # reason (>= 10 chars) which is written to the audit trail. Evidence alone never verifies anything.
        evidence_used = None
        override_used = None
        if settings.REQUIRE_PAYMENT_EVIDENCE:
            evidence_used = gateway_evidence_service.matching_evidence(db, payment)
            if evidence_used is None:
                override_used = (evidence_override_reason or "").strip()
                if len(override_used) < 10:
                    raise AppException(
                        "No gateway confirmation or bank-statement match was found for this payment's reference and "
                        "exact amount. Provide an override reason (at least 10 characters) to verify it anyway.",
                        status_code=409, error_code="PAYMENT_EVIDENCE_REQUIRED",
                    )
        if evidence_used is not None or override_used:
            log_audit_event(
                db, user_id=actor_user_id,
                action="PAYMENT_EVIDENCE_MATCHED" if evidence_used is not None else "PAYMENT_EVIDENCE_OVERRIDE",
                entity_name="payments", entity_id=payment.id,
                new_values=({"evidence_id": str(evidence_used.id), "provider": evidence_used.provider}
                            if evidence_used is not None else {"override_reason": override_used}),
            )

        # Phase 21 part 2: the receipt number is issued HERE, only on verification, in this same transaction.
        # It is allocated while the payment row is still unmodified, and the status and the number are then set
        # together, so no intermediate autoflush can write a number onto a PENDING row (a database trigger forbids it).
        issued_receipt = next_receipt_number(db, now)
        payment.status = "VERIFIED"
        payment.receipt_number = issued_receipt

        milestones = (
            db.query(BookingMilestone)
            .filter(BookingMilestone.booking_id == booking.id)
            .order_by(BookingMilestone.stage_order.asc())
            .with_for_update()
            .all()
        )
        # Apply to target milestone first (by id or stage_code), then spill forward into unpaid milestones
        ordered_targets: list[BookingMilestone] = []
        primary = next(
            (
                m for m in milestones
                if (payment.milestone_id and m.id == payment.milestone_id) or m.stage_code == payment.payment_stage
            ),
            None,
        )
        if primary:
            ordered_targets.append(primary)
        for m in milestones:
            if m not in ordered_targets and m.stage_order < 4:
                ordered_targets.append(m)

        remaining = amt
        for m in ordered_targets:
            if remaining <= Decimal("0.00"):
                break
            m_pending = _q2(Decimal(m.pending_amount))
            if m_pending <= Decimal("0.00"):
                continue
            applied = min(remaining, m_pending)
            m.paid_amount = _q2(Decimal(m.paid_amount)) + applied
            m.pending_amount = _q2(Decimal(m.due_amount)) - m.paid_amount
            if m.pending_amount <= Decimal("0.00"):
                m.pending_amount = Decimal("0.00")
                m.status = "PAID"
                m.completed_at = now
            else:
                m.status = "PARTIALLY_PAID"
            if payment.milestone_id is None and m.stage_code == payment.payment_stage:
                payment.milestone_id = m.id
            remaining -= applied

        booking.total_paid_amount = _q2(Decimal(booking.total_paid_amount)) + amt
        booking.pending_balance = _q2(Decimal(booking.agreed_total_price)) - booking.total_paid_amount

        # Promote BLOCKED booking & plot -> BOOKED upon first verified payment
        plot = db.query(LandRecord).filter(LandRecord.id == booking.plot_id).with_for_update().first()
        if booking.booking_status == "BLOCKED":
            booking.booking_status = "BOOKED"
            booking.blocked_until = None
            if plot and plot.status == "BLOCKED":
                plot.status = "BOOKED"
                log_audit_event(
                    db,
                    user_id=actor_user_id,
                    action="STATUS_CHANGE",
                    entity_name="land_records",
                    entity_id=plot.id,
                    old_values={"status": "BLOCKED"},
                    new_values={"status": "BOOKED", "trigger": f"payment:{payment.receipt_number}"},
                )

        # If full balance settled and booking is REGISTERED, mark final milestone Completed
        if booking.pending_balance == Decimal("0.00") and booking.booking_status == "REGISTERED":
            final_m = next((m for m in milestones if m.stage_order == 4), None)
            if final_m:
                final_m.status = "COMPLETED"
                final_m.completed_at = now

        payment.payment_date = payment.payment_date or now
        payment.verified_at = now
        payment.verified_by = actor_user_id
        if notes:
            payment.notes = notes

        tx = FinancialTransaction(
            payment_id=payment.id,
            booking_id=booking.id,
            milestone_id=payment.milestone_id,
            user_id=payment.user_id,
            transaction_type="TOKEN_RECEIPT" if payment.payment_stage == "TOKEN_ADVANCE" else "MILESTONE_RECEIPT",
            amount=amt,
            booking_paid_after=booking.total_paid_amount,
            booking_balance_after=booking.pending_balance,
            status="COMPLETED",
            receipt_number=payment.receipt_number,
            reference_number=generate_code("TXN", 8),
            description=(
                f"Receipt {payment.receipt_number} verified ({payment.payment_stage}) "
                f"via {payment.payment_method} ref {payment.transaction_reference}"
            ),
        )
        db.add(tx)
        notify_user(
            db, payment.user_id, "Payment verified - receipt issued",
            f"Your payment of INR {amt} (ref {payment.transaction_reference}) was verified. "
            f"Receipt {payment.receipt_number} is now available.", "PAYMENT",
            dedupe_key=f"payment:{payment.id}:VERIFIED",
        )

    elif new_status == "REJECTED":
        if old_payment_status != "PENDING":
            raise AppException("Only PENDING payments can be rejected", status_code=400)
        payment.status = "REJECTED"
        payment.verified_at = now
        payment.verified_by = actor_user_id
        if notes:
            payment.notes = notes
        # No receipt number is ever issued for a rejected payment.
        notify_user(
            db, payment.user_id, "Payment could not be verified",
            f"Your payment (ref {payment.transaction_reference}) could not be verified"
            f"{': ' + notes if notes else '.'} No receipt has been issued.", "PAYMENT",
            dedupe_key=f"payment:{payment.id}:REJECTED",
        )

    elif new_status == "REFUNDED":
        if old_payment_status != "VERIFIED":
            raise AppException("Only VERIFIED payments can be refunded", status_code=400)
        # Phase 21 part 3: partial refunds. ``refund_amount`` defaults to everything not yet refunded.
        full_amount = _q2(Decimal(payment.amount))
        already_refunded = _q2(Decimal(payment.refunded_amount or 0))
        refundable = full_amount - already_refunded
        amt = _q2(Decimal(refund_amount)) if refund_amount is not None else refundable
        if amt <= Decimal("0.00") or amt > refundable:
            raise AppException(
                f"Refund amount must be greater than 0 and at most the refundable balance ({refundable}).",
                status_code=400, error_code="REFUND_AMOUNT_INVALID",
            )
        milestones = (
            db.query(BookingMilestone)
            .filter(BookingMilestone.booking_id == booking.id)
            .order_by(BookingMilestone.stage_order.desc())
            .with_for_update()
            .all()
        )
        to_reverse = amt
        for m in milestones:
            if to_reverse <= Decimal("0.00"):
                break
            if m.stage_order == 4:
                if m.status == "COMPLETED":
                    m.status = "PENDING"
                    m.completed_at = None
                continue
            m_paid = _q2(Decimal(m.paid_amount))
            if m_paid <= Decimal("0.00"):
                continue
            deducted = min(to_reverse, m_paid)
            m.paid_amount = m_paid - deducted
            m.pending_amount = _q2(Decimal(m.due_amount)) - m.paid_amount
            m.status = "PARTIALLY_PAID" if m.paid_amount > Decimal("0.00") else "PENDING"
            if m.pending_amount > Decimal("0.00"):
                m.completed_at = None
            to_reverse -= deducted

        booking.total_paid_amount = max(Decimal("0.00"), _q2(Decimal(booking.total_paid_amount)) - amt)
        booking.pending_balance = _q2(Decimal(booking.agreed_total_price)) - booking.total_paid_amount
        payment.refunded_amount = already_refunded + amt
        payment.status = "REFUNDED" if payment.refunded_amount >= full_amount else "VERIFIED"
        if notes:
            payment.notes = notes

        tx = FinancialTransaction(
            payment_id=payment.id,
            booking_id=booking.id,
            milestone_id=payment.milestone_id,
            user_id=payment.user_id,
            transaction_type="REFUND",
            amount=amt,
            booking_paid_after=booking.total_paid_amount,
            booking_balance_after=booking.pending_balance,
            status="COMPLETED",
            receipt_number=payment.receipt_number,
            reference_number=generate_code("RFND", 8),
            description=(f"{'Full' if payment.status == 'REFUNDED' else 'Partial'} refund of {amt} issued for receipt "
                         f"{payment.receipt_number}: {notes or 'Booking adjustment'}"),
        )
        db.add(tx)

    log_audit_event(
        db,
        user_id=actor_user_id,
        action="PAYMENT_VERIFY" if new_status == "VERIFIED" else f"PAYMENT_{new_status}",
        entity_name="payments",
        entity_id=payment.id,
        old_values={"status": old_payment_status},
        new_values={
            "status": payment.status,
            "receipt_number": payment.receipt_number,
            "transaction_reference": payment.transaction_reference,
            "amount": payment.amount,
            "booking_id": str(booking.id),
        },
    )
    log_audit_event(
        db,
        user_id=actor_user_id,
        action="UPDATE",
        entity_name="plot_bookings",
        entity_id=booking.id,
        old_values=old_booking_snapshot,
        new_values={
            "booking_status": booking.booking_status,
            "total_paid_amount": booking.total_paid_amount,
            "pending_balance": booking.pending_balance,
        },
    )
    if commit:
        db.commit()
        db.refresh(payment)
    else:                      # caller (e.g. refund approval) owns the transaction and commits atomically
        db.flush()
    return payment
