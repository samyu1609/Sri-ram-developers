"""Phase 22 - role dashboards: every number is a SQL aggregate over real rows (no mock data, no hard-coded figures).

Rules
  * One function per role. Each returns ONLY what that role may see; the caller (endpoint) has already checked the role.
  * Scope comes from the authenticated user (own Leader account / own user id / own assignments). No id is ever taken
    from the client, so a client cannot widen what it sees.
  * Date range: calendar days in India Standard Time (UTC+05:30), ``date_to`` inclusive. Default = the last 30 days.
    Range-based KPIs (enquiries, visits, bookings, collections, refunds, charts) honour it; "queue" KPIs
    (pending registrations / KYC / payment verification) are always "right now" because a backlog has no date.
  * Money is summed in the database and returned as 2-decimal STRINGS (never floats).
  * Nothing here returns Aadhaar, PAN, bank, password, token or file-location data. Mobile numbers are masked.
"""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Dict, Iterable, List, Optional

from sqlalchemy import and_, func, literal, or_, select
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.auth import User
from backend.app.models.construction import ConstructionProject
from backend.app.models.document_record import DocumentRecord
from backend.app.models.enquiry import Enquiry
from backend.app.models.financial import Payment, PaymentRefundRequest
from backend.app.models.land import LandRecord, LayoutProject
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.models.membership import BuyerProfile
from backend.app.models.site_visit import SiteVisit
from backend.app.models.soil import EstateAddonProject, SoilTestRequest
from backend.app.models.system import AuditLog, Notification
from backend.app.schemas.member_onboarding import mask_mobile
from backend.app.services import meeting_service, notification_service
from backend.app.services import portfolio_service as ps

IST = timezone(timedelta(hours=5, minutes=30))
MAX_RANGE_DAYS = 366
DEFAULT_RANGE_DAYS = 30
LIST_LIMIT = 10

PAYMENT_COLLECTED = ("VERIFIED", "REFUNDED")          # a payment that was verified and later refunded WAS collected
OPEN_ENQUIRY = ("NEW", "CONTACTED", "SITE_VISIT_SCHEDULED")
OPEN_VISIT = ("SCHEDULED", "CONFIRMED")
PLOT_STATUSES = ("AVAILABLE", "BLOCKED", "BOOKED", "REGISTERED")
BOOKING_STATUSES = ("BLOCKED", "BOOKED", "AGREEMENT_SIGNED", "REGISTERED", "CANCELLED")

# "Audit alerts": audit actions that deserve a human look. Severity is fixed here so the rule is explicit and testable.
AUDIT_ALERT_RULES: Dict[str, str] = {
    "LOGIN_FAILED": "LOW",
    "REFRESH_REUSE_DETECTED": "HIGH",
    "MEMBER_SENSITIVE_DATA_REVEALED": "HIGH",
    "CUSTOMER_REASSIGNED": "MEDIUM",
    "MEMBER_REGISTRATION_REJECTED": "MEDIUM",
    "REFUND_REQUESTED": "MEDIUM",
    "BROKERAGE_PAYOUT": "MEDIUM",
    "COMPANY_BANK_UPDATED": "HIGH",
    "COMPANY_BANK_ADDED": "HIGH",
    "UPDATE_ROLE": "HIGH",
    "PORTFOLIO_EXPORTED": "LOW",
    "LEADER_REGISTER_EXPORTED": "LOW",
    "REPORT_EXPORTED": "LOW",
    "MEETING_CANCELLED": "LOW",
}


# ------------------------------------------------------------------ date range
@dataclass(frozen=True)
class DateRange:
    date_from: date
    date_to: date                       # inclusive

    @property
    def start(self) -> datetime:        # inclusive, UTC instant of 00:00 IST on date_from
        return datetime.combine(self.date_from, time.min, tzinfo=IST).astimezone(timezone.utc)

    @property
    def end(self) -> datetime:          # exclusive, UTC instant of 00:00 IST the day after date_to
        return datetime.combine(self.date_to + timedelta(days=1), time.min, tzinfo=IST).astimezone(timezone.utc)

    def as_dict(self) -> dict:
        return {"date_from": self.date_from.isoformat(), "date_to": self.date_to.isoformat(),
                "days": (self.date_to - self.date_from).days + 1, "timezone": "Asia/Kolkata"}


