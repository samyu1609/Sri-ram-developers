"""Phase 25 part 3 - Leader team drill-down on the Phase 19 binary tree (``member_registrations``).

What this adds (all read-only, all scoped from the authenticated Leader account - no id from the client widens it)
  * ``team_tree``           the Leader's APPROVED binary tree with a payment brief on every node
  * ``member_detail``       one node: masked contact, upline chain, direct children, bookings, milestones, payments, receipts
  * ``payment_table``       one row per approved member: agreed / paid / balance, payment health, overdue, last payment
  * ``downline_activity``   what the people under the Leader are doing (logins, bookings, visits, payments)
  * ``directory``           Phase 27 part 2: ALL members (up to 128) with full details on one page, + CSV export
  * ``payment_receipt_pdf`` Phase 27 part 2: receipt PDF of ONE payment, only for the Leader's own members

Payment health (single explicit rule, tested)
  NO_BOOKING  the member has no live (non-cancelled) booking yet
  OVERDUE     at least one milestone is past ``due_date`` (IST today) and still has a pending amount
  COMPLETED   live bookings exist and the total balance is zero
  ON_TRACK    otherwise

Privacy
  * Contact data is masked exactly as in Phase 20; Aadhaar / PAN / bank / password / token fields are never read here.
  * Money and receipt numbers are returned only while ``settings.LEADER_CAN_SEE_MEMBER_PAYMENTS`` is true; the flag
    is reported to the client so the UI can explain why the figures are hidden.
  * A registration that belongs to another Leader answers 404, identical to an unknown id (``get_owned_registration``).
"""
from __future__ import annotations

import csv
import io
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Dict, Iterable, List, Optional
from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import ForbiddenException, NotFoundException
from backend.app.models.auth import User
from backend.app.models.financial import Payment
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.models.site_visit import SiteVisit
from backend.app.models.stage import BookingMilestone
from backend.app.schemas.member_onboarding import mask_email, mask_mobile
from backend.app.services import portfolio_service as ps

IST = timezone(timedelta(hours=5, minutes=30))
HEALTH_VALUES = ("NO_BOOKING", "OVERDUE", "ON_TRACK", "COMPLETED")
HEALTH_ORDER = {"OVERDUE": 0, "NO_BOOKING": 1, "ON_TRACK": 2, "COMPLETED": 3}   # worst first in the table
PAYMENT_COLLECTED = ("VERIFIED", "REFUNDED")
SETTLED_MILESTONE = ("PAID", "COMPLETED")
DETAIL_PAYMENTS_LIMIT = 50
ACTIVE_WINDOW_DAYS = 30


# ------------------------------------------------------------------ small helpers
def _d(v) -> Decimal:
    return Decimal(str(v)) if v is not None else Decimal("0")


def _money(v) -> str:
    return str(_d(v).quantize(Decimal("0.01")))


def _iso(dt) -> Optional[str]:
    return dt.isoformat() if dt else None


def today_ist() -> date:
    return datetime.now(IST).date()


def _aware(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)      # SQLite returns naive UTC


def money_visible() -> bool:
    return bool(settings.LEADER_CAN_SEE_MEMBER_PAYMENTS)


def _approved(db: Session, acct: LeaderAccount) -> List[MemberRegistration]:
    return (db.query(MemberRegistration)
            .filter(MemberRegistration.leader_account_id == acct.id, MemberRegistration.status == "APPROVED")
            .order_by(MemberRegistration.tree_level, MemberRegistration.created_at, MemberRegistration.id).all())


def classify_health(*, bookings: int, balance: Decimal, overdue_count: int) -> str:
    if bookings == 0:
        return "NO_BOOKING"
    if overdue_count > 0:
        return "OVERDUE"
    if balance <= 0:
        return "COMPLETED"
    return "ON_TRACK"


