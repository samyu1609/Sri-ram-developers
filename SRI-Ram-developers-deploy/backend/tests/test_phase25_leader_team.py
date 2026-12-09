"""Phase 25 part 3: Leader team drill-down (tree + payments + member detail + activity).

Run:  pytest backend/tests/test_phase25_leader_team.py
Real HTTP calls, real tokens, isolated SQLite file DB. Every figure asserted is computed from rows this test inserted.
"""
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest

from backend.app.core.config import settings
from backend.app.models.financial import Payment
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.stage import BookingMilestone
from backend.app.services import leader_team_service as lts
from phase18_support import PW, p18  # noqa: F401
from test_phase20_portfolio import leader_headers, make_member, make_money, seed

TEAM = "/api/v1/leader/team"
SENSITIVE = ("aadhaar", "pan_", "password", "token", "bank_account", "file_url", "hash")


@pytest.fixture()
def env(p18):
    return p18


def data(resp):
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def no_sensitive_keys(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            # a plain true/false progress flag (e.g. onboarding "password_set") carries no secret
            assert isinstance(v, bool) or not any(s in k.lower() for s in SENSITIVE), f"{path}/{k}"
            no_sensitive_keys(v, f"{path}/{k}")
    elif isinstance(obj, list):
        for i in obj:
            no_sensitive_keys(i, path)


def add_milestone(env, booking_number, *, due_in_days, pending=50000, status="PENDING", order=1):
    S = env["Session"]()
    try:
        b = S.query(PlotBooking).filter_by(booking_number=booking_number).one()
        S.add(BookingMilestone(booking_id=b.id, stage_order=order, stage_code="SALE_AGREEMENT_30", milestone_name="Sale agreement",
                               tranche_percent=30, cumulative_percent=30, due_amount=pending, paid_amount=0, pending_amount=pending,
                               status=status, due_date=lts.today_ist() + timedelta(days=due_in_days)))
        S.commit()
    finally:
        S.close()


def add_payment(env, uid, booking_number, *, status, amount, ref, receipt=None):
    S = env["Session"]()
    try:
        b = S.query(PlotBooking).filter_by(booking_number=booking_number).one()
        S.add(Payment(user_id=uuid.UUID(uid), booking_id=b.id, transaction_reference=ref, payment_stage="SALE_AGREEMENT_30",
                      amount=amount, payment_method="UPI", status=status, receipt_number=receipt))
        S.commit()
    finally:
        S.close()


def build_team(env):
    """Leader A: root-left (paying, overdue), root-right (no account), left-child (paying, on track). Leader B: one member."""
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (left,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT", name="Left")
    (right,) = seed(env, a["id"], 1, tree_level=1, placement_side="RIGHT", name="Right")
    (child,) = seed(env, a["id"], 1, tree_level=2, placement_side="LEFT", parent_registration_id=uuid.UUID(left), name="Child")
    (other,) = seed(env, b["id"], 1, tree_level=1, placement_side="LEFT", name="Other")
    uid_l, _ = make_member(env, left, "t1")
    uid_c, _ = make_member(env, child, "t2")
    make_money(env, uid_l, "t1")
    make_money(env, uid_c, "t2")
    add_milestone(env, "BK-t1", due_in_days=-5)          # past due, still unpaid -> OVERDUE
    add_milestone(env, "BK-t2", due_in_days=20)          # future -> ON_TRACK
    return {"a": a, "ha": ha, "b": b, "hb": hb, "left": left, "right": right, "child": child, "other": other,
            "uid_l": uid_l, "uid_c": uid_c}


# ================================================================== access control
def test_team_endpoints_are_leader_only(env):
    c = env["client"]
    m = {"Authorization": "Bearer " + env["token_for"]("p18member@sriramcity.com", "MEMBER")}
    s = {"Authorization": "Bearer " + env["token_for"]("p18staff@sriramcity.com", "STAFF")}
    rid = str(uuid.uuid4())
    for path in ("/tree", "/payments", "/activity", f"/members/{rid}"):
        assert c.get(TEAM + path).status_code == 401
        assert c.get(TEAM + path, headers=m).status_code == 403
        assert c.get(TEAM + path, headers=s).status_code == 403


# ================================================================== health rule (pure function)
def test_classify_health_rule_is_explicit():
    from decimal import Decimal as D
    assert lts.classify_health(bookings=0, balance=D(0), overdue_count=0) == "NO_BOOKING"
    assert lts.classify_health(bookings=0, balance=D(0), overdue_count=3) == "NO_BOOKING"
    assert lts.classify_health(bookings=1, balance=D(100), overdue_count=1) == "OVERDUE"
    assert lts.classify_health(bookings=1, balance=D(0), overdue_count=0) == "COMPLETED"
    assert lts.classify_health(bookings=2, balance=D(10), overdue_count=0) == "ON_TRACK"


# ================================================================== tree
def test_team_tree_nodes_carry_payment_brief_and_scope_is_own_team_only(env):
    t = build_team(env)
    d = data(env["client"].get(f"{TEAM}/tree", headers=t["ha"]))
    assert d["scope"] == "LEADER" and d["money_visible"] is True
    s = d["summary"]
    assert s["members"] == 3 and s["capacity"] == settings.MEMBER_MAX_PER_LEADER
    assert s["health"] == {"NO_BOOKING": 1, "OVERDUE": 1, "ON_TRACK": 1, "COMPLETED": 0}
    assert s["collected_total"] == "50000.00" and s["balance_total"] == "150000.00" and s["overdue_total"] == "50000.00"
    by_id = {}

    def walk(nodes):
        for n in nodes:
            by_id[n["registration_id"]] = n
            walk(n["children"])
    walk(d["children"])
    assert set(by_id) == {t["left"], t["right"], t["child"]}            # Leader B's member is NOT here
    assert t["other"] not in str(d)
    assert by_id[t["left"]]["descendants"] == 1 and by_id[t["left"]]["children"][0]["registration_id"] == t["child"]
    assert by_id[t["left"]]["money"]["health"] == "OVERDUE" and by_id[t["left"]]["money"]["paid"] == "25000.00"
    assert by_id[t["left"]]["money"]["paid_percent"] == 25 and by_id[t["left"]]["money"]["overdue_count"] == 1
    assert by_id[t["right"]]["money"]["health"] == "NO_BOOKING"          # no login yet
    assert by_id[t["child"]]["money"]["health"] == "ON_TRACK"
    assert [n["side"] for n in d["children"]] == ["LEFT", "RIGHT"]       # LEFT leg always first
    no_sensitive_keys(d)
    other = data(env["client"].get(f"{TEAM}/tree", headers=t["hb"]))
    assert other["summary"]["members"] == 1 and other["summary"]["collected_total"] == "0.00"


def test_unapproved_applicants_are_counted_but_not_placed(env):
    a, ha = leader_headers(env, 1)
    seed(env, a["id"], 1, tree_level=1, placement_side="LEFT")
    seed(env, a["id"], 2, status="PENDING_APPROVAL")
    seed(env, a["id"], 1, status="DRAFT")
    d = data(env["client"].get(f"{TEAM}/tree", headers=ha))
    assert d["summary"]["members"] == 1 and d["summary"]["waiting_for_approval"] == 3


# ================================================================== member detail
def test_member_detail_has_upline_children_bookings_milestones_and_receipts(env):
    t = build_team(env)
    add_payment(env, t["uid_c"], "BK-t2", status="PENDING", amount=7000, ref="TR-pend")        # no receipt yet
    d = data(env["client"].get(f"{TEAM}/members/{t['child']}", headers=t["ha"]))
    assert d["profile"]["level"] == 2 and d["profile"]["side"] == "LEFT" and d["profile"]["kyc_status"] == "VERIFIED"
    assert "*" in d["profile"]["mobile_masked"] and "@" in d["profile"]["email_masked"] and "cust" not in d["profile"]["email_masked"]
    assert [u["registration_id"] for u in d["upline"]] == [t["left"]]
    assert d["descendants"] == 0 and d["direct_children"] == []
    assert d["bookings"][0]["booking_number"] == "BK-t2" and d["bookings"][0]["balance"] == "75000.00"
    assert d["milestones"][0]["overdue"] is False and d["milestones"][0]["pending"] == "50000.00"
    pays = {p["status"]: p for p in d["payments"]["items"]}
    assert pays["VERIFIED"]["receipt_number"] == "RC-t2" and pays["VERIFIED"]["amount"] == "25000.00"
    assert pays["PENDING"]["receipt_number"] is None                                          # provisional ref never shown
    assert d["money"]["pending_payments"] == 1
    top = data(env["client"].get(f"{TEAM}/members/{t['left']}", headers=t["ha"]))
    assert [c["registration_id"] for c in top["direct_children"]] == [t["child"]] and top["descendants"] == 1
    assert top["milestones"][0]["overdue"] is True and top["money"]["health"] == "OVERDUE"
    no_sensitive_keys(d)
    no_sensitive_keys(top)
    assert "secret_t2" not in str(d)                                                          # KYC file path never leaks


def test_member_of_another_leader_is_404_exactly_like_an_unknown_id(env):
    t = build_team(env)
    foreign = env["client"].get(f"{TEAM}/members/{t['other']}", headers=t["ha"])
    unknown = env["client"].get(f"{TEAM}/members/{uuid.uuid4()}", headers=t["ha"])
    assert foreign.status_code == unknown.status_code == 404
    assert foreign.json() == unknown.json()
    assert env["client"].get(f"{TEAM}/members/not-a-uuid", headers=t["ha"]).status_code == 422


def test_applicant_without_account_has_a_detail_page_with_no_money_rows(env):
    a, ha = leader_headers(env, 1)
    (reg,) = seed(env, a["id"], 1, status="PENDING_APPROVAL")
    d = data(env["client"].get(f"{TEAM}/members/{reg}", headers=ha))
    assert d["profile"]["status"] == "PENDING_APPROVAL" and d["profile"]["level"] is None and d["upline"] == []
    assert d["bookings"] == [] and d["payments"]["total"] == 0 and d["money"]["health"] == "NO_BOOKING"


# ================================================================== per-member payment table
def test_payment_table_orders_worst_first_filters_and_pages(env):
    t = build_team(env)
    c, h = env["client"], t["ha"]
    r = c.get(f"{TEAM}/payments", headers=h)
    assert r.status_code == 200 and r.json()["meta"]["total"] == 3 and r.json()["meta"]["money_visible"] is True
    rows = r.json()["data"]
    assert [x["health"] for x in rows] == ["OVERDUE", "NO_BOOKING", "ON_TRACK"]
    assert rows[0]["registration_id"] == t["left"] and rows[0]["overdue_amount"] == "50000.00" and rows[0]["balance"] == "75000.00"
    assert rows[1]["has_account"] is False
    only = c.get(f"{TEAM}/payments", params={"health": "OVERDUE"}, headers=h).json()
    assert only["meta"]["total"] == 1 and only["data"][0]["registration_id"] == t["left"]
    by_name = c.get(f"{TEAM}/payments", params={"q": "child"}, headers=h).json()
    assert by_name["meta"]["total"] == 1 and by_name["data"][0]["registration_id"] == t["child"]
    p2 = c.get(f"{TEAM}/payments", params={"page": 2, "page_size": 2}, headers=h).json()
    assert p2["meta"]["total"] == 3 and len(p2["data"]) == 1
    assert c.get(f"{TEAM}/payments", params={"health": "BOGUS"}, headers=h).status_code == 422
    assert c.get(f"{TEAM}/payments", params={"page_size": 101}, headers=h).status_code == 422
    assert c.get(f"{TEAM}/payments", headers=t["hb"]).json()["meta"]["total"] == 1       # B sees only B's member
    no_sensitive_keys(rows)


def test_completed_when_balance_is_zero(env):
    a, ha = leader_headers(env, 1)
    (reg,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT")
    uid, _ = make_member(env, reg, "z1")
    make_money(env, uid, "z1")
    S = env["Session"]()
    try:
        S.query(PlotBooking).filter_by(booking_number="BK-z1").update({"total_paid_amount": 100000, "pending_balance": 0})
        S.commit()
    finally:
        S.close()
    rows = data(env["client"].get(f"{TEAM}/payments", headers=ha))
    assert rows[0]["health"] == "COMPLETED" and rows[0]["paid_percent"] == 100


# ================================================================== office switch hides every amount
def test_money_is_hidden_everywhere_when_the_office_turns_the_flag_off(env, monkeypatch):
    t = build_team(env)
    monkeypatch.setattr(settings, "LEADER_CAN_SEE_MEMBER_PAYMENTS", False)
    c = env["client"]
    tree = data(c.get(f"{TEAM}/tree", headers=t["ha"]))
    detail = data(c.get(f"{TEAM}/members/{t['left']}", headers=t["ha"]))
    table = c.get(f"{TEAM}/payments", headers=t["ha"]).json()
    act = data(c.get(f"{TEAM}/activity", headers=t["ha"]))
    assert tree["money_visible"] is False and detail["money_visible"] is False and table["meta"]["money_visible"] is False
    def keys(o, acc):
        if isinstance(o, dict):
            for k, v in o.items():
                acc.add(k)
                keys(v, acc)
        elif isinstance(o, list):
            for i in o:
                keys(i, acc)
        return acc
    all_keys = keys(tree, set()) | keys(detail, set()) | keys(table, set()) | keys(act, set())
    money_keys = {"agreed", "paid", "balance", "amount", "receipt_number", "collected_total", "balance_total", "overdue_total",
                  "overdue_amount", "paid_percent", "due", "pending"}
    assert not (all_keys & money_keys), all_keys & money_keys
    assert "RC-t1" not in str(detail)
    assert tree["summary"]["health"]["OVERDUE"] == 1 and detail["money"]["health"] == "OVERDUE"   # status still useful, no amounts


# ================================================================== downline activity
def test_activity_lists_least_active_first_and_scopes_to_own_team(env):
    t = build_team(env)
    S = env["Session"]()
    try:
        from backend.app.models.auth import User
        S.query(User).filter_by(id=uuid.UUID(t["uid_l"])).update({"last_login_at": datetime.now(timezone.utc) - timedelta(days=2)})
        S.query(User).filter_by(id=uuid.UUID(t["uid_c"])).update({"last_login_at": datetime.now(timezone.utc) - timedelta(days=90)})
        S.commit()
    finally:
        S.close()
    d = data(env["client"].get(f"{TEAM}/activity", headers=t["ha"]))
    assert d["members"] == 3 and d["active_members"] == 1 and d["inactive_members"] == 2 and d["window_days"] == 30
    ids = [p["registration_id"] for p in d["people"]]
    assert ids[-1] == t["left"] and t["other"] not in ids                      # most recently active last
    left = next(p for p in d["people"] if p["registration_id"] == t["left"])
    assert left["active"] is True and left["bookings"] == 1 and left["health"] == "OVERDUE"
    no_sensitive_keys(d)
