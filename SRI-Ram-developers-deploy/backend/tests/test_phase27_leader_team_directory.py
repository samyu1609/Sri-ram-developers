"""Phase 27 part 2: Leader team directory (all members), CSV export, per-payment receipt PDF.

NOT EXECUTED in the build sandbox (no fastapi / sqlalchemy / pytest there). Written to run with:
    pytest backend/tests/test_phase27_leader_team_directory.py
Real HTTP calls, real tokens, isolated SQLite DB (same fixtures as the Phase 25 team tests).
"""
import csv
import io
import uuid

import pytest

from backend.app.core.config import settings
from backend.app.models.financial import Payment
from phase18_support import PW, p18  # noqa: F401
from test_phase20_portfolio import leader_headers, seed
from test_phase25_leader_team import add_payment, build_team, data, no_sensitive_keys  # noqa: F401

TEAM = "/api/v1/leader/team"


@pytest.fixture()
def env(p18):
    return p18


def payment_id(env, receipt):
    S = env["Session"]()
    try:
        return str(S.query(Payment).filter_by(receipt_number=receipt).one().id)
    finally:
        S.close()


def csv_rows(resp):
    assert resp.status_code == 200, resp.text
    text = resp.content.decode("utf-8-sig")
    return list(csv.reader(io.StringIO(text)))


# ================================================================== access
def test_directory_endpoints_are_leader_only(env):
    c = env["client"]
    m = {"Authorization": "Bearer " + env["token_for"]("p18member@sriramcity.com", "MEMBER")}
    s = {"Authorization": "Bearer " + env["token_for"]("p18staff@sriramcity.com", "STAFF")}
    paths = ("/directory", "/directory.csv", "/payment-list", f"/payments/{uuid.uuid4()}/receipt.pdf")
    for path in paths:
        assert c.get(TEAM + path).status_code == 401
        assert c.get(TEAM + path, headers=m).status_code == 403
        assert c.get(TEAM + path, headers=s).status_code == 403


# ================================================================== directory content + isolation
def test_directory_lists_only_own_members_with_full_details(env):
    t = build_team(env)
    d = data(env["client"].get(f"{TEAM}/directory", headers=t["ha"]))
    assert d["team_size"] == 3 and d["shown"] == 3 and d["capacity"] == settings.MEMBER_MAX_PER_LEADER
    by_id = {i["registration_id"]: i for i in d["items"]}
    assert set(by_id) == {t["left"], t["right"], t["child"]}
    assert t["other"] not in str(d)                                      # Leader B's member never appears
    left, child = by_id[t["left"]], by_id[t["child"]]
    assert left["parent_is_leader"] is True and left["parent_member_login_id"] is None
    assert child["parent_member_login_id"] == left["member_login_id"] and child["parent_name"] == left["full_name"]
    assert child["level"] == 2 and child["side"] == "LEFT"
    assert left["health"] == "OVERDUE" and left["paid"] == "25000.00" and left["balance"] == "75000.00"
    assert by_id[t["right"]]["health"] == "NO_BOOKING" and by_id[t["right"]]["has_account"] is False
    assert left["joined_at"]
    # contact data is masked: the full mobile / e-mail local part never leaves the server
    assert "*" in left["mobile_masked"] and left["mobile_masked"].startswith("+91")
    assert "*" in left["email_masked"]
    assert "cust" not in left["email_masked"]
    no_sensitive_keys(d)
    other = data(env["client"].get(f"{TEAM}/directory", headers=t["hb"]))
    assert other["team_size"] == 1 and {i["registration_id"] for i in other["items"]} == {t["other"]}


def test_directory_filters_and_sort(env):
    t = build_team(env)
    c, h = env["client"], t["ha"]
    ids = lambda **q: [i["registration_id"] for i in data(c.get(f"{TEAM}/directory", headers=h, params=q))["items"]]  # noqa: E731
    assert ids(health="OVERDUE") == [t["left"]]
    assert ids(level=2) == [t["child"]]
    assert ids(side="RIGHT") == [t["right"]]
    assert ids(q="Child") == [t["child"]]
    assert ids(sort="health")[0] == t["left"]                             # worst first
    assert c.get(f"{TEAM}/directory", headers=h, params={"side": "UP"}).status_code == 422
    assert c.get(f"{TEAM}/directory", headers=h, params={"level": 9}).status_code == 422