def today_ist() -> date:
    return datetime.now(IST).date()


def resolve_range(date_from: Optional[date], date_to: Optional[date]) -> DateRange:
    """Validate and default the range. Bad input is a 422, never silently "fixed"."""
    end = date_to or today_ist()
    start = date_from or (end - timedelta(days=DEFAULT_RANGE_DAYS - 1))
    if start > end:
        raise AppException("date_from must not be after date_to", 422, "BAD_DATE_RANGE")
    if (end - start).days + 1 > MAX_RANGE_DAYS:
        raise AppException(f"The date range may not exceed {MAX_RANGE_DAYS} days", 422, "DATE_RANGE_TOO_LONG")
    return DateRange(start, end)


def _in_range(col, rng: DateRange):
    return and_(col >= rng.start, col < rng.end)


# ------------------------------------------------------------------ small helpers
def _money(v) -> str:
    return str((Decimal(str(v)) if v is not None else Decimal("0")).quantize(Decimal("0.01")))


def _by(db: Session, status_col, *conds, keys: Optional[Iterable[str]] = None) -> Dict[str, int]:
    """COUNT(*) grouped by one column. Zero-filled for ``keys`` so the front end can chart without guessing."""
    q = db.query(status_col, func.count()).filter(*conds).group_by(status_col)
    out = {k: 0 for k in (keys or [])}
    for k, n in q.all():
        out[k] = int(n)
    return out


def _count(db: Session, col, *conds) -> int:
    return int(db.query(func.count(col)).filter(*conds).scalar() or 0)


def _iso(dt: Optional[datetime]) -> Optional[str]:
    return dt.isoformat() if dt else None


def _day_ist(dt: datetime) -> date:
    if dt.tzinfo is None:               # SQLite hands back naive UTC
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).date()


def _series_by_day(rows: Iterable[tuple], rng: DateRange) -> List[dict]:
    """rows = (datetime, amount|None). Zero-filled for every day in the range, so a chart has no gaps."""
    amount: Dict[date, Decimal] = defaultdict(Decimal)
    count: Dict[date, int] = defaultdict(int)
    for when, amt in rows:
        if when is None:
            continue
        d = _day_ist(when)
        count[d] += 1
        amount[d] += Decimal(str(amt or 0))
    out, d = [], rng.date_from
    while d <= rng.date_to:
        out.append({"date": d.isoformat(), "count": count[d], "amount": _money(amount[d])})
        d += timedelta(days=1)
    return out


def notifications_block(db: Session, user: User) -> dict:
    rows = (db.query(Notification).filter(Notification.user_id == user.id)
            .order_by(Notification.created_at.desc(), Notification.id).limit(5).all())
    return {"unread_count": notification_service.unread_count(db, user.id),
            "latest": [notification_service.notification_out(r) for r in rows]}


# Phase 22 part 2: Leader meetings and the Leader's own exportable report are now real (see meeting_service / reports endpoint).
LEADER_REPORTS = {"available": True, "items": [
    {"name": "My customer portfolio", "path": "/api/v1/leader/portfolio/export", "formats": ["csv", "xlsx", "pdf"], "masked": True}]}


