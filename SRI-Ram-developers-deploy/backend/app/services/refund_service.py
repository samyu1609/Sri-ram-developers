"""Phase 21 - approval-gated refunds (maker/checker).

Flow: Accounts/Admin REQUESTS a refund of a VERIFIED payment with a reason -> a DIFFERENT Admin APPROVES or
REJECTS it -> approval reverses the payment through the existing atomic ``verify_or_reject_payment`` path
(milestones, booking balance, immutable REFUND ledger entry) inside the SAME transaction as the decision, the
audit entries and the notices. Nothing else can move a payment to REFUNDED.

Full or PARTIAL refunds (``refunded_amount`` on the payment; it becomes REFUNDED only when fully refunded).
Money is Decimal throughout; nothing is edited or deleted - the ledger gets a new
REFUND row and the request row is frozen by database triggers once decided.
"""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy.orm import Session

from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.financial import FinancialTransaction, Payment, PaymentRefundRequest
from backend.app.services.audit_service import log_audit_event
from backend.app.services.booking_service import verify_or_reject_payment
from backend.app.services.registration_workflow_service import notify_admins, notify_user

ENTITY = "payment_refund_requests"


def refund_out(r: PaymentRefundRequest, payment: Optional[Payment] = None) -> dict:
    return {
        "id": str(r.id), "payment_id": str(r.payment_id), "booking_id": str(r.booking_id),
        "receipt_number": payment.receipt_number if payment is not None else None,
        "amount": str(Decimal(r.amount).quantize(Decimal("0.01"))), "reason": r.reason, "status": r.status,
        "payment_amount": str(Decimal(payment.amount).quantize(Decimal("0.01"))) if payment is not None else None,
        "refunded_total": str(Decimal(payment.refunded_amount or 0).quantize(Decimal("0.01"))) if payment is not None else None,
        "is_partial": bool(payment is not None and Decimal(r.amount) < Decimal(payment.amount)),
        "requested_by": str(r.requested_by), "requested_at": r.requested_at.isoformat() if r.requested_at else None,
        "decided_by": str(r.decided_by) if r.decided_by else None,
        "decided_at": r.decided_at.isoformat() if r.decided_at else None,
        "decision_note": r.decision_note, "approval_reference": r.approval_reference,
        "ledger_reference": r.ledger_reference,
    }


def request_refund(db: Session, actor: User, payment_id, reason: str, ip: Optional[str],
                   amount: Optional[Decimal] = None) -> dict:
    reason = (reason or "").strip()
    if len(reason) < 10:
        raise AppException("A refund reason of at least 10 characters is required.", 422, "REASON_REQUIRED")
    payment = db.query(Payment).filter(Payment.id == payment_id).with_for_update().first()
    if payment is None:
        raise NotFoundException("Payment record not found")
    if payment.status != "VERIFIED":
        raise AppException(f"Only VERIFIED payments can be refunded (current: {payment.status}).", 409, "BAD_STATE")
    open_req = db.query(PaymentRefundRequest).filter(PaymentRefundRequest.payment_id == payment.id,
                                                      PaymentRefundRequest.status == "PENDING").first()
    if open_req is not None:
        raise AppException("A refund request for this payment is already awaiting a decision.", 409, "REFUND_ALREADY_PENDING")
    refundable = Decimal(payment.amount).quantize(Decimal("0.01")) - Decimal(payment.refunded_amount or 0).quantize(Decimal("0.01"))
    want = Decimal(amount).quantize(Decimal("0.01")) if amount is not None else refundable
    if want <= Decimal("0.00") or want > refundable:
        raise AppException(f"The refund amount must be more than 0 and at most the refundable balance ({refundable}).",
                           422, "REFUND_AMOUNT_INVALID")
    req = PaymentRefundRequest(payment_id=payment.id, booking_id=payment.booking_id,
                               amount=want, reason=reason,
                               status="PENDING", requested_by=actor.id, requested_at=datetime.now(timezone.utc))
    db.add(req)
    db.flush()
    log_audit_event(db, user_id=actor.id, action="REFUND_REQUESTED", entity_name=ENTITY, entity_id=req.id,
                    new_values={"payment_id": str(payment.id), "receipt_number": payment.receipt_number,
                                "amount": str(req.amount), "reason": reason}, ip_address=ip)
    notify_admins(db, "Refund approval needed",
                  f"A {'partial ' if want < Decimal(payment.amount) else ''}refund of INR {req.amount} for receipt {payment.receipt_number} awaits Admin approval.", dedupe_key=f"refund:{req.id}:REQUESTED")
    db.commit()
    db.refresh(req)
    return refund_out(req, payment)


