"""Phase 25 part 5 - Leader sales commission (single level, gated), legal sign-off, and land holding records.

Commission rules (see models/leader_commission.py):
  * Engine runs only when COMMISSION_ENGINE_ENABLED is true AND a SUPER_ADMIN has recorded a written legal sign-off
    that has not been revoked. Otherwise every calculate / approve / pay call answers 409 COMMISSION_ENGINE_OFF.
  * Base is the agreed price of a real plot booking. There is no level, upline, recruiting or joining-fee component.
  * Eligible only after BROKERAGE_MIN_PAID_PERCENT of the price is paid in VERIFIED payments; the booking must be live.
  * Paid to the one Leader whose APPROVED Member bought the plot; that Leader must be ACTIVE (and fee-verified when required).
  * Maker/checker: the Admin who approves is not the one who calculated. Approve and pay are blocked while the Leader's
    latest completed meeting mark is ABSENT (same hold as RERA brokerage).
"""
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional, Tuple
from uuid import UUID

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.land import LandRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.leader_commission import CommissionSignoff, LeaderCommission, LeaderLandHolding
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.services import brokerage_rules, leader_fee_service, meeting_service, notification_service
from backend.app.services.audit_service import log_audit_event
from backend.app.services.auth_service import now_utc

TWO = Decimal("0.01")
ENTITY_COMM = "leader_commissions"
ENTITY_LAND = "leader_land_holdings"
ENTITY_SIGNOFF = "commission_signoffs"


def _m(v) -> str:
    return str(Decimal(str(v or 0)).quantize(TWO))


def _iso(dt) -> Optional[str]:
    return dt.isoformat() if dt else None


# ================================================================== legal sign-off + engine switch
def active_signoff(db: Session) -> Optional[CommissionSignoff]:
    return (db.query(CommissionSignoff).filter(CommissionSignoff.revoked_at.is_(None))
            .order_by(CommissionSignoff.created_at.desc()).first())


def signoff_out(s: Optional[CommissionSignoff]) -> Optional[dict]:
    if s is None:
        return None
    return {"id": str(s.id), "reference": s.reference, "signed_by_name": s.signed_by_name, "note": s.note,
            "created_at": _iso(s.created_at), "revoked_at": _iso(s.revoked_at), "revoke_reason": s.revoke_reason}


def engine_state(db: Session) -> dict:
    s = active_signoff(db)
    flag = bool(settings.COMMISSION_ENGINE_ENABLED)
    if not flag:
        reason = "The commission engine is switched off (COMMISSION_ENGINE_ENABLED=false)."
    elif s is None:
        reason = "No written legal sign-off is recorded. A Super Admin must record one first."
    else:
        reason = None
    return {"enabled": flag and s is not None, "flag_on": flag, "signoff": signoff_out(s), "blocked_reason": reason,
            "rate_percent": str(settings.LEADER_COMMISSION_RATE_PERCENT), "tds_percent": str(settings.LEADER_COMMISSION_TDS_PERCENT),
            "min_paid_percent": str(settings.BROKERAGE_MIN_PAID_PERCENT),
            "history": [signoff_out(r) for r in db.query(CommissionSignoff).order_by(CommissionSignoff.created_at.desc()).limit(20).all()]}


def _require_engine(db: Session) -> None:
    st = engine_state(db)
    if not st["enabled"]:
        raise AppException(st["blocked_reason"], 409, "COMMISSION_ENGINE_OFF")


def record_signoff(db: Session, actor: User, reference: str, signed_by_name: str, note: Optional[str], ip: Optional[str]) -> dict:
    reference, signed_by_name = (reference or "").strip(), (signed_by_name or "").strip()
    if len(reference) < 3 or len(signed_by_name) < 3:
        raise AppException("The sign-off reference and the name of who signed it are required.", 422, "SIGNOFF_INCOMPLETE")
    if active_signoff(db) is not None:
        raise AppException("A legal sign-off is already active. Revoke it before recording another.", 409, "SIGNOFF_EXISTS")
    s = CommissionSignoff(reference=reference, signed_by_name=signed_by_name, note=(note or "").strip() or None, recorded_by=actor.id)
    db.add(s)
    db.flush()
    log_audit_event(db, user_id=actor.id, action="COMMISSION_SIGNOFF_RECORDED", entity_name=ENTITY_SIGNOFF, entity_id=s.id,
                    new_values={"reference": reference, "signed_by_name": signed_by_name}, ip_address=ip)
    db.commit()
    return engine_state(db)