def test_directory_returns_all_128_members_for_one_leader(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    seed(env, a["id"], settings.MEMBER_MAX_PER_LEADER, tree_level=3, placement_side="LEFT")
    seed(env, b["id"], 5, tree_level=3, placement_side="LEFT")
    d = data(env["client"].get(f"{TEAM}/directory", headers=ha))
    assert d["team_size"] == d["shown"] == len(d["items"]) == settings.MEMBER_MAX_PER_LEADER == 128
    assert len({i["member_login_id"] for i in d["items"]}) == 128
    assert data(env["client"].get(f"{TEAM}/directory", headers=hb))["shown"] == 5


def test_directory_hides_money_when_office_hides_it(env, monkeypatch):
    t = build_team(env)
    monkeypatch.setattr(settings, "LEADER_CAN_SEE_MEMBER_PAYMENTS", False)
    d = data(env["client"].get(f"{TEAM}/directory", headers=t["ha"]))
    assert d["money_visible"] is False
    for i in d["items"]:
        assert not {"paid", "balance", "agreed", "overdue_amount"} & set(i)
    rows = csv_rows(env["client"].get(f"{TEAM}/directory.csv", headers=t["ha"]))
    head = rows[0]
    for r in rows[1:]:
        for col in ("Agreed (INR)", "Paid (INR)", "Balance (INR)", "Overdue (INR)"):
            assert r[head.index(col)] == ""


# ================================================================== CSV
def test_directory_csv_is_scoped_masked_and_formula_injection_safe(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (evil,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT", name="=HYPERLINK(\"http://x\")")
    (plus,) = seed(env, a["id"], 1, tree_level=1, placement_side="RIGHT", name="+SUM(1)")
    (other,) = seed(env, b["id"], 1, tree_level=1, placement_side="LEFT", name="OtherLeaderMember")
    r = env["client"].get(f"{TEAM}/directory.csv", headers=ha)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"] and r.headers["cache-control"] == "no-store"
    rows = csv_rows(r)
    assert rows[0][:3] == ["Member ID", "Name", "Mobile (masked)"] and len(rows) == 3
    names = {row[1] for row in rows[1:]}
    assert all(not n.startswith(("=", "+", "-", "@")) for n in names)       # neutralised with a leading quote
    assert any(n.startswith("'=") for n in names) and any(n.startswith("'+") for n in names)
    assert "OtherLeaderMember" not in r.text
    assert not any(c.startswith(("=", "+", "-", "@")) for row in rows for c in row)


def test_directory_csv_honours_filters(env):
    t = build_team(env)
    rows = csv_rows(env["client"].get(f"{TEAM}/directory.csv", headers=t["ha"], params={"health": "OVERDUE"}))
    assert len(rows) == 2 and rows[1][rows[0].index("Payment health")] == "OVERDUE"
    assert rows[1][rows[0].index("Parent Member ID")] == "LEADER"


# ================================================================== receipts
def test_leader_gets_receipt_pdf_for_own_members_payment(env):
    t = build_team(env)
    pid = payment_id(env, "RC-t1")
    r = env["client"].get(f"{TEAM}/payments/{pid}/receipt.pdf", headers=t["ha"])
    assert r.status_code == 200, r.text
    assert r.headers["content-type"] == "application/pdf" and r.content.startswith(b"%PDF-")
    assert r.headers["cache-control"] == "no-store"


def test_receipt_of_another_leaders_member_is_404_same_as_unknown(env):
    t = build_team(env)
    pid = payment_id(env, "RC-t1")                                           # belongs to Leader A's member
    foreign = env["client"].get(f"{TEAM}/payments/{pid}/receipt.pdf", headers=t["hb"])
    unknown = env["client"].get(f"{TEAM}/payments/{uuid.uuid4()}/receipt.pdf", headers=t["hb"])
    assert foreign.status_code == 404 and unknown.status_code == 404
    assert foreign.json()["error"]["message"] == unknown.json()["error"]["message"]


def test_receipt_refused_for_unissued_payment_and_when_money_is_hidden(env, monkeypatch):
    t = build_team(env)
    add_payment(env, t["uid_l"], "BK-t1", status="PENDING", amount=1000, ref="TR-pending")
    S = env["Session"]()
    try:
        pending = str(S.query(Payment).filter_by(transaction_reference="TR-pending").one().id)
    finally:
        S.close()
    assert env["client"].get(f"{TEAM}/payments/{pending}/receipt.pdf", headers=t["ha"]).status_code == 409
    monkeypatch.setattr(settings, "LEADER_CAN_SEE_MEMBER_PAYMENTS", False)
    assert env["client"].get(f"{TEAM}/payments/{payment_id(env, 'RC-t1')}/receipt.pdf", headers=t["ha"]).status_code == 403


def test_payment_list_is_own_team_only_and_flags_receipts(env):
    t = build_team(env)
    add_payment(env, t["uid_l"], "BK-t1", status="PENDING", amount=1000, ref="TR-pending2")
    r = env["client"].get(f"{TEAM}/payment-list", headers=t["ha"])
    items = data(r)
    assert r.json()["meta"]["money_visible"] is True
    assert {i["member_login_id"] for i in items} <= {x["member_login_id"] for x in data(env["client"].get(f"{TEAM}/directory", headers=t["ha"]))["items"]}
    by_receipt = {i["receipt_number"]: i for i in items if i["receipt_number"]}
    assert set(by_receipt) == {"RC-t1", "RC-t2"} and all(i["receipt_available"] for i in by_receipt.values())
    assert any(i["status"] == "PENDING" and not i["receipt_available"] and i["receipt_number"] is None for i in items)
    assert data(env["client"].get(f"{TEAM}/payment-list", headers=t["hb"])) == []
