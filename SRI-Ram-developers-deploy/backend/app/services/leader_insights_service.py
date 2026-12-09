"""Phase 26 - Leader insights: payment-due tracker, team health score and the monthly commission statement (PDF).

Read-only. A Leader only ever sees their own approved Members. Nothing here promises or computes any return on land:
the health score is about how well the team is built, paying on time and attending meetings - never about money earned.
"""
import io
from collections import OrderedDict
from datetime import date
from decimal import Decimal
from typing import List, Optional

from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.leader_commission import LeaderCommission
from backend.app.models.member_onboarding import MemberRegistration
from backend.app.models.stage import BookingMilestone
from backend.app.services import leader_stage_service
from backend.app.services.auth_service import now_utc

TEAM_CAPACITY = 128
WEIGHTS = {"team": 30, "payments": 30, "attendance": 40}       # sums to 100


def _m(v) -> str:
    return f"{Decimal(str(v or 0)):.2f}"


def payment_due(db: Session, acct: LeaderAccount, *, today: Optional[date] = None) -> dict:
    """Milestones of this Leader's approved Members that are past their due date and not fully paid."""
    today = today or now_utc().date()
    regs = (db.query(MemberRegistration).filter(MemberRegistration.leader_account_id == acct.id,
                                                MemberRegistration.status == "APPROVED",
                                                MemberRegistration.user_id.isnot(None)).all())
    by_user = {r.user_id: r for r in regs}
    items: List[dict] = []
    members_with_booking = set()
    if by_user:
        bookings = (db.query(PlotBooking).filter(PlotBooking.buyer_user_id.in_(list(by_user)),
                                                 PlotBooking.booking_status != "CANCELLED").all())
        by_booking = {b.id: b for b in bookings}
        members_with_booking = {b.buyer_user_id for b in bookings}
        if by_booking:
            ms = (db.query(BookingMilestone).filter(BookingMilestone.booking_id.in_(list(by_booking)),
                                                    BookingMilestone.due_date.isnot(None), BookingMilestone.due_date < today,
                                                    BookingMilestone.pending_amount > 0,
                                                    BookingMilestone.status.notin_(("PAID", "COMPLETED"))).all())
            for m in ms:
                b = by_booking[m.booking_id]
                reg = by_user[b.buyer_user_id]
                items.append({"member_name": reg.full_name, "member_login_id": reg.member_login_id, "mobile": reg.mobile,
                              "booking_number": b.booking_number, "milestone": m.milestone_name,
                              "due_date": m.due_date.isoformat(), "days_overdue": (today - m.due_date).days,
                              "pending_amount": _m(m.pending_amount)})
    items.sort(key=lambda i: -i["days_overdue"])
    overdue_members = {i["member_login_id"] for i in items}
    return {"as_of": today.isoformat(), "count": len(items), "members_overdue": len(overdue_members),
            "members_with_booking": len(members_with_booking),
            "total_pending": _m(sum((Decimal(i["pending_amount"]) for i in items), Decimal("0"))), "items": items[:200]}


def health_score(db: Session, acct: LeaderAccount, *, due: Optional[dict] = None) -> dict:
    due = due if due is not None else payment_due(db, acct)
    approved = (db.query(MemberRegistration.id).filter(MemberRegistration.leader_account_id == acct.id,
                                                       MemberRegistration.status == "APPROVED").count())
    team_pct = min(100, int(approved * 100 / TEAM_CAPACITY))
    booked = due["members_with_booking"]
    pay_pct = 100 if booked == 0 else max(0, int((booked - due["members_overdue"]) * 100 / booked))
    att = leader_stage_service.attendance_stats(db, acct.id)
    att_pct = 100 if att["percent"] is None else att["percent"]
    parts = {"team": team_pct, "payments": pay_pct, "attendance": att_pct}
    score = round(sum(parts[k] * WEIGHTS[k] for k in parts) / 100)
    label = "GOOD" if score >= 80 else "WATCH" if score >= 50 else "ACTION_NEEDED"
    return {"score": score, "label": label, "weights": WEIGHTS,
            "parts": {"team": {"percent": team_pct, "detail": f"{approved} of {TEAM_CAPACITY} members joined"},
                      "payments": {"percent": pay_pct, "detail": f"{due['members_overdue']} of {booked} members with a booking are overdue"},
                      "attendance": {"percent": att_pct, "detail": ("No completed meeting yet" if att["percent"] is None
                                                                   else f"Present at {att['present']} of {att['present'] + att['absent']} counted meetings")}}}