# ------------------------------------------------------------------ per-member money (fixed number of queries)
def member_money(db: Session, user_ids: Iterable) -> Dict[str, dict]:
    """uid -> money summary for up to a Leader's 128 members, using 3 grouped queries (never one per member)."""
    uids = [u for u in user_ids if u is not None]
    out: Dict[str, dict] = {}
    if not uids:
        return out
    live = PlotBooking.booking_status != "CANCELLED"

    for uid, n, agreed, paid, bal in (db.query(
            PlotBooking.buyer_user_id, func.count(), func.coalesce(func.sum(PlotBooking.agreed_total_price), 0),
            func.coalesce(func.sum(PlotBooking.total_paid_amount), 0), func.coalesce(func.sum(PlotBooking.pending_balance), 0))
            .filter(PlotBooking.buyer_user_id.in_(uids), live).group_by(PlotBooking.buyer_user_id).all()):
        out[str(uid)] = {"bookings": int(n), "agreed": _d(agreed), "paid": _d(paid), "balance": _d(bal)}

    pay: Dict[str, dict] = defaultdict(lambda: {"pending_payments": 0, "verified_payments": 0, "last_payment_at": None})
    for uid, status, n, last in (db.query(Payment.user_id, Payment.status, func.count(),
                                          func.max(func.coalesce(Payment.payment_date, Payment.created_at)))
                                 .filter(Payment.user_id.in_(uids)).group_by(Payment.user_id, Payment.status).all()):
        row = pay[str(uid)]
        if status == "PENDING":
            row["pending_payments"] += int(n)
        if status in PAYMENT_COLLECTED:
            row["verified_payments"] += int(n)
            last = _aware(last)
            if last and (row["last_payment_at"] is None or last > row["last_payment_at"]):
                row["last_payment_at"] = last

    today = today_ist()
    over: Dict[str, dict] = defaultdict(lambda: {"overdue_count": 0, "overdue_amount": Decimal("0"), "next_due": None})
    for uid, due, pending in (db.query(PlotBooking.buyer_user_id, BookingMilestone.due_date, BookingMilestone.pending_amount)
                              .join(PlotBooking, PlotBooking.id == BookingMilestone.booking_id)
                              .filter(PlotBooking.buyer_user_id.in_(uids), live,
                                      BookingMilestone.status.notin_(SETTLED_MILESTONE), BookingMilestone.pending_amount > 0,
                                      BookingMilestone.due_date.is_not(None)).all()):
        row = over[str(uid)]
        if due < today:
            row["overdue_count"] += 1
            row["overdue_amount"] += _d(pending)
        elif row["next_due"] is None or due < row["next_due"]:
            row["next_due"] = due

    for uid in {str(u) for u in uids}:
        b = out.get(uid, {"bookings": 0, "agreed": Decimal("0"), "paid": Decimal("0"), "balance": Decimal("0")})
        p, o = pay[uid], over[uid]
        b.update(p)
        b.update(o)
        b["health"] = classify_health(bookings=b["bookings"], balance=b["balance"], overdue_count=b["overdue_count"])
        out[uid] = b
    return out


def _money_view(m: Optional[dict], visible: bool) -> dict:
    """The JSON shape of a member's money block. When the office hides money, only the (non-amount) health stays."""
    m = m or {"bookings": 0, "agreed": Decimal("0"), "paid": Decimal("0"), "balance": Decimal("0"), "pending_payments": 0,
              "verified_payments": 0, "last_payment_at": None, "overdue_count": 0, "overdue_amount": Decimal("0"),
              "next_due": None, "health": "NO_BOOKING"}
    out = {"health": m["health"], "bookings": m["bookings"], "overdue_count": m["overdue_count"],
           "pending_payments": m["pending_payments"], "last_payment_at": _iso(m["last_payment_at"]),
           "next_due_date": _iso(m["next_due"])}
    if visible:
        agreed, paid = m["agreed"], m["paid"]
        out.update(agreed=_money(agreed), paid=_money(paid), balance=_money(m["balance"]),
                   overdue_amount=_money(m["overdue_amount"]),
                   paid_percent=int(round(100 * paid / agreed)) if agreed > 0 else 0)
    return out


# ------------------------------------------------------------------ binary tree with payment brief
def _node(row: MemberRegistration, kids: Dict[str, List[MemberRegistration]], money: Dict[str, dict], visible: bool) -> dict:
    children = [_node(c, kids, money, visible) for c in kids.get(str(row.id), [])]
    m = money.get(str(row.user_id)) if row.user_id else None
    return {"registration_id": str(row.id), "member_login_id": row.member_login_id, "full_name": row.full_name,
            "level": row.tree_level, "side": row.placement_side, "status": row.status,
            "money": _money_view(m, visible),
            "descendants": sum(1 + c["descendants"] for c in children), "children": children}