def revoke_signoff(db: Session, actor: User, reason: str, ip: Optional[str]) -> dict:
    s = active_signoff(db)
    if s is None:
        raise AppException("There is no active legal sign-off.", 409, "NO_SIGNOFF")
    reason = (reason or "").strip()
    if len(reason) < 10:
        raise AppException("A reason of at least 10 characters is required.", 422, "REASON_REQUIRED")
    s.revoked_at, s.revoked_by, s.revoke_reason = now_utc(), actor.id, reason
    log_audit_event(db, user_id=actor.id, action="COMMISSION_SIGNOFF_REVOKED", entity_name=ENTITY_SIGNOFF, entity_id=s.id,
                    new_values={"reason": reason}, ip_address=ip)
    db.commit()
    return engine_state(db)


# ================================================================== commission
def commission_out(c: LeaderCommission, *, booking_number: Optional[str] = None, leader_login: Optional[str] = None,
                   member_name: Optional[str] = None) -> dict:
    return {"id": str(c.id), "leader_id": str(c.leader_account_id), "leader_login_id": leader_login, "booking_id": str(c.booking_id),
            "booking_number": booking_number, "member_name": member_name, "base_amount": _m(c.base_amount),
            "rate_percent": _m(c.rate_percent), "gross_amount": _m(c.gross_amount), "tds_percent": _m(c.tds_percent),
            "tds_amount": _m(c.tds_amount), "net_amount": _m(c.net_amount), "status": c.status,
            "approved_at": _iso(c.approved_at), "paid_at": _iso(c.paid_at), "payout_reference": c.payout_reference,
            "reject_reason": c.reject_reason, "created_at": _iso(c.created_at)}


def _decorate(db: Session, rows: List[LeaderCommission]) -> List[dict]:
    out = []
    for c in rows:
        b = db.get(PlotBooking, c.booking_id)
        a = db.get(LeaderAccount, c.leader_account_id)
        r = db.get(MemberRegistration, c.member_registration_id)
        out.append(commission_out(c, booking_number=b.booking_number if b else None, leader_login=a.login_id if a else None,
                                  member_name=r.full_name if r else None))
    return out


def _hold(db: Session, leader_id) -> None:
    hold = meeting_service.latest_commission_meeting_hold(db, leader_id)
    if hold:
        raise AppException("Commission approval and payout are on hold after a missed Leader meeting. Attend a later meeting "
                           "or be marked excused by the Administrator.", 409, "COMMISSION_MEETING_HOLD", details=hold)


def _leader_ready(db: Session, acct: LeaderAccount) -> None:
    if acct.status != "ACTIVE":
        raise AppException(f"The Leader is {acct.status}; commission cannot move.", 409, "LEADER_NOT_ACTIVE")
    if settings.LEADER_FEE_REQUIRED and not leader_fee_service.has_verified_fee(db, acct.id):
        raise AppException("The Leader's joining fee is not verified.", 409, "FEE_NOT_VERIFIED")


def preview(db: Session, booking_id: UUID) -> dict:
    """What would be calculated for this booking and why it is (not) possible. Never writes."""
    b = db.get(PlotBooking, booking_id)
    if b is None:
        raise NotFoundException("Booking not found")
    reg = (db.query(MemberRegistration).filter(MemberRegistration.user_id == b.buyer_user_id, MemberRegistration.status == "APPROVED").first())
    problems: List[str] = []
    if b.booking_status == "CANCELLED":
        problems.append("The booking is cancelled.")
    if reg is None:
        problems.append("The buyer is not an approved Member of any Leader.")
    elig = brokerage_rules.eligibility(b)
    if not elig["eligible"]:
        problems.append(f"The buyer has paid {elig['paid_percent']}% of the price; {elig['required_percent']}% is needed.")
    exists = db.query(LeaderCommission.id).filter(LeaderCommission.booking_id == booking_id).first() is not None
    if exists:
        problems.append("A commission record already exists for this booking.")
    base = Decimal(str(b.agreed_total_price or 0)).quantize(TWO)
    gross = (base * settings.LEADER_COMMISSION_RATE_PERCENT / 100).quantize(TWO)
    tds = (gross * settings.LEADER_COMMISSION_TDS_PERCENT / 100).quantize(TWO)
    return {"booking_id": str(b.id), "booking_number": b.booking_number, "leader_id": str(reg.leader_account_id) if reg else None,
            "base_amount": _m(base), "rate_percent": str(settings.LEADER_COMMISSION_RATE_PERCENT), "gross_amount": _m(gross),
            "tds_amount": _m(tds), "net_amount": _m(gross - tds), "eligibility": elig, "possible": not problems, "problems": problems}