# ================================================================== ADMIN
def admin_dashboard(db: Session, rng: DateRange, *, leader_page: int, leader_page_size: int,
                    leader_q: Optional[str], leader_status: Optional[str]) -> dict:
    base = ps.admin_summary(db)
    leaders_active = _count(db, LeaderAccount.id, LeaderAccount.status == "ACTIVE")
    cust_by_status = base["customers_by_status"]

    in_range_regs = _by(db, MemberRegistration.status, _in_range(MemberRegistration.created_at, rng),
                        keys=ps.ALL_STATUSES)
    pending_buyer_kyc = _count(db, BuyerProfile.id, BuyerProfile.kyc_status.in_(("PENDING", "UNDER_REVIEW")))
    pending_docs = _count(db, DocumentRecord.id, DocumentRecord.buyer_id.is_not(None),
                          DocumentRecord.verification_status == "PENDING")

    enq = _by(db, Enquiry.status, _in_range(Enquiry.created_at, rng), keys=("NEW", "CONTACTED", "SITE_VISIT_SCHEDULED", "CONVERTED", "CLOSED"))
    visits = _by(db, SiteVisit.status, _in_range(SiteVisit.scheduled_datetime, rng),
                 keys=("SCHEDULED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"))
    bookings = _by(db, PlotBooking.booking_status, _in_range(PlotBooking.booking_date, rng), keys=BOOKING_STATUSES)

    # ---- money
    pend_n, pend_amt = db.query(func.count(Payment.id), func.coalesce(func.sum(Payment.amount), 0)).filter(
        Payment.status == "PENDING").one()
    coll_rows = db.query(Payment.verified_at, Payment.amount).filter(
        Payment.status.in_(PAYMENT_COLLECTED), Payment.verified_at.is_not(None), _in_range(Payment.verified_at, rng)).all()
    collections_series = _series_by_day(coll_rows, rng)
    collected = sum((Decimal(str(a)) for _, a in coll_rows), Decimal("0"))
    ref_rows = db.query(PaymentRefundRequest.decided_at, PaymentRefundRequest.amount).filter(
        PaymentRefundRequest.status == "APPROVED", _in_range(PaymentRefundRequest.decided_at, rng)).all()
    refunds_series = _series_by_day(ref_rows, rng)
    refunded = sum((Decimal(str(a)) for _, a in ref_rows), Decimal("0"))
    refund_pending = _count(db, PaymentRefundRequest.id, PaymentRefundRequest.status == "PENDING")

    # ---- plots
    plots = _by(db, LandRecord.status, keys=PLOT_STATUSES)
    per_project: Dict[str, Dict[str, int]] = {}
    for name, st, n in (db.query(LayoutProject.name, LandRecord.status, func.count(LandRecord.id))
                        .join(LayoutProject, LayoutProject.id == LandRecord.layout_project_id)
                        .group_by(LayoutProject.name, LandRecord.status).order_by(LayoutProject.name).all()):
        per_project.setdefault(name, {s: 0 for s in PLOT_STATUSES})[st] = int(n)

    # ---- audit
    actor = {}
    recent = db.query(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id).limit(LIST_LIMIT).all()
    uids = {a.user_id for a in recent if a.user_id}
    if uids:
        actor = {u.id: u.full_name for u in db.query(User).filter(User.id.in_(uids)).all()}
    alert_q = db.query(AuditLog).filter(AuditLog.action.in_(list(AUDIT_ALERT_RULES)), _in_range(AuditLog.created_at, rng))
    alert_counts = {a: int(n) for a, n in db.query(AuditLog.action, func.count(AuditLog.id)).filter(
        AuditLog.action.in_(list(AUDIT_ALERT_RULES)), _in_range(AuditLog.created_at, rng)).group_by(AuditLog.action).all()}
    latest_alerts = alert_q.order_by(AuditLog.created_at.desc(), AuditLog.id).limit(LIST_LIMIT).all()

    def audit_row(a: AuditLog) -> dict:     # action / entity / actor / time only: old & new values can hold personal data
        return {"id": str(a.id), "action": a.action, "entity": a.entity_name, "actor": actor.get(a.user_id),
                "at": _iso(a.created_at), "severity": AUDIT_ALERT_RULES.get(a.action)}

    leaders, total_leaders = ps.admin_leaders(db, page=leader_page, page_size=leader_page_size, q=leader_q, status=leader_status)
    return {
        "range": rng.as_dict(),
        "kpis": {
            "total_leaders": base["total_leaders"], "active_leaders": leaders_active,
            "leaders_at_capacity": base["leaders_at_capacity"], "capacity_limit": base["capacity_limit"],
            "assigned_customers": base["assigned_customers"],
            "pending_registrations": cust_by_status.get("PENDING_APPROVAL", 0),
            "pending_leader_kyc": _count(db, LeaderAccount.id, LeaderAccount.kyc_status == "PENDING"),
            "pending_buyer_kyc": pending_buyer_kyc, "pending_documents": pending_docs,
            "pending_payment_verification": {"count": int(pend_n), "amount": _money(pend_amt)},
            "verified_collections": _money(collected), "refunds_approved": _money(refunded),
            "net_collections": _money(collected - refunded), "refunds_awaiting_approval": refund_pending,
            "enquiries_in_range": sum(enq.values()), "site_visits_in_range": sum(visits.values()),
            "bookings_in_range": sum(bookings.values()),
            "plots_total": sum(plots.values()), "plots_available": plots["AVAILABLE"],
        },
        "breakdowns": {"leaders_by_status": base["leaders_by_status"], "customers_by_status": cust_by_status,
                       "registrations_in_range": in_range_regs, "enquiries": enq, "site_visits": visits,
                       "bookings": bookings, "plots": plots},
        "plot_availability_by_project": [{"project": k, **v, "total": sum(v.values())} for k, v in per_project.items()],
        "charts": {"collections_by_day": collections_series, "refunds_by_day": refunds_series,
                   "registrations_by_status": in_range_regs, "bookings_by_status": bookings, "plot_availability": plots},
        "recent_activity": [audit_row(a) for a in recent],
        "audit_alerts": {"rules": AUDIT_ALERT_RULES, "counts": alert_counts, "total": sum(alert_counts.values()),
                         "latest": [audit_row(a) for a in latest_alerts]},
        "leader_portfolio": {"items": leaders, "meta": {
            "page": leader_page, "page_size": leader_page_size, "total": total_leaders,
            "total_pages": max((total_leaders + leader_page_size - 1) // leader_page_size, 1)}},
        "notifications": None,       # filled by the endpoint (needs the caller)
    }


# ================================================================== LEADER
def _own_contact_filters(db: Session, acct: LeaderAccount):
    """Enquiries / visits are matched ONLY on contact details the customer verified by OTP (same rule as Phase 20)."""
    mob = select(MemberRegistration.mobile).where(MemberRegistration.leader_account_id == acct.id,
                                                  MemberRegistration.mobile_verified_at.is_not(None))
    mob10 = select(func.substr(MemberRegistration.mobile, 4)).where(
        MemberRegistration.leader_account_id == acct.id, MemberRegistration.mobile_verified_at.is_not(None))
    mail = select(MemberRegistration.email).where(MemberRegistration.leader_account_id == acct.id,
                                                  MemberRegistration.email_verified_at.is_not(None))
    enq = or_(Enquiry.prospect_phone.in_(mob), Enquiry.prospect_phone.in_(mob10), func.lower(Enquiry.prospect_email).in_(mail))
    vis = or_(SiteVisit.customer_phone.in_(mob), SiteVisit.customer_phone.in_(mob10),
              func.lower(SiteVisit.customer_email).in_(mail), SiteVisit.user_id.in_(ps.owned_user_ids(db, acct.id)))
    return enq, vis


def _leader_network(db: Session, acct: LeaderAccount) -> dict:
    """Binary placement analytics for ONE Leader (scope = the caller's own account, never a client id).

    Only APPROVED registrations occupy a tree slot. ``levels`` has one row per tree level (1..7) with its slot
    count (2 ** level) so the UI can draw how full each level is; ``direct`` are the two first-level slots.
    """
    base = (MemberRegistration.leader_account_id == acct.id, MemberRegistration.status == "APPROVED")
    per_level = {lv: 0 for lv in range(1, 8)}
    for lv, n in db.query(MemberRegistration.tree_level, func.count()).filter(*base).group_by(MemberRegistration.tree_level).all():
        if lv in per_level:
            per_level[int(lv)] = int(n)
    sides = {"LEFT": 0, "RIGHT": 0}
    for side, n in (db.query(MemberRegistration.placement_side, func.count())
                    .filter(*base, MemberRegistration.parent_registration_id.is_(None)).group_by(MemberRegistration.placement_side).all()):
        if side in sides:
            sides[side] = int(n)
    levels = [{"level": lv, "filled": per_level[lv], "slots": 2 ** lv} for lv in range(1, 8)]
    placed = sum(per_level.values())
    deepest = max((lv for lv, n in per_level.items() if n), default=0)
    return {"placed_members": placed, "deepest_level": deepest, "levels": levels,
            "direct": {"left": sides["LEFT"], "right": sides["RIGHT"], "filled": sides["LEFT"] + sides["RIGHT"], "slots": 2}}


def _leader_collections(db: Session, acct: LeaderAccount, rng: DateRange) -> dict:
    """Payments made by this Leader's OWN members (Phase 20 ownership rule), summed in SQL; money as strings."""
    uids = ps.owned_user_ids(db, acct.id)
    own = Payment.user_id.in_(uids)
    by = _by(db, Payment.status, own, keys=("PENDING", "VERIFIED", "REJECTED", "REFUNDED"))
    collected = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(own, Payment.status.in_(PAYMENT_COLLECTED)).scalar()
    in_range = db.query(Payment.created_at, Payment.amount).filter(own, Payment.status.in_(PAYMENT_COLLECTED),
                                                                    _in_range(Payment.created_at, rng)).all()
    paying = db.query(func.count(func.distinct(Payment.user_id))).filter(own, Payment.status.in_(PAYMENT_COLLECTED)).scalar() or 0
    return {"by_status": by, "collected_total": _money(collected), "paying_members": int(paying),
            "series": _series_by_day(in_range, rng)}


def leader_dashboard(db: Session, user: User, acct: LeaderAccount, rng: DateRange, *, can_read_own_bookings: bool) -> dict:
    profile = ps.leader_profile(db, acct)
    by = profile["counts"]["by_status"]
    kyc = {}
    for st, n in by.items():
        kyc[ps.KYC_OF_STATUS[st]] = kyc.get(ps.KYC_OF_STATUS[st], 0) + n
    enq_f, vis_f = _own_contact_filters(db, acct)
    enq = _by(db, Enquiry.status, enq_f, _in_range(Enquiry.created_at, rng), keys=("NEW", "CONTACTED", "SITE_VISIT_SCHEDULED", "CONVERTED", "CLOSED"))
    visits = _by(db, SiteVisit.status, vis_f, _in_range(SiteVisit.scheduled_datetime, rng),
                 keys=("SCHEDULED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"))
    upcoming = (db.query(SiteVisit).filter(vis_f, SiteVisit.status.in_(OPEN_VISIT),
                                           SiteVisit.scheduled_datetime >= datetime.now(timezone.utc))
                .order_by(SiteVisit.scheduled_datetime).limit(5).all())
    regs_in_range = _by(db, MemberRegistration.status, MemberRegistration.leader_account_id == acct.id,
                        _in_range(MemberRegistration.created_at, rng), keys=ps.ALL_STATUSES)
    network = _leader_network(db, acct)
    collections = _leader_collections(db, acct, rng)
    reg_series = _series_by_day(
        db.query(MemberRegistration.created_at, literal(0)).filter(MemberRegistration.leader_account_id == acct.id,
                                                             _in_range(MemberRegistration.created_at, rng)).all(), rng)
    own_bookings: dict = {"authorized": can_read_own_bookings}
    if can_read_own_bookings:
        q = db.query(PlotBooking).filter(PlotBooking.buyer_user_id == user.id)
        own_bookings.update(
            by_status=_by(db, PlotBooking.booking_status, PlotBooking.buyer_user_id == user.id, keys=BOOKING_STATUSES),
            latest=[{"id": str(b.id), "booking_number": b.booking_number, "status": b.booking_status,
                     "plot_number": b.plot.plot_number if b.plot else None, "booking_date": _iso(b.booking_date)}
                    for b in q.order_by(PlotBooking.booking_date.desc()).limit(5).all()])
    return {
        "range": rng.as_dict(),
        "profile": {k: profile[k] for k in ("login_id", "reference_id", "full_name", "status", "kyc_status", "business_name", "city")},
        "capacity": {"assigned_customers": profile["counts"]["assigned_customers"], "capacity_limit": profile["counts"]["capacity_limit"],
                     "available_capacity": profile["counts"]["available_capacity"],
                     "label": f"{profile['counts']['assigned_customers']} / {profile['counts']['capacity_limit']}"},
        "kpis": {"assigned_customers": profile["counts"]["assigned_customers"],
                 "pending_registrations": by.get("PENDING_APPROVAL", 0) + by.get("DRAFT", 0),
                 "pending_kyc": kyc.get("UNDER_REVIEW", 0), "kyc_verified": kyc.get("VERIFIED", 0),
                 "enquiries_in_range": sum(enq.values()), "site_visits_in_range": sum(visits.values()),
                 "customer_bookings": profile["activity"]["bookings"]},
        "registrations": {"by_status": by, "by_kyc_status": kyc, "registered_in_range": regs_in_range},
        "enquiries": enq, "site_visits": {"by_status": visits, "upcoming": [
            {"id": str(v.id), "project": v.project_name, "status": v.status, "scheduled_at": _iso(v.scheduled_datetime),
             "customer_phone_masked": mask_mobile(v.customer_phone)} for v in upcoming]},
        "customer_activity": profile["activity"],
        "own_bookings": own_bookings,
        "network": network, "collections": collections,
        "charts": {"registrations_by_status": regs_in_range, "enquiries_by_status": enq, "site_visits_by_status": visits,
                   "registrations_by_day": reg_series, "collections_by_day": collections["series"]},
        "meetings": meeting_service.leader_meetings(db, acct), "reports": LEADER_REPORTS,
        "notifications": notifications_block(db, user),
    }


# ================================================================== MEMBER
def member_dashboard(db: Session, user: User, rng: DateRange) -> dict:
    reg = db.query(MemberRegistration).filter(MemberRegistration.user_id == user.id).first()
    bp = db.query(BuyerProfile).filter(BuyerProfile.user_id == user.id).first()
    leader = db.get(LeaderAccount, reg.leader_account_id) if reg else None

    b_q = db.query(PlotBooking).filter(PlotBooking.buyer_user_id == user.id)
    b_by = _by(db, PlotBooking.booking_status, PlotBooking.buyer_user_id == user.id, keys=BOOKING_STATUSES)
    live = PlotBooking.booking_status != "CANCELLED"
    agreed, paid, pending = db.query(
        func.coalesce(func.sum(PlotBooking.agreed_total_price), 0), func.coalesce(func.sum(PlotBooking.total_paid_amount), 0),
        func.coalesce(func.sum(PlotBooking.pending_balance), 0)).filter(PlotBooking.buyer_user_id == user.id, live).one()

    own_pay = Payment.user_id == user.id
    pay_by = _by(db, Payment.status, own_pay, keys=("PENDING", "VERIFIED", "REJECTED", "REFUNDED"))
    ledger = (db.query(Payment).filter(own_pay, _in_range(Payment.created_at, rng))
              .order_by(Payment.created_at.desc(), Payment.id).limit(LIST_LIMIT).all())

    paid_series = _series_by_day(
        db.query(Payment.created_at, Payment.amount).filter(own_pay, Payment.status.in_(PAYMENT_COLLECTED),
                                                            _in_range(Payment.created_at, rng)).all(), rng)

    docs = {k: 0 for k in ("PENDING", "VERIFIED", "REJECTED")}
    if bp is not None:
        docs.update(_by(db, DocumentRecord.verification_status, DocumentRecord.buyer_id == bp.id))
    visits = _by(db, SiteVisit.status, SiteVisit.user_id == user.id, keys=("SCHEDULED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"))
    next_visits = (db.query(SiteVisit).filter(SiteVisit.user_id == user.id, SiteVisit.status.in_(OPEN_VISIT),
                                              SiteVisit.scheduled_datetime >= datetime.now(timezone.utc))
                   .order_by(SiteVisit.scheduled_datetime).limit(5).all())
    soil = _by(db, SoilTestRequest.status, SoilTestRequest.user_id == user.id)
    addon = _by(db, EstateAddonProject.milestone_status, EstateAddonProject.buyer_user_id == user.id)
    cons = {}
    if bp is not None:
        cons = _by(db, ConstructionProject.status, ConstructionProject.buyer_id == bp.id)
    return {
        "range": rng.as_dict(),
        "profile": {"full_name": user.full_name, "member_login_id": getattr(user, "login_id", None),
                    "registration_status": reg.status if reg else None,
                    "kyc_status": bp.kyc_status if bp else (ps.KYC_OF_STATUS.get(reg.status) if reg else None),
                    "profile_status": bp.profile_status if bp else None,
                    "leader": {"full_name": leader.user.full_name, "reference_id": leader.reference_id} if leader and leader.user else None},
        "kpis": {"bookings": sum(b_by.values()), "active_bookings": sum(v for k, v in b_by.items() if k != "CANCELLED"),
                 "agreed_total": _money(agreed), "paid_total": _money(paid), "pending_balance": _money(pending),
                 "payments_pending_verification": pay_by["PENDING"], "receipts_issued": pay_by["VERIFIED"] + pay_by["REFUNDED"],
                 "documents_pending": docs["PENDING"], "unread_notifications": notification_service.unread_count(db, user.id)},
        "bookings": {"by_status": b_by, "latest": [
            {"id": str(b.id), "booking_number": b.booking_number, "status": b.booking_status,
             "plot_number": b.plot.plot_number if b.plot else None, "agreed_total_price": _money(b.agreed_total_price),
             "total_paid_amount": _money(b.total_paid_amount), "pending_balance": _money(b.pending_balance)}
            for b in b_q.order_by(PlotBooking.booking_date.desc()).limit(5).all()]},
        "payments": {"by_status": pay_by, "ledger": [
            {"id": str(p.id), "date": _iso(p.payment_date or p.created_at), "stage": p.payment_stage, "amount": _money(p.amount),
             "method": p.payment_method, "status": p.status, "reference": p.transaction_reference,
             "receipt_number": p.receipt_number if p.status in PAYMENT_COLLECTED else None} for p in ledger]},
        "documents": {"by_status": docs},
        "site_visits": {"by_status": visits, "upcoming": [
            {"id": str(v.id), "project": v.project_name, "status": v.status, "scheduled_at": _iso(v.scheduled_datetime)} for v in next_visits]},
        "service_requests": {"soil_tests": soil, "estate_addons": addon, "construction": cons,
                             "total": sum(soil.values()) + sum(addon.values()) + sum(cons.values())},
        "charts": {"payments_by_status": pay_by, "bookings_by_status": b_by, "payments_by_day": paid_series},
        "notifications": notifications_block(db, user),
    }


# ================================================================== STAFF
def staff_dashboard(db: Session, user: User, rng: DateRange, *, perms: Dict[str, bool]) -> dict:
    """``perms`` = which optional queues the caller is authorised for. A queue the caller may not see is reported as
    ``{"authorized": false}`` and its data is never queried."""
    me_enq = Enquiry.assigned_staff_id == user.id
    me_vis = SiteVisit.assigned_staff_id == user.id
    now = datetime.now(timezone.utc)
    day = DateRange(today_ist(), today_ist())

    enq = _by(db, Enquiry.status, me_enq, keys=("NEW", "CONTACTED", "SITE_VISIT_SCHEDULED", "CONVERTED", "CLOSED"))
    follow_ups = (db.query(Enquiry).filter(me_enq, Enquiry.status.in_(OPEN_ENQUIRY))
                  .order_by(Enquiry.updated_at, Enquiry.id).limit(LIST_LIMIT).all())      # longest-waiting first
    visits = _by(db, SiteVisit.status, me_vis, _in_range(SiteVisit.scheduled_datetime, rng),
                 keys=("SCHEDULED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"))
    next_visits = (db.query(SiteVisit).filter(me_vis, SiteVisit.status.in_(OPEN_VISIT), SiteVisit.scheduled_datetime >= now)
                   .order_by(SiteVisit.scheduled_datetime).limit(LIST_LIMIT).all())

    out: dict = {
        "range": rng.as_dict(),
        "assigned_enquiries": {"by_status": enq, "open": sum(enq[k] for k in OPEN_ENQUIRY), "follow_ups": [
            {"id": str(e.id), "name": e.prospect_name, "phone_masked": mask_mobile(e.prospect_phone), "project": e.interested_project,
             "status": e.status, "waiting_since": _iso(e.updated_at)} for e in follow_ups]},
        "site_visits": {"by_status": visits, "upcoming": [
            {"id": str(v.id), "customer": v.customer_name, "phone_masked": mask_mobile(v.customer_phone), "project": v.project_name,
             "status": v.status, "scheduled_at": _iso(v.scheduled_datetime)} for v in next_visits]},
    }

    # ---- registration support queue (read-only list of applications waiting for Admin; no identity / bank data)
    if perms.get("buyers_read"):
        waiting = (db.query(MemberRegistration).filter(MemberRegistration.status == "PENDING_APPROVAL")
                   .order_by(MemberRegistration.submitted_at, MemberRegistration.id).limit(LIST_LIMIT).all())
        out["registration_queue"] = {"authorized": True, "waiting": _count(db, MemberRegistration.id, MemberRegistration.status == "PENDING_APPROVAL"),
                                     "oldest": [{"id": str(r.id), "full_name": r.full_name, "mobile_masked": mask_mobile(r.mobile),
                                                 "submitted_at": _iso(r.submitted_at)} for r in waiting]}
    else:
        out["registration_queue"] = {"authorized": False}

    # ---- KYC / document tasks, limited to buyers assigned to this staff member
    if perms.get("documents_read"):
        mine = select(BuyerProfile.id).where(BuyerProfile.assigned_staff_id == user.id)
        out["document_tasks"] = {"authorized": True, "assigned_buyers": _count(db, BuyerProfile.id, BuyerProfile.assigned_staff_id == user.id),
                                 "buyer_kyc_pending": _count(db, BuyerProfile.id, BuyerProfile.assigned_staff_id == user.id,
                                                             BuyerProfile.kyc_status.in_(("PENDING", "UNDER_REVIEW"))),
                                 "documents_by_status": _by(db, DocumentRecord.verification_status, DocumentRecord.buyer_id.in_(mine),
                                                            keys=("PENDING", "VERIFIED", "REJECTED"))}
    else:
        out["document_tasks"] = {"authorized": False}

    # ---- booking support: bookings this person created / owns, or whose buyer is assigned to them
    if perms.get("bookings_read"):
        mine = select(BuyerProfile.id).where(BuyerProfile.assigned_staff_id == user.id)
        scope = or_(PlotBooking.sales_exec_id == user.id, PlotBooking.buyer_id.in_(mine))
        out["booking_support"] = {"authorized": True, "by_status": _by(db, PlotBooking.booking_status, scope, keys=BOOKING_STATUSES),
                                  "in_range": _count(db, PlotBooking.id, scope, _in_range(PlotBooking.booking_date, rng)),
                                  "blocked_expiring_soon": _count(db, PlotBooking.id, scope, PlotBooking.booking_status == "BLOCKED",
                                                                  PlotBooking.blocked_until.is_not(None),
                                                                  PlotBooking.blocked_until <= now + timedelta(hours=24))}
    else:
        out["booking_support"] = {"authorized": False}

    # ---- payment verification queue: ONLY with the explicit payments:verify permission
    if perms.get("payments_verify"):
        n, amt = db.query(func.count(Payment.id), func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "PENDING").one()
        oldest = db.query(Payment).filter(Payment.status == "PENDING").order_by(Payment.created_at, Payment.id).limit(LIST_LIMIT).all()
        out["payment_verification_queue"] = {"authorized": True, "pending": int(n), "pending_amount": _money(amt), "oldest": [
            {"id": str(p.id), "reference": p.transaction_reference, "stage": p.payment_stage, "method": p.payment_method,
             "amount": _money(p.amount), "submitted_at": _iso(p.created_at)} for p in oldest]}
    else:
        out["payment_verification_queue"] = {"authorized": False}

    # ---- daily work summary (today, IST): only the caller's own work
    out["daily_summary"] = {
        "date": day.date_from.isoformat(),
        "enquiries_touched": _count(db, Enquiry.id, me_enq, _in_range(Enquiry.updated_at, day)),
        "enquiries_converted": _count(db, Enquiry.id, me_enq, Enquiry.status == "CONVERTED", _in_range(Enquiry.updated_at, day)),
        "site_visits_completed": _count(db, SiteVisit.id, me_vis, SiteVisit.status == "COMPLETED", _in_range(SiteVisit.updated_at, day)),
        "site_visits_scheduled_today": _count(db, SiteVisit.id, me_vis, _in_range(SiteVisit.scheduled_datetime, day)),
        "documents_verified": _count(db, DocumentRecord.id, DocumentRecord.verified_by == user.id, _in_range(DocumentRecord.updated_at, day)),
        "payments_verified": _count(db, Payment.id, Payment.verified_by == user.id, Payment.status.in_(PAYMENT_COLLECTED),
                                    _in_range(Payment.verified_at, day)) if perms.get("payments_verify") else None,
    }
    out["charts"] = {"enquiries_by_status": enq, "site_visits_by_status": visits}
    out["notifications"] = notifications_block(db, user)
    return out