def _sorted_children(rows: List[MemberRegistration]):
    kids: Dict[str, List[MemberRegistration]] = defaultdict(list)
    roots: List[MemberRegistration] = []
    for r in rows:
        (kids[str(r.parent_registration_id)] if r.parent_registration_id else roots).append(r)
    key = lambda r: (r.placement_side != "LEFT", str(r.created_at), str(r.id))  # noqa: E731
    for v in kids.values():
        v.sort(key=key)
    roots.sort(key=key)
    return roots, kids


def _health_counts(money_rows: Iterable[dict]) -> dict:
    out = {h: 0 for h in HEALTH_VALUES}
    for m in money_rows:
        out[m["health"]] += 1
    return out


def team_tree(db: Session, acct: LeaderAccount, *, visible: Optional[bool] = None) -> dict:
    rows = _approved(db, acct)
    visible = money_visible() if visible is None else visible
    money = member_money(db, [r.user_id for r in rows])
    roots, kids = _sorted_children(rows)
    summary_money = [money[str(r.user_id)] for r in rows if r.user_id and str(r.user_id) in money]
    no_account = sum(1 for r in rows if not r.user_id)
    health = _health_counts(summary_money)
    health["NO_BOOKING"] += no_account
    waiting = (db.query(func.count(MemberRegistration.id))
               .filter(MemberRegistration.leader_account_id == acct.id,
                       MemberRegistration.status.in_(("DRAFT", "PENDING_APPROVAL"))).scalar() or 0)
    summary = {"members": len(rows), "capacity": settings.MEMBER_MAX_PER_LEADER, "waiting_for_approval": int(waiting),
               "health": health}
    if visible:
        summary.update(collected_total=_money(sum((m["paid"] for m in summary_money), Decimal("0"))),
                       balance_total=_money(sum((m["balance"] for m in summary_money), Decimal("0"))),
                       overdue_total=_money(sum((m["overdue_amount"] for m in summary_money), Decimal("0"))))
    return {"scope": "LEADER", "money_visible": visible,
            "leader": {"login_id": acct.login_id, "reference_id": acct.reference_id,
                       "full_name": acct.user.full_name if acct.user else None},
            "summary": summary, "children": [_node(r, kids, money, visible) for r in roots]}


# ------------------------------------------------------------------ one member (node click)
def _brief(r: MemberRegistration) -> dict:
    return {"registration_id": str(r.id), "member_login_id": r.member_login_id, "full_name": r.full_name,
            "level": r.tree_level, "side": r.placement_side}


def _upline(db: Session, reg: MemberRegistration) -> List[dict]:
    chain: List[dict] = []
    cur, guard = reg, 0
    while cur.parent_registration_id and guard < 8:
        cur = db.get(MemberRegistration, cur.parent_registration_id)
        if cur is None:
            break
        chain.append(_brief(cur))
        guard += 1
    return list(reversed(chain))                     # top (nearest the Leader) first


def _descendant_ids(rows: List[MemberRegistration], root_id) -> int:
    _, kids = _sorted_children(rows)
    stack, n = [str(root_id)], 0
    while stack:
        for c in kids.get(stack.pop(), []):
            n += 1
            stack.append(str(c.id))
    return n