def calculate(db: Session, actor: User, booking_id: UUID, ip: Optional[str]) -> dict:
    _require_engine(db)
    b = db.query(PlotBooking).filter(PlotBooking.id == booking_id).with_for_update().first()
    if b is None:
        raise NotFoundException("Booking not found")
    pv = preview(db, booking_id)
    if not pv["possible"]:
        code = "COMMISSION_EXISTS" if any("already exists" in p for p in pv["problems"]) else "COMMISSION_NOT_ELIGIBLE"
        raise AppException(" ".join(pv["problems"]), 409, code, details=pv)
    reg = db.query(MemberRegistration).filter(MemberRegistration.user_id == b.buyer_user_id, MemberRegistration.status == "APPROVED").first()
    acct = db.get(LeaderAccount, reg.leader_account_id)
    _leader_ready(db, acct)
    gross, tds = Decimal(pv["gross_amount"]), Decimal(pv["tds_amount"])
    c = LeaderCommission(leader_account_id=acct.id, booking_id=b.id, member_registration_id=reg.id,
                         base_amount=Decimal(pv["base_amount"]), rate_percent=settings.LEADER_COMMISSION_RATE_PERCENT,
                         gross_amount=gross, tds_percent=settings.LEADER_COMMISSION_TDS_PERCENT, tds_amount=tds,
                         net_amount=gross - tds, status="CALCULATED", calculated_by=actor.id)
    db.add(c)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise AppException("A commission record already exists for this booking.", 409, "COMMISSION_EXISTS")
    log_audit_event(db, user_id=actor.id, action="LEADER_COMMISSION_CALCULATED", entity_name=ENTITY_COMM, entity_id=c.id,
                    new_values={"leader_id": str(acct.id), "booking": b.booking_number, "gross": _m(gross), "rate": str(c.rate_percent)},
                    ip_address=ip)
    db.commit()
    db.refresh(c)
    return _decorate(db, [c])[0]


def decide(db: Session, actor: User, commission_id: UUID, decision: str, *, reference: Optional[str], reason: Optional[str],
           ip: Optional[str]) -> dict:
    c = db.query(LeaderCommission).filter(LeaderCommission.id == commission_id).with_for_update().first()
    if c is None:
        raise NotFoundException("Commission record not found")
    acct = db.get(LeaderAccount, c.leader_account_id)
    old = c.status
    if decision == "REJECT":
        reason = (reason or "").strip()
        if c.status not in ("CALCULATED", "APPROVED"):
            raise AppException(f"A {c.status} commission cannot be rejected.", 409, "BAD_STATE")
        if len(reason) < 10:
            raise AppException("A reason of at least 10 characters is required.", 422, "REASON_REQUIRED")
        c.status, c.reject_reason = "REJECTED", reason
        action = "LEADER_COMMISSION_REJECTED"
    else:
        _require_engine(db)
        b = db.get(PlotBooking, c.booking_id)
        if b is None or b.booking_status == "CANCELLED":
            raise AppException("The booking is cancelled; reject this commission.", 409, "BOOKING_CANCELLED")
        if decision == "APPROVE":
            if c.status != "CALCULATED":
                raise AppException(f"Only a CALCULATED commission can be approved (current: {c.status}).", 409, "BAD_STATE")
            if c.calculated_by == actor.id:
                raise ForbiddenException("A commission must be approved by a different Admin than the one who calculated it.")
            _leader_ready(db, acct)
            _hold(db, acct.id)
            c.status, c.approved_by, c.approved_at = "APPROVED", actor.id, now_utc()
            action = "LEADER_COMMISSION_APPROVED"
        elif decision == "PAY":
            if c.status != "APPROVED":
                raise AppException(f"Only an APPROVED commission can be paid (current: {c.status}).", 409, "BAD_STATE")
            ref = (reference or "").strip()
            if len(ref) < 3:
                raise AppException("The payout (bank) reference is required.", 422, "PAYOUT_REFERENCE_REQUIRED")
            _leader_ready(db, acct)
            _hold(db, acct.id)
            c.status, c.paid_by, c.paid_at, c.payout_reference = "PAID", actor.id, now_utc(), ref
            action = "LEADER_COMMISSION_PAID"
        else:
            raise AppException("Decision must be APPROVE, PAY or REJECT.", 422, "BAD_DECISION")
    log_audit_event(db, user_id=actor.id, action=action, entity_name=ENTITY_COMM, entity_id=c.id,
                    old_values={"status": old}, new_values={"status": c.status, "leader_id": str(acct.id), "net": _m(c.net_amount)},
                    ip_address=ip)
    if c.status in ("APPROVED", "PAID"):
        notification_service.create_notification(db, acct.user_id, f"Commission {c.status.lower()}",
                                                 f"INR {_m(c.net_amount)} (after TDS) is {c.status.lower()}.", "PAYMENT",
                                                 dedupe_key=f"leader-commission:{c.id}:{c.status}")
    db.commit()
    db.refresh(c)
    return _decorate(db, [c])[0]