def insights(db: Session, acct: LeaderAccount) -> dict:
    due = payment_due(db, acct)
    return {"health": health_score(db, acct, due=due), "payment_due": due}


# ------------------------------------------------------------------ statement
def statement_rows(db: Session, acct: LeaderAccount, year: Optional[int]) -> "OrderedDict[str, dict]":
    q = db.query(LeaderCommission).filter(LeaderCommission.leader_account_id == acct.id, LeaderCommission.status != "REJECTED")
    rows = q.order_by(LeaderCommission.created_at.asc()).all()
    months: "OrderedDict[str, dict]" = OrderedDict()
    for r in rows:
        when = r.paid_at or r.approved_at or r.created_at
        if year and when.year != year:
            continue
        key = f"{when.year:04d}-{when.month:02d}"
        m = months.setdefault(key, {"rows": [], "gross": Decimal("0"), "tds": Decimal("0"), "net": Decimal("0")})
        m["rows"].append(r)
        m["gross"] += r.gross_amount
        m["tds"] += r.tds_amount
        m["net"] += r.net_amount
    return months


def statement_pdf(db: Session, acct: LeaderAccount, year: Optional[int] = None) -> bytes:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas
    months = statement_rows(db, acct, year)
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    state = {"y": 0}

    def header() -> None:
        y = h - 22 * mm
        c.setFont("Helvetica-Bold", 15)
        c.drawString(18 * mm, y, settings.PROJECT_NAME)
        y -= 7 * mm
        c.setFont("Helvetica-Bold", 11)
        c.drawString(18 * mm, y, "Leader Commission Statement" + (f" - {year}" if year else ""))
        y -= 6 * mm
        c.setFont("Helvetica", 9)
        c.drawString(18 * mm, y, f"{acct.user.full_name}   |   Leader ID {acct.login_id}" + (f"   |   Leader No. {acct.order_no}" if acct.order_no else ""))
        state["y"] = y - 9 * mm

    def line(text_cols, bold=False) -> None:
        if state["y"] < 25 * mm:
            c.showPage()
            header()
        c.setFont("Helvetica-Bold" if bold else "Helvetica", 9)
        for x, t, right in text_cols:
            (c.drawRightString if right else c.drawString)(x * mm, state["y"], t)
        state["y"] -= 6 * mm

    header()
    if not months:
        line([(18, "No commission records for this period.", False)])
    tg = tt = tn = Decimal("0")
    for key, m in months.items():
        line([(18, key, False), (110, "Gross", True), (140, "TDS", True), (172, "Net", True)], bold=True)
        for r in m["rows"]:
            line([(20, f"{r.status.title()}  {(r.payout_reference or '')[:28]}", False), (110, _m(r.gross_amount), True),
                  (140, _m(r.tds_amount), True), (172, _m(r.net_amount), True)])
        line([(18, f"Total {key}", False), (110, _m(m["gross"]), True), (140, _m(m["tds"]), True), (172, _m(m["net"]), True)], bold=True)
        state["y"] -= 3 * mm
        tg, tt, tn = tg + m["gross"], tt + m["tds"], tn + m["net"]
    line([(18, "Grand total (INR)", False), (110, _m(tg), True), (140, _m(tt), True), (172, _m(tn), True)], bold=True)
    state["y"] -= 4 * mm
    c.setFont("Helvetica-Oblique", 8)
    c.drawString(18 * mm, max(state["y"], 15 * mm), "Statement of record only. TDS is as tracked by the office; it is not a TDS certificate.")
    c.showPage()
    c.save()
    return buf.getvalue()