def member_detail(db: Session, acct: LeaderAccount, reg_id, *, visible: Optional[bool] = None) -> dict:
    reg = ps.get_owned_registration(db, acct, reg_id)              # 404 for foreign or unknown ids alike
    visible = money_visible() if visible is None else visible
    approved = _approved(db, acct)
    kids = [r for r in approved if str(r.parent_registration_id) == str(reg.id)]
    kids.sort(key=lambda r: (r.placement_side != "LEFT", str(r.id)))
    out = {
        "money_visible": visible,
        "profile": {"registration_id": str(reg.id), "member_login_id": reg.member_login_id, "full_name": reg.full_name,
                    "mobile_masked": mask_mobile(reg.mobile), "email_masked": mask_email(reg.email), "city": reg.city,
                    "state": reg.state, "status": reg.status, "kyc_status": ps.KYC_OF_STATUS.get(reg.status),
                    "onboarding": ps.onboarding_progress(reg), "registered_at": _iso(reg.created_at),
                    "approved_at": _iso(reg.decided_at) if reg.status == "APPROVED" else None,
                    "level": reg.tree_level if reg.status == "APPROVED" else None,
                    "side": reg.placement_side if reg.status == "APPROVED" else None},
        "upline": _upline(db, reg) if reg.status == "APPROVED" else [],
        "direct_children": [_brief(c) for c in kids],
        "descendants": _descendant_ids(approved, reg.id) if reg.status == "APPROVED" else 0,
        "bookings": [], "milestones": [], "payments": {"total": 0, "items": []},
    }
    uid = reg.user_id
    m = member_money(db, [uid]).get(str(uid)) if uid else None
    out["money"] = _money_view(m, visible)
    if uid is None:
        return out

    login = db.get(User, uid)
    out["profile"]["last_login_at"] = _iso(login.last_login_at) if login else None

    today = today_ist()
    bookings = (db.query(PlotBooking).filter(PlotBooking.buyer_user_id == uid).order_by(PlotBooking.booking_date.desc()).limit(20).all())
    booking_no = {b.id: b.booking_number for b in bookings}
    for b in bookings:
        row = {"id": str(b.id), "booking_number": b.booking_number, "status": b.booking_status,
               "plot_number": b.plot.plot_number if b.plot else None, "booking_date": _iso(b.booking_date)}
        if visible:
            agreed, paid = _d(b.agreed_total_price), _d(b.total_paid_amount)
            row.update(agreed=_money(agreed), paid=_money(paid), balance=_money(b.pending_balance),
                       paid_percent=int(round(100 * paid / agreed)) if agreed > 0 else 0)
        out["bookings"].append(row)

    if bookings:
        ms = (db.query(BookingMilestone).filter(BookingMilestone.booking_id.in_(list(booking_no)))
              .order_by(BookingMilestone.booking_id, BookingMilestone.stage_order).all())
        for x in ms:
            overdue = bool(x.due_date and x.due_date < today and x.status not in SETTLED_MILESTONE and _d(x.pending_amount) > 0)
            row = {"booking_number": booking_no.get(x.booking_id), "stage": x.milestone_name, "status": x.status,
                   "due_date": _iso(x.due_date), "overdue": overdue}
            if visible:
                row.update(due=_money(x.due_amount), paid=_money(x.paid_amount), pending=_money(x.pending_amount))
            out["milestones"].append(row)

    base = db.query(Payment).filter(Payment.user_id == uid)
    rows = base.order_by(Payment.created_at.desc(), Payment.id).limit(DETAIL_PAYMENTS_LIMIT).all()
    pay_booking = {b.id: b.booking_number for b in db.query(PlotBooking).filter(PlotBooking.id.in_({p.booking_id for p in rows})).all()} if rows else {}
    items = []
    for p in rows:
        row = {"id": str(p.id), "date": _iso(p.payment_date or p.created_at), "stage": p.payment_stage, "method": p.payment_method,
               "status": p.status, "booking_number": pay_booking.get(p.booking_id)}
        if visible:
            # A receipt number exists only for a VERIFIED (or later refunded) payment - never show a provisional one.
            row.update(amount=_money(p.amount), receipt_number=p.receipt_number if p.status in PAYMENT_COLLECTED else None)
        items.append(row)
    out["payments"] = {"total": base.count(), "items": items, "list_limit": DETAIL_PAYMENTS_LIMIT}
    return out


# ------------------------------------------------------------------ per-member payment table
def payment_table(db: Session, acct: LeaderAccount, *, health: Optional[str], q: Optional[str], page: int, page_size: int):
    rows = _approved(db, acct)
    visible = money_visible()
    money = member_money(db, [r.user_id for r in rows])
    items = []
    needle = (q or "").strip().lower()
    for r in rows:
        if needle and needle not in (r.full_name or "").lower() and needle not in (r.member_login_id or "").lower():
            continue
        view = _money_view(money.get(str(r.user_id)) if r.user_id else None, visible)
        if health and view["health"] != health:
            continue
        items.append({"registration_id": str(r.id), "member_login_id": r.member_login_id, "full_name": r.full_name,
                      "mobile_masked": mask_mobile(r.mobile), "level": r.tree_level, "side": r.placement_side,
                      "has_account": r.user_id is not None, **view})
    items.sort(key=lambda x: (HEALTH_ORDER[x["health"]], -x["overdue_count"], x["full_name"].lower()))
    total = len(items)
    start = (page - 1) * page_size
    return items[start:start + page_size], total, visible