def list_admin(db: Session, *, status: Optional[str], leader_id: Optional[UUID], page: int, page_size: int) -> Tuple[List[dict], int, dict]:
    q = db.query(LeaderCommission)
    if status:
        q = q.filter(LeaderCommission.status == status)
    if leader_id:
        q = q.filter(LeaderCommission.leader_account_id == leader_id)
    total = q.count()
    rows = q.order_by(LeaderCommission.created_at.desc(), LeaderCommission.id).offset((page - 1) * page_size).limit(page_size).all()
    by = {s: 0 for s in ("CALCULATED", "APPROVED", "PAID", "REJECTED")}
    for r in q.all():
        by[r.status] += 1
    return _decorate(db, rows), total, by


def leader_view(db: Session, acct: LeaderAccount) -> dict:
    rows = (db.query(LeaderCommission).filter(LeaderCommission.leader_account_id == acct.id)
            .order_by(LeaderCommission.created_at.desc()).limit(200).all())
    tot = {"calculated": Decimal("0"), "approved": Decimal("0"), "paid": Decimal("0")}
    for r in rows:
        if r.status == "CALCULATED":
            tot["calculated"] += r.net_amount
        elif r.status == "APPROVED":
            tot["approved"] += r.net_amount
        elif r.status == "PAID":
            tot["paid"] += r.net_amount
    st = engine_state(db)
    return {"engine_enabled": st["enabled"], "rate_percent": st["rate_percent"], "tds_percent": st["tds_percent"],
            "meeting_hold": meeting_service.latest_commission_meeting_hold(db, acct.id),
            "totals_net": {k: _m(v) for k, v in tot.items()}, "items": _decorate(db, rows)}


# ================================================================== land holdings
def land_out(h: LeaderLandHolding, *, holder_name: Optional[str] = None, plot: Optional[str] = None) -> dict:
    return {"id": str(h.id), "holder_type": h.holder_type, "holder_name": holder_name, "leader_id": str(h.leader_account_id),
            "land_record_id": str(h.land_record_id) if h.land_record_id else None, "plot_number": plot,
            "description": h.description, "area_sqft": _m(h.area_sqft) if h.area_sqft is not None else None, "amount": _m(h.amount),
            "reference_number": h.reference_number, "invested_on": h.invested_on.isoformat(), "status": h.status,
            "verified_at": _iso(h.verified_at), "cancel_reason": h.cancel_reason, "created_at": _iso(h.created_at)}


def _land_rows(db: Session, rows: List[LeaderLandHolding]) -> List[dict]:
    out = []
    for h in rows:
        u = db.get(User, h.holder_user_id)
        lr = db.get(LandRecord, h.land_record_id) if h.land_record_id else None
        out.append(land_out(h, holder_name=u.full_name if u else None, plot=lr.plot_number if lr else None))
    return out


