"""Phase 25 part 4B - one-time Leader joining fee, recorded by the office.

Rules (all configurable in settings, defaults documented in docs/rework/PHASE_25_PART4B_LEADER_FEE.md)
  * Office records the money received (bank transfer / UPI / cash / cheque + reference + date). No online gateway.
  * The amount must equal LEADER_JOINING_FEE exactly. One live fee per Leader; one reference funds one entry.
  * A second Admin verifies (maker/checker) -> receipt number LDR-RCPT-<year>-<6 digits> is issued in the same transaction.
  * Activation link can be sent only when the fee is VERIFIED (LEADER_FEE_REQUIRED). Leader ID is therefore handed to
    Leaders in the order their fee was cleared by the office.
  * Refund: request with reason (>=10 chars) -> a different Admin approves/rejects with a note. Approval marks the fee
    REFUNDED and SUSPENDS an ACTIVE/PENDING Leader (no silent access without a paid fee). Nothing is edited or deleted.
  * Everything writes to the audit log in the same transaction.
"""
import io
from datetime import datetime
from decimal import Decimal
from typing import Optional
from uuid import UUID

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.leader_fee import LeaderFeePayment
from backend.app.services.audit_service import log_audit_event
from backend.app.services.auth_service import now_utc

ENTITY = "leader_fee_payments"
RECEIPT_PREFIX = "LDR-RCPT"


def _money(v) -> str:
    return str(Decimal(v).quantize(Decimal("0.01")))