# ------------------------------------------------------------------ downline activity
def downline_activity(db: Session, acct: LeaderAccount) -> dict:
    rows = _approved(db, acct)
    visible = money_visible()
    uids = [r.user_id for r in rows if r.user_id]
    money = member_money(db, uids)
    logins = {str(u.id): _aware(u.last_login_at) for u in db.query(User).filter(User.id.in_(uids)).all()} if uids else {}
    visits: Dict[str, int] = {}
    if uids:
        visits = {str(u): int(n) for u, n in db.query(SiteVisit.user_id, func.count()).filter(SiteVisit.user_id.in_(uids))
                  .group_by(SiteVisit.user_id).all()}
    since = datetime.now(timezone.utc) - timedelta(days=ACTIVE_WINDOW_DAYS)
    people, active = [], 0
    for r in rows:
        uid = str(r.user_id) if r.user_id else None
        last = logins.get(uid) if uid else None
        is_active = bool(last and last >= since)
        active += 1 if is_active else 0
        m = money.get(uid) if uid else None
        people.append({"registration_id": str(r.id), "member_login_id": r.member_login_id, "full_name": r.full_name,
                       "level": r.tree_level, "has_account": uid is not None, "last_login_at": _iso(last), "active": is_active,
                       "bookings": m["bookings"] if m else 0, "site_visits": visits.get(uid, 0) if uid else 0,
                       "pending_payments": m["pending_payments"] if m else 0,
                       "last_payment_at": _iso(m["last_payment_at"]) if m else None,
                       "health": m["health"] if m else "NO_BOOKING"})
    people.sort(key=lambda x: (x["active"], x["last_login_at"] or ""))       # least active first = who needs a call
    return {"window_days": ACTIVE_WINDOW_DAYS, "members": len(rows), "active_members": active,
            "inactive_members": len(rows) - active, "never_logged_in": sum(1 for p in people if p["has_account"] and not p["last_login_at"]),
            "money_visible": visible, "people": people}


# ------------------------------------------------------------------ Phase 27 part 2: all-members directory
DIRECTORY_SORTS = {"level": lambda x: (x["level"] or 99, x["side"] != "LEFT", x["full_name"].lower()),
                   "name": lambda x: x["full_name"].lower(),
                   "joined": lambda x: x["joined_at"] or "",
                   "health": lambda x: (HEALTH_ORDER[x["health"]], x["full_name"].lower())}
DIRECTORY_CSV_HEADERS = ["Member ID", "Name", "Mobile (masked)", "Email (masked)", "Joined on", "Parent Member ID", "Parent name",
                         "Level", "Side", "Bookings", "Plots", "Agreed (INR)", "Paid (INR)", "Balance (INR)", "Overdue (INR)",
                         "Payment health"]


def directory(db: Session, acct: LeaderAccount, *, q: Optional[str] = None, health: Optional[str] = None,
              level: Optional[int] = None, side: Optional[str] = None, sort: str = "level") -> dict:
    """Every APPROVED member of this Leader (<= MEMBER_MAX_PER_LEADER) with full details; filters are applied in memory
    because the whole team is at most 128 rows. Scope comes from ``acct`` only."""
    rows = _approved(db, acct)
    visible = money_visible()
    money = member_money(db, [r.user_id for r in rows])
    by_id = {str(r.id): r for r in rows}
    uids = [r.user_id for r in rows if r.user_id]
    plots: Dict[str, List[str]] = defaultdict(list)
    if uids:
        for uid, plot_no in (db.query(PlotBooking.buyer_user_id, PlotBooking.plot_id).filter(
                PlotBooking.buyer_user_id.in_(uids), PlotBooking.booking_status != "CANCELLED").all()):
            plots[str(uid)].append(str(plot_no))
        from backend.app.models.land import LandRecord
        numbers = {str(i): n for i, n in db.query(LandRecord.id, LandRecord.plot_number).filter(
            LandRecord.id.in_({UUID(p) for v in plots.values() for p in v})).all()} if plots else {}
        plots = {u: sorted(numbers.get(p, "") for p in v if numbers.get(p)) for u, v in plots.items()}
    needle = (q or "").strip().lower()
    items: List[dict] = []
    for r in rows:
        if needle and needle not in (r.full_name or "").lower() and needle not in (r.member_login_id or "").lower():
            continue
        parent = by_id.get(str(r.parent_registration_id)) if r.parent_registration_id else None
        view = _money_view(money.get(str(r.user_id)) if r.user_id else None, visible)
        item = {"registration_id": str(r.id), "member_login_id": r.member_login_id, "full_name": r.full_name,
                "mobile_masked": mask_mobile(r.mobile), "email_masked": mask_email(r.email),
                "joined_at": _iso(r.decided_at or r.created_at), "level": r.tree_level, "side": r.placement_side,
                "parent_member_login_id": parent.member_login_id if parent else None,
                "parent_name": parent.full_name if parent else None, "parent_is_leader": parent is None,
                "has_account": r.user_id is not None, "plots": plots.get(str(r.user_id), []) if r.user_id else [], **view}
        if health and item["health"] != health:
            continue
        if level and item["level"] != level:
            continue
        if side and item["side"] != side:
            continue
        items.append(item)
    items.sort(key=DIRECTORY_SORTS.get(sort, DIRECTORY_SORTS["level"]))
    return {"leader": {"login_id": acct.login_id, "reference_id": acct.reference_id}, "money_visible": visible,
            "capacity": settings.MEMBER_MAX_PER_LEADER, "team_size": len(rows), "shown": len(items), "items": items}


