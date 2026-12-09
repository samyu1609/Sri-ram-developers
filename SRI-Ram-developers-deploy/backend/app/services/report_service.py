"""Phase 22 part 2 - server-side report queries. Each report returns a ``ReportTable`` built from the SAME database
query the screens use, so nobody can export more than they can see.

Registry = who may export what (permission per report). Nothing here returns Aadhaar, PAN, bank, password, token or
file locations; mobile numbers are masked. There is NO unmasked mode in this phase (see PHASE_22_PART2_DECISIONS.md).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Callable, Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.auth import User
from backend.app.models.financial import Payment, PaymentRefundRequest
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.meeting import Meeting, MeetingAttendance, MeetingSession
from backend.app.models.system import AuditLog
from backend.app.services import report_render as rr
from backend.app.services.dashboard_service import DateRange, PAYMENT_COLLECTED, _in_range

PDF_MAX_ROWS = 2000
EXPORT_ACTION = "REPORT_EXPORTED"


@dataclass(frozen=True)
class ReportDef:
    name: str
    title: str
    permission: str
    builder: Callable[..., "rr.ReportTable"]
    count: Callable[..., int]


def row_cap(fmt: str) -> int:
    cap = settings.REPORT_EXPORT_MAX_ROWS
    return min(cap, PDF_MAX_ROWS) if fmt in ("pdf", "html") else cap


def check_cap(total: int, fmt: str) -> None:
    cap = row_cap(fmt)
    if total > cap:
        raise AppException(f"This report has {total} rows; the limit is {cap}. Narrow the date range"
                           + (" or use CSV/Excel." if fmt in ("pdf", "html") else "."), 413, "EXPORT_TOO_LARGE")


def check_rate(db: Session, user: User) -> None:
    since = datetime.now(timezone.utc) - timedelta(hours=1)
    n = db.query(func.count(AuditLog.id)).filter(AuditLog.user_id == user.id, AuditLog.action == EXPORT_ACTION,
                                                  AuditLog.created_at >= since).scalar() or 0
    if n >= settings.REPORT_EXPORT_PER_HOUR:
        raise AppException("Too many exports this hour. Please try again later.", 429, "EXPORT_RATE_LIMITED")


def _rng_filters(rng: DateRange) -> Dict[str, str]:
    return {"Period": f"{rng.date_from.strftime('%d-%m-%Y')} to {rng.date_to.strftime('%d-%m-%Y')} (IST)"}


# ------------------------------------------------------------------ 1. collections (Admin / Accounts)
def _collections_query(db: Session, rng: DateRange):
    return (db.query(Payment).filter(Payment.status.in_(PAYMENT_COLLECTED), Payment.verified_at.is_not(None),
                                     _in_range(Payment.verified_at, rng)))


def collections_count(db: Session, rng: DateRange, user: User) -> int:
    return _collections_query(db, rng).count()


def collections_report(db: Session, rng: DateRange, user: User) -> rr.ReportTable:
    q = _collections_query(db, rng)
    collected = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(
        Payment.status.in_(PAYMENT_COLLECTED), Payment.verified_at.is_not(None), _in_range(Payment.verified_at, rng)).scalar()
    refunds = db.query(func.coalesce(func.sum(PaymentRefundRequest.amount), 0)).filter(
        PaymentRefundRequest.status == "APPROVED", _in_range(PaymentRefundRequest.decided_at, rng)).scalar()
    collected, refunds = Decimal(str(collected)), Decimal(str(refunds))
    rows: List[List] = []
    for p in q.order_by(Payment.verified_at, Payment.id).all():
        booking: Optional[PlotBooking] = p.booking
        rows.append([p.receipt_number or "", rr.ist_text(p.verified_at, False), booking.booking_number if booking else "",
                     p.user.full_name if p.user else "", rr.mask_mobile(p.user.phone if p.user else None),
                     p.payment_stage, p.payment_method, rr.inr(p.amount), p.status])
    return rr.ReportTable(
        title="Collections and refunds", filters=_rng_filters(rng),
        headers=["Receipt no.", "Verified on", "Booking", "Member", "Mobile (masked)", "Stage", "Method", "Amount (INR)", "Status"],
        rows=rows, totals=[["Verified collections (INR)", rr.inr(collected)], ["Approved refunds in period (INR)", rr.inr(refunds)],
                           ["Net (INR)", rr.inr(collected - refunds)]],
        notes=["A payment that was verified and later refunded is counted as collected; the refund is deducted by its own approval date."],
        generated_at=datetime.now(timezone.utc))


# ------------------------------------------------------------------ 2. member's own ledger
def _ledger_query(db: Session, rng: DateRange, user: User):
    return db.query(Payment).filter(Payment.user_id == user.id, _in_range(Payment.created_at, rng))       # own rows ONLY


def ledger_count(db: Session, rng: DateRange, user: User) -> int:
    return _ledger_query(db, rng, user).count()


def ledger_report(db: Session, rng: DateRange, user: User) -> rr.ReportTable:
    rows: List[List] = []
    total = Decimal("0")
    for p in _ledger_query(db, rng, user).order_by(Payment.created_at, Payment.id).all():
        counted = p.status in PAYMENT_COLLECTED
        total += Decimal(str(p.amount)) if counted else Decimal("0")
        rows.append([rr.ist_text(p.payment_date or p.created_at, False), p.booking.booking_number if p.booking else "", p.payment_stage,
                     p.payment_method, rr.inr(p.amount), p.status, p.transaction_reference,
                     p.receipt_number if counted else ""])             # receipt number only after verification
    return rr.ReportTable(
        title="My payment ledger", filters={**_rng_filters(rng), "Member": user.full_name},
        headers=["Date", "Booking", "Stage", "Method", "Amount (INR)", "Status", "Reference", "Receipt no."], rows=rows,
        totals=[["Verified payments (INR)", rr.inr(total)]], generated_at=datetime.now(timezone.utc))


# ------------------------------------------------------------------ 3. meeting attendance (Admin)
def _attendance_query(db: Session, rng: DateRange):
    return (db.query(MeetingAttendance, MeetingSession, Meeting, LeaderAccount)
            .join(MeetingSession, MeetingSession.id == MeetingAttendance.session_id)
            .join(Meeting, Meeting.id == MeetingSession.meeting_id)
            .join(LeaderAccount, LeaderAccount.id == MeetingAttendance.leader_account_id)
            .filter(_in_range(MeetingSession.starts_at, rng)))


def attendance_count(db: Session, rng: DateRange, user: User) -> int:
    return _attendance_query(db, rng).count()


def attendance_report(db: Session, rng: DateRange, user: User) -> rr.ReportTable:
    rows: List[List] = []
    counts = {"PRESENT": 0, "ABSENT": 0, "EXCUSED": 0}
    for a, s, m, acct in _attendance_query(db, rng).order_by(MeetingSession.starts_at, Meeting.title, LeaderAccount.login_id).all():
        counts[a.status] += 1
        rows.append([rr.ist_text(s.starts_at), m.title, acct.login_id, acct.user.full_name if acct.user else "", a.status,
                     a.followup_status if a.status == "ABSENT" else ""])
    return rr.ReportTable(
        title="Meeting attendance", filters=_rng_filters(rng),
        headers=["Session (IST)", "Meeting", "Leader ID", "Leader", "Attendance", "Absence follow-up"], rows=rows,
        totals=[["Present", counts["PRESENT"]], ["Absent", counts["ABSENT"]], ["Excused", counts["EXCUSED"]]],
        notes=["Attendance does not alter account status or financial records directly. A latest ABSENT mark holds brokerage approval/payment until a later PRESENT or EXCUSED mark."],
        generated_at=datetime.now(timezone.utc))


REPORTS: Dict[str, ReportDef] = {
    "collections": ReportDef("collections", "Collections and refunds", "reports:export_collections", collections_report, collections_count),
    "member-ledger": ReportDef("member-ledger", "My payment ledger", "reports:export_member_ledger", ledger_report, ledger_count),
    "meeting-attendance": ReportDef("meeting-attendance", "Meeting attendance", "reports:export_meetings", attendance_report, attendance_count),
}