def out(f: LeaderFeePayment) -> dict:
    return {
        "id": str(f.id), "leader_id": str(f.leader_account_id), "amount": _money(f.amount), "method": f.method,
        "reference_number": f.reference_number, "received_on": f.received_on.isoformat(), "note": f.note,
        "status": f.status, "recorded_by": str(f.recorded_by) if f.recorded_by else None,
        "verified_by": str(f.verified_by) if f.verified_by else None,
        "verified_at": f.verified_at.isoformat() if f.verified_at else None,
        "receipt_number": f.receipt_number, "reject_reason": f.reject_reason,
        "refund_state": f.refund_state, "refund_reason": f.refund_reason,
        "refund_requested_at": f.refund_requested_at.isoformat() if f.refund_requested_at else None,
        "refund_decided_at": f.refund_decided_at.isoformat() if f.refund_decided_at else None,
        "refund_decision_note": f.refund_decision_note, "refund_reference": f.refund_reference,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


def _leader(db: Session, leader_id: UUID, *, lock: bool = False) -> LeaderAccount:
    q = db.query(LeaderAccount).filter(LeaderAccount.id == leader_id)
    a = (q.with_for_update() if lock else q).first()
    if a is None:
        raise NotFoundException("Leader not found")
    return a


def _fee(db: Session, leader_id: UUID, fee_id: UUID, *, lock: bool = True) -> LeaderFeePayment:
    q = db.query(LeaderFeePayment).filter(LeaderFeePayment.id == fee_id, LeaderFeePayment.leader_account_id == leader_id)
    f = (q.with_for_update() if lock else q).first()
    if f is None:
        raise NotFoundException("Fee record not found")
    return f


def has_verified_fee(db: Session, leader_id: UUID) -> bool:
    return db.query(LeaderFeePayment.id).filter(
        LeaderFeePayment.leader_account_id == leader_id, LeaderFeePayment.status == "VERIFIED").first() is not None


def require_fee_for_activation(db: Session, leader: LeaderAccount) -> None:
    """Called by leader_service before the FIRST activation link. Raises 409 FEE_NOT_VERIFIED."""
    if settings.LEADER_FEE_REQUIRED and not has_verified_fee(db, leader.id):
        raise AppException(f"The joining fee of INR {settings.LEADER_JOINING_FEE:,} must be recorded and verified "
                           "before the activation link is sent.", 409, "FEE_NOT_VERIFIED")


def summary(db: Session, leader_id: UUID) -> dict:
    _leader(db, leader_id)
    rows = (db.query(LeaderFeePayment).filter(LeaderFeePayment.leader_account_id == leader_id)
            .order_by(LeaderFeePayment.created_at.desc(), LeaderFeePayment.id).all())
    live = next((r for r in rows if r.status in ("RECORDED", "VERIFIED")), None)
    return {"required": settings.LEADER_FEE_REQUIRED, "fee_amount": str(settings.LEADER_JOINING_FEE),
            "maker_checker": settings.LEADER_FEE_MAKER_CHECKER,
            "fee_status": live.status if live else ("REFUNDED" if rows and rows[0].status == "REFUNDED" else "NOT_RECORDED"),
            "payments": [out(r) for r in rows]}


def record(db: Session, actor: User, leader_id: UUID, *, amount, method: str, reference_number: str, received_on, note: Optional[str],
           ip: Optional[str]) -> dict:
    a = _leader(db, leader_id, lock=True)
    if a.status in ("REJECTED",):
        raise AppException("A rejected Leader cannot pay the joining fee.", 409, "LEADER_REJECTED")
    amount = Decimal(amount).quantize(Decimal("0.01"))
    if amount != Decimal(settings.LEADER_JOINING_FEE).quantize(Decimal("0.01")):
        raise AppException(f"The joining fee is exactly INR {settings.LEADER_JOINING_FEE:,}. Part payments are not accepted.",
                           422, "FEE_AMOUNT_MISMATCH")
    ref = reference_number.strip()
    if len(ref) < 3:
        raise AppException("A payment reference is required.", 422, "REFERENCE_REQUIRED")
    if received_on > now_utc().date():
        raise AppException("The received date cannot be in the future.", 422, "BAD_DATE")
    if db.query(LeaderFeePayment.id).filter(LeaderFeePayment.leader_account_id == leader_id,
                                            LeaderFeePayment.status.in_(("RECORDED", "VERIFIED"))).first():
        raise AppException("This Leader already has a fee entry awaiting verification or verified.", 409, "FEE_ALREADY_RECORDED")
    f = LeaderFeePayment(leader_account_id=leader_id, amount=amount, method=method, reference_number=ref,
                         received_on=received_on, note=(note or "").strip() or None, recorded_by=actor.id)
    db.add(f)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise AppException("This payment reference is already used for another fee entry.", 409, "REFERENCE_DUPLICATE")
    log_audit_event(db, user_id=actor.id, action="LEADER_FEE_RECORDED", entity_name=ENTITY, entity_id=f.id,
                    new_values={"leader_id": str(leader_id), "amount": str(amount), "method": method, "reference": ref,
                                "received_on": received_on.isoformat()}, ip_address=ip)
    db.commit()
    db.refresh(f)
    return out(f)


def _next_receipt_number(db: Session, now: datetime) -> str:
    from backend.app.models.system import IdSequence
    dialect = db.get_bind().dialect.name
    if dialect == "postgresql":
        insert = pg_insert
    elif dialect == "sqlite":
        insert = sqlite_insert
    else:
        raise RuntimeError(f"No concurrency-safe receipt allocator for dialect '{dialect}'")
    stmt = (insert(IdSequence).values(name=f"leader-fee-receipt-{now.year}", value=1)
            .on_conflict_do_update(index_elements=[IdSequence.name], set_={"value": IdSequence.value + 1})
            .returning(IdSequence.value))
    return f"{RECEIPT_PREFIX}-{now.year}-{int(db.execute(stmt).scalar_one()):06d}"


def _assign_order_no(db: Session, leader: LeaderAccount) -> int:
    """Next order-wise Leader number (1, 2, 3 ...). Taken once, at the first fee verification, and kept for good:
    a refund or a second fee never changes it. The counter row lock is held until the caller commits."""
    if leader.order_no is not None:
        return leader.order_no
    from backend.app.models.system import IdSequence
    dialect = db.get_bind().dialect.name
    insert = pg_insert if dialect == "postgresql" else sqlite_insert if dialect == "sqlite" else None
    if insert is None:
        raise RuntimeError(f"No concurrency-safe order allocator for dialect '{dialect}'")
    stmt = (insert(IdSequence).values(name="leader-order-no", value=1)
            .on_conflict_do_update(index_elements=[IdSequence.name], set_={"value": IdSequence.value + 1})
            .returning(IdSequence.value))
    leader.order_no = int(db.execute(stmt).scalar_one())
    return leader.order_no


def decide(db: Session, actor: User, leader_id: UUID, fee_id: UUID, decision: str, reason: Optional[str], ip: Optional[str]) -> dict:
    f = _fee(db, leader_id, fee_id)
    if f.status != "RECORDED":
        raise AppException(f"Only a RECORDED fee can be decided (current: {f.status}).", 409, "BAD_STATE")
    if decision == "VERIFY":
        if settings.LEADER_FEE_MAKER_CHECKER and f.recorded_by == actor.id:
            raise ForbiddenException("The fee must be verified by a different Admin than the one who recorded it.")
        now = now_utc()
        f.status, f.verified_by, f.verified_at = "VERIFIED", actor.id, now
        f.receipt_number = _next_receipt_number(db, now)
        order_no = _assign_order_no(db, _leader(db, leader_id, lock=True))
        action, extra = "LEADER_FEE_VERIFIED", {"receipt_number": f.receipt_number, "order_no": order_no}
    elif decision == "REJECT":
        reason = (reason or "").strip()
        if len(reason) < 10:
            raise AppException("A reason of at least 10 characters is required to reject a fee entry.", 422, "REASON_REQUIRED")
        f.status, f.reject_reason, f.verified_by, f.verified_at = "REJECTED", reason, actor.id, now_utc()
        action, extra = "LEADER_FEE_REJECTED", {"reason": reason}
    else:
        raise AppException("Decision must be VERIFY or REJECT.", 422, "BAD_DECISION")
    log_audit_event(db, user_id=actor.id, action=action, entity_name=ENTITY, entity_id=f.id,
                    old_values={"status": "RECORDED"}, new_values={"status": f.status, "leader_id": str(leader_id), **extra},
                    ip_address=ip)
    db.commit()
    db.refresh(f)
    return out(f)


def request_refund(db: Session, actor: User, leader_id: UUID, fee_id: UUID, reason: str, ip: Optional[str]) -> dict:
    reason = (reason or "").strip()
    if len(reason) < 10:
        raise AppException("A refund reason of at least 10 characters is required.", 422, "REASON_REQUIRED")
    f = _fee(db, leader_id, fee_id)
    if f.status != "VERIFIED":
        raise AppException(f"Only a VERIFIED fee can be refunded (current: {f.status}).", 409, "BAD_STATE")
    if f.refund_state == "REQUESTED":
        raise AppException("A refund request is already awaiting a decision.", 409, "REFUND_ALREADY_PENDING")
    f.refund_state, f.refund_reason = "REQUESTED", reason
    f.refund_requested_by, f.refund_requested_at = actor.id, now_utc()
    f.refund_decided_by = f.refund_decided_at = f.refund_decision_note = f.refund_reference = None
    log_audit_event(db, user_id=actor.id, action="LEADER_FEE_REFUND_REQUESTED", entity_name=ENTITY, entity_id=f.id,
                    new_values={"leader_id": str(leader_id), "receipt_number": f.receipt_number, "reason": reason}, ip_address=ip)
    db.commit()
    db.refresh(f)
    return out(f)


def decide_refund(db: Session, actor: User, leader_id: UUID, fee_id: UUID, decision: str, note: str,
                  approval_reference: Optional[str], ip: Optional[str]) -> dict:
    f = _fee(db, leader_id, fee_id)
    if f.refund_state != "REQUESTED" or f.status != "VERIFIED":
        raise AppException("There is no refund request awaiting a decision.", 409, "BAD_STATE")
    if f.refund_requested_by == actor.id:
        raise ForbiddenException("A refund must be decided by someone other than the person who requested it.")
    note, ref = (note or "").strip(), (approval_reference or "").strip()
    if decision == "APPROVE":
        if len(ref) < 3:
            raise AppException("The approval / bank reference of the refund is required.", 422, "APPROVAL_REFERENCE_REQUIRED")
        f.refund_state, f.status = "APPROVED", "REFUNDED"
        a = _leader(db, leader_id, lock=True)
        suspended = False
        if a.status in ("ACTIVE", "PENDING_VERIFICATION"):
            from backend.app.services import leader_service
            leader_service.change_status(db, actor, leader_id, "SUSPENDED", f"Joining fee refunded ({f.receipt_number})", ip=ip)
            suspended = True
            f = _fee(db, leader_id, fee_id)
            f.refund_state, f.status = "APPROVED", "REFUNDED"
        action = "LEADER_FEE_REFUND_APPROVED"
    elif decision == "REJECT":
        f.refund_state, suspended, action = "REJECTED", False, "LEADER_FEE_REFUND_REJECTED"
    else:
        raise AppException("Decision must be APPROVE or REJECT.", 422, "BAD_DECISION")
    f.refund_decided_by, f.refund_decided_at, f.refund_decision_note = actor.id, now_utc(), note
    f.refund_reference = ref or None
    log_audit_event(db, user_id=actor.id, action=action, entity_name=ENTITY, entity_id=f.id,
                    old_values={"refund_state": "REQUESTED"},
                    new_values={"refund_state": f.refund_state, "status": f.status, "leader_id": str(leader_id),
                                "receipt_number": f.receipt_number, "note": note, "reference": f.refund_reference,
                                "leader_suspended": suspended}, ip_address=ip)
    db.commit()
    db.refresh(f)
    return out(f)


def receipt_pdf(db: Session, leader_id: UUID, fee_id: UUID) -> bytes:
    f = _fee(db, leader_id, fee_id, lock=False)
    if not f.receipt_number:
        raise AppException("No receipt has been issued: the fee is not verified.", 409, "RECEIPT_NOT_ISSUED")
    a = _leader(db, leader_id)
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    y = h - 25 * mm
    c.setFont("Helvetica-Bold", 16)
    c.drawString(20 * mm, y, settings.PROJECT_NAME)
    y -= 8 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(20 * mm, y, "Leader Joining Fee Receipt")
    if f.status == "REFUNDED":
        c.setFillGray(0.4)
        c.drawRightString(w - 20 * mm, y, "REFUNDED")
        c.setFillGray(0)
    y -= 12 * mm
    rows = [("Receipt No.", f.receipt_number), ("Leader", a.user.full_name), ("Leader ID", a.login_id),
            ("Amount (INR)", _money(f.amount)), ("Method", f.method.replace("_", " ").title()),
            ("Reference", f.reference_number), ("Received on", f.received_on.strftime("%d %b %Y")),
            ("Verified on", f.verified_at.strftime("%d %b %Y %H:%M UTC") if f.verified_at else "-")]
    if f.status == "REFUNDED":
        rows.append(("Refund reference", f.refund_reference or "-"))
    c.setFont("Helvetica", 11)
    for k, v in rows:
        c.drawString(20 * mm, y, f"{k}:")
        c.drawString(65 * mm, y, str(v))
        y -= 8 * mm
    y -= 6 * mm
    c.setFont("Helvetica-Oblique", 9)
    c.drawString(20 * mm, y, "One-time joining fee. This receipt is not a commission, investment or plot allotment document.")
    c.showPage()
    c.save()
    return buf.getvalue()