def decide_refund(db: Session, actor: User, request_id, decision: str, note: str,
                  approval_reference: Optional[str], ip: Optional[str]) -> dict:
    req = db.query(PaymentRefundRequest).filter(PaymentRefundRequest.id == request_id).with_for_update().first()
    if req is None:
        raise NotFoundException("Refund request not found")
    if req.status != "PENDING":
        raise AppException(f"This refund request is already {req.status}.", 409, "ALREADY_DECIDED")
    if req.requested_by == actor.id:
        # maker/checker: whoever asked for the money to go out cannot be the one who releases it
        raise ForbiddenException("A refund must be decided by someone other than the person who requested it.")
    ref = (approval_reference or "").strip()
    now = datetime.now(timezone.utc)
    payment = db.query(Payment).filter(Payment.id == req.payment_id).first()

    if decision == "APPROVE":
        if len(ref) < 3:
            raise AppException("The approval reference is required to approve a refund.", 422, "APPROVAL_REFERENCE_REQUIRED")
        try:
            payment = verify_or_reject_payment(db, payment_id=req.payment_id, new_status="REFUNDED",
                                               actor_user_id=actor.id,
                                               notes=f"Refund request {req.id} approved ({ref}): {req.reason}", commit=False,
                                               refund_amount=Decimal(req.amount))
            entry = (db.query(FinancialTransaction)
                     .filter(FinancialTransaction.payment_id == req.payment_id, FinancialTransaction.transaction_type == "REFUND")
                     .order_by(FinancialTransaction.created_at.desc()).first())
        except Exception:
            db.rollback()
            raise
        req.status, req.approval_reference = "APPROVED", ref
        req.ledger_reference = entry.reference_number if entry is not None else None
        action = "REFUND_APPROVED"
    elif decision == "REJECT":
        req.status, req.approval_reference = "REJECTED", (ref or None)
        action = "REFUND_REJECTED"
    else:  # schema already restricts this; defence in depth
        raise AppException("Decision must be APPROVE or REJECT.", 422, "BAD_DECISION")

    req.decided_by, req.decided_at, req.decision_note = actor.id, now, note.strip()
    log_audit_event(db, user_id=actor.id, action=action, entity_name=ENTITY, entity_id=req.id,
                    old_values={"status": "PENDING"},
                    new_values={"status": req.status, "payment_id": str(req.payment_id), "amount": str(req.amount),
                                "approval_reference": req.approval_reference, "decision_note": req.decision_note,
                                "ledger_reference": req.ledger_reference}, ip_address=ip)
    rn = payment.receipt_number if payment is not None else "payment"
    verb = "approved" if req.status == "APPROVED" else "rejected"
    notify_user(db, req.requested_by, f"Refund {verb}", f"Your refund request for {rn} was {verb}.", "PAYMENT",
                dedupe_key=f"refund:{req.id}:{req.status}:requester")
    if req.status == "APPROVED" and payment is not None:
        notify_user(db, payment.user_id, "Refund processed", f"A refund of INR {req.amount} for {rn} has been approved.", "PAYMENT",
                    dedupe_key=f"refund:{req.id}:APPROVED:customer")
    db.commit()
    db.refresh(req)
    return refund_out(req, payment)


def list_refunds(db: Session, *, status: Optional[str], page: int, page_size: int):
    q = db.query(PaymentRefundRequest)
    if status:
        q = q.filter(PaymentRefundRequest.status == status)
    total = q.count()
    rows = (q.order_by(PaymentRefundRequest.requested_at.desc(), PaymentRefundRequest.id)
            .offset((page - 1) * page_size).limit(page_size).all())
    pays = {p.id: p for p in db.query(Payment).filter(Payment.id.in_([r.payment_id for r in rows])).all()} if rows else {}
    return [refund_out(r, pays.get(r.payment_id)) for r in rows], total
