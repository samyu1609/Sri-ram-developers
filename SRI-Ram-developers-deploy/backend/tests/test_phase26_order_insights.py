"""Phase 26: order-wise Leader number, attendance default, announcements, insights (payment-due, health) and statement PDF.

Run:  pytest backend/tests/test_phase26_order_insights.py
"""
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import pytest

from backend.app.core.config import settings
from backend.app.models.stage import BookingMilestone
from phase18_support import p18  # noqa: F401
from test_phase20_portfolio import leader_headers, make_member, make_money, seed
from test_phase25_leader_fee import L, record, verify
from test_phase25_part4c_part5 import add_session, booked_member, ok

INS = "/api/v1/leader"


@pytest.fixture()
def env(p18):
    p18["make_user"]("p18admin2@sriramcity.com", ["ADMIN"], login_id="ADM-P18B")
    p18["make_user"]("p18super@sriramcity.com", ["SUPER_ADMIN"], login_id="SUP-P18")
    p18["admin2"] = {"Authorization": "Bearer " + p18["token_for"]("p18admin2@sriramcity.com", "ADMIN")}
    return p18


def order_of(env, lid):
    r = env["client"].get(f"{L}/{lid}", headers=env["admin"])
    assert r.status_code == 200, r.text
    return r.json()["data"]["order_no"]


def test_leader_number_follows_the_order_fees_were_verified(env, monkeypatch):
    monkeypatch.setattr(settings, "LEADER_FEE_REQUIRED", True)
    a, b, c = env["create"](1), env["create"](2), env["create"](3)
    fa = record(env, a["id"], reference_number="UTR-A").json()["data"]["id"]
    fb = record(env, b["id"], reference_number="UTR-B").json()["data"]["id"]
    record(env, c["id"], reference_number="UTR-C")
    assert [order_of(env, x["id"]) for x in (a, b, c)] == [None, None, None]       # nothing before the fee is verified
    assert verify(env, b["id"], fb).status_code == 200                              # b paid and was verified first
    assert verify(env, a["id"], fa).status_code == 200
    assert order_of(env, b["id"]) == 1 and order_of(env, a["id"]) == 2 and order_of(env, c["id"]) is None


def test_default_attendance_rule_is_every_counted_meeting(env):
    assert settings.LEADER_STAGE_MIN_ATTENDANCE_PERCENT == 100
    a, ha = leader_headers(env, 1)
    seed(env, a["id"], 2, tree_level=1, placement_side="LEFT")
    for i, st in enumerate(("PRESENT", "PRESENT", "PRESENT", "ABSENT")):
        add_session(env, [], status="COMPLETED", marks={a["id"]: st}, days_ago=4 - i, title=f"w{i}")
    ev = ok(env["client"].get("/api/v1/leader/ops/stage", headers=ha))
    att = next(c for c in ev["checks"] if c["code"] == "ATTENDANCE")
    assert ev["attendance"]["percent"] == 75 and att["ok"] is False and ev["eligible"] is False


def test_announcements_reach_only_their_audience_and_can_be_withdrawn(env):
    a, ha = leader_headers(env, 1)
    (reg,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT")
    _uid, mh = make_member(env, reg, "an1")
    c = env["client"]
    mk = lambda **o: c.post("/api/v1/admin/announcements", json={"title": "Notice", "body": "Weekly meeting on Sunday", **o}, headers=env["admin"])
    leaders_only = ok(mk(audience="LEADERS"), 201)
    ok(mk(audience="MEMBERS", title="Members note"), 201)
    ok(mk(audience="ALL", title="Everyone"), 201)
    assert sorted(x["title"] for x in ok(c.get(f"{INS}/announcements", headers=ha))) == ["Everyone", "Notice"]
    assert sorted(x["title"] for x in ok(c.get("/api/v1/member/announcements", headers=mh))) == ["Everyone", "Members note"]
    # a Leader cannot publish, and nobody can see another role's notices
    assert c.post("/api/v1/admin/announcements", json={"title": "x y z", "body": "abc"}, headers=ha).status_code == 403
    ok(c.post(f"/api/v1/admin/announcements/{leaders_only['id']}/withdraw", headers=env["admin"]))
    assert [x["title"] for x in ok(c.get(f"{INS}/announcements", headers=ha))] == ["Everyone"]
    assert c.post("/api/v1/admin/announcements", json={"title": "Past", "body": "abc", "expires_at": "2000-01-01T00:00:00Z"},
                  headers=env["admin"]).status_code == 422


def test_payment_due_health_score_and_statement_pdf(env):
    t = booked_member(env, 1, "ins1")
    S = env["Session"]()
    try:
        from backend.app.models.land_allocation import PlotBooking
        bid = S.query(PlotBooking).filter_by(booking_number="BK-ins1").one().id
        S.add(BookingMilestone(booking_id=bid, stage_order=2, stage_code="SALE_AGREEMENT_30", milestone_name="Sale agreement 30%",
                               tranche_percent=Decimal("30"), cumulative_percent=Decimal("35"), due_amount=Decimal("30000"),
                               paid_amount=Decimal("0"), pending_amount=Decimal("30000"), status="PENDING",
                               due_date=date.today() - timedelta(days=10)))
        S.commit()
    finally:
        S.close()
    d = ok(env["client"].get(f"{INS}/insights", headers=t["ha"]))
    due = d["payment_due"]
    assert due["count"] == 1 and due["members_overdue"] == 1 and due["total_pending"] == "30000.00"
    assert due["items"][0]["days_overdue"] == 10 and due["items"][0]["booking_number"] == "BK-ins1"
    h = d["health"]
    assert h["parts"]["payments"]["percent"] == 0 and h["parts"]["attendance"]["percent"] == 100
    assert h["score"] == round((0 * 30 + 0 * 30 + 100 * 40) / 100) and h["label"] == "ACTION_NEEDED"     # 1 of 128 members joined -> team 0; score 40
    # a Member cannot read the Leader's insights
    assert env["client"].get(f"{INS}/insights", headers=t["mh"]).status_code == 403
    pdf = env["client"].get(f"{INS}/statement.pdf", headers=t["ha"])
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF") and pdf.headers["cache-control"] == "no-store"


def test_session_minutes_saved_by_admin_and_audited(env):
    a, ha = leader_headers(env, 1)
    sid = add_session(env, [], status="COMPLETED", marks={a["id"]: "PRESENT"}, days_ago=1, title="minutes")
    c = env["client"]
    url = f"/api/v1/admin/meetings/sessions/{sid}/minutes"
    assert c.put(url, json={"minutes": "Discussed Q1 targets"}, headers=ha).status_code == 403
    assert c.put(url, json={"minutes": "   "}, headers=env["admin"]).status_code == 422
    d = ok(c.put(url, json={"minutes": "Discussed Q1 targets"}, headers=env["admin"]))
    assert d["minutes"] == "Discussed Q1 targets" and d["minutes_updated_at"]