def directory_csv(db: Session, acct: LeaderAccount, **filters) -> tuple:
    """(csv_text, row_count). Every cell passes through ``csv_safe`` so a name like ``=cmd|...`` cannot run in Excel."""
    from backend.app.services.leader_service import csv_safe
    d = directory(db, acct, **filters)
    visible = d["money_visible"]
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(DIRECTORY_CSV_HEADERS)
    for i in d["items"]:
        w.writerow([csv_safe(x) for x in (
            i["member_login_id"], i["full_name"], i["mobile_masked"], i["email_masked"], (i["joined_at"] or "")[:10],
            i["parent_member_login_id"] or "LEADER", i["parent_name"] or "", i["level"], i["side"], i["bookings"],
            " ".join(i["plots"]), i.get("agreed", "") if visible else "", i.get("paid", "") if visible else "",
            i.get("balance", "") if visible else "", i.get("overdue_amount", "") if visible else "", i["health"])])
    return buf.getvalue(), len(d["items"])


# ------------------------------------------------------------------ Phase 27 part 2: receipt of a member's payment
def payment_receipt_pdf(db: Session, acct: LeaderAccount, payment_id) -> bytes:
    """Receipt PDF for a payment made by one of THIS Leader's APPROVED members.

    A payment of another Leader's member, an unknown id and a member without an account all answer the same 404.
    While the office hides member money (``LEADER_CAN_SEE_MEMBER_PAYMENTS`` false) the receipt is refused with 403.
    A payment without an issued receipt answers 409 from ``receipt_service`` (never a provisional receipt).
    """
    if not money_visible():
        raise ForbiddenException("Member payment details are not available to Leaders.")
    own_uids = [r.user_id for r in _approved(db, acct) if r.user_id]
    pay = db.get(Payment, payment_id) if own_uids else None
    if pay is None or pay.user_id not in own_uids:
        raise NotFoundException("Payment not found")
    from backend.app.services import receipt_service
    return receipt_service.receipt_pdf_for_payment(db, pay)


def team_payments_list(db: Session, acct: LeaderAccount, *, limit: int = 200) -> List[dict]:
    """Recent payments of the Leader's members (newest first) so the UI can show a Receipt button per row."""
    if not money_visible():
        return []
    rows = _approved(db, acct)
    owner = {r.user_id: r for r in rows if r.user_id}
    if not owner:
        return []
    pays = (db.query(Payment).filter(Payment.user_id.in_(list(owner))).order_by(Payment.created_at.desc(), Payment.id)
            .limit(limit).all())
    return [{"id": str(p.id), "member_login_id": owner[p.user_id].member_login_id, "member_name": owner[p.user_id].full_name,
             "date": _iso(p.payment_date or p.created_at), "stage": p.payment_stage, "method": p.payment_method,
             "status": p.status, "amount": _money(p.amount),
             "receipt_number": p.receipt_number if p.status in PAYMENT_COLLECTED else None,
             "receipt_available": bool(p.receipt_number) and p.status in PAYMENT_COLLECTED} for p in pays]