def land_record(db: Session, actor: User, acct: LeaderAccount, *, member_registration_id: Optional[UUID], land_record_id: Optional[UUID],
                description: str, area_sqft, amount, reference_number: Optional[str], invested_on: date, ip: Optional[str]) -> dict:
    if member_registration_id:
        reg = db.query(MemberRegistration).filter(MemberRegistration.id == member_registration_id,
                                                  MemberRegistration.leader_account_id == acct.id,
                                                  MemberRegistration.status == "APPROVED").first()
        if reg is None or reg.user_id is None:
            raise AppException("The member must be an approved member of this Leader.", 422, "BAD_MEMBER")
        holder_type, holder_user = "MEMBER", reg.user_id
    else:
        holder_type, holder_user = "LEADER", acct.user_id
    amount = Decimal(str(amount)).quantize(TWO)
    if amount <= 0:
        raise AppException("The amount must be above zero.", 422, "BAD_AMOUNT")
    if invested_on > now_utc().date():
        raise AppException("The date cannot be in the future.", 422, "BAD_DATE")
    description = (description or "").strip()
    if len(description) < 3:
        raise AppException("A description of the land is required.", 422, "DESCRIPTION_REQUIRED")
    if land_record_id and db.get(LandRecord, land_record_id) is None:
        raise AppException("The chosen plot does not exist.", 422, "BAD_PLOT")
    h = LeaderLandHolding(holder_type=holder_type, holder_user_id=holder_user, leader_account_id=acct.id, land_record_id=land_record_id,
                          description=description, area_sqft=Decimal(str(area_sqft)).quantize(TWO) if area_sqft is not None else None,
                          amount=amount, reference_number=(reference_number or "").strip() or None, invested_on=invested_on,
                          recorded_by=actor.id)
    db.add(h)
    db.flush()
    log_audit_event(db, user_id=actor.id, action="LEADER_LAND_RECORDED", entity_name=ENTITY_LAND, entity_id=h.id,
                    new_values={"holder_type": holder_type, "leader_id": str(acct.id), "amount": _m(amount)}, ip_address=ip)
    db.commit()
    db.refresh(h)
    return _land_rows(db, [h])[0]


def land_decide(db: Session, actor: User, holding_id: UUID, decision: str, reason: Optional[str], ip: Optional[str]) -> dict:
    h = db.query(LeaderLandHolding).filter(LeaderLandHolding.id == holding_id).with_for_update().first()
    if h is None:
        raise NotFoundException("Land record not found")
    old = h.status
    if decision == "VERIFY":
        if h.status != "RECORDED":
            raise AppException(f"Only a RECORDED entry can be verified (current: {h.status}).", 409, "BAD_STATE")
        if h.recorded_by == actor.id:
            raise ForbiddenException("A land entry must be verified by a different Admin than the one who recorded it.")
        h.status, h.verified_by, h.verified_at = "VERIFIED", actor.id, now_utc()
        action = "LEADER_LAND_VERIFIED"
    elif decision == "CANCEL":
        reason = (reason or "").strip()
        if h.status == "CANCELLED":
            raise AppException("This entry is already cancelled.", 409, "BAD_STATE")
        if len(reason) < 10:
            raise AppException("A reason of at least 10 characters is required.", 422, "REASON_REQUIRED")
        h.status, h.cancel_reason = "CANCELLED", reason
        action = "LEADER_LAND_CANCELLED"
    else:
        raise AppException("Decision must be VERIFY or CANCEL.", 422, "BAD_DECISION")
    log_audit_event(db, user_id=actor.id, action=action, entity_name=ENTITY_LAND, entity_id=h.id,
                    old_values={"status": old}, new_values={"status": h.status}, ip_address=ip)
    db.commit()
    db.refresh(h)
    return _land_rows(db, [h])[0]


def land_for_admin(db: Session, leader_id: UUID) -> dict:
    rows = db.query(LeaderLandHolding).filter(LeaderLandHolding.leader_account_id == leader_id).order_by(LeaderLandHolding.created_at.desc()).all()
    return _land_summary(db, rows)


def _land_summary(db: Session, rows: List[LeaderLandHolding]) -> dict:
    verified = [r for r in rows if r.status == "VERIFIED"]
    return {"verified_total": _m(sum((r.amount for r in verified), Decimal("0"))),
            "verified_area_sqft": _m(sum((r.area_sqft or Decimal("0") for r in verified), Decimal("0"))),
            "items": _land_rows(db, rows)}


def land_for_leader(db: Session, acct: LeaderAccount) -> dict:
    """Leader sees VERIFIED entries for self and own approved members only - never unverified or cancelled ones."""
    rows = (db.query(LeaderLandHolding).filter(LeaderLandHolding.leader_account_id == acct.id, LeaderLandHolding.status == "VERIFIED")
            .order_by(LeaderLandHolding.invested_on.desc()).all())
    return _land_summary(db, rows)


def land_for_member(db: Session, user: User) -> dict:
    rows = (db.query(LeaderLandHolding).filter(LeaderLandHolding.holder_user_id == user.id, LeaderLandHolding.holder_type == "MEMBER",
                                               LeaderLandHolding.status == "VERIFIED").order_by(LeaderLandHolding.invested_on.desc()).all())
    return _land_summary(db, rows)
