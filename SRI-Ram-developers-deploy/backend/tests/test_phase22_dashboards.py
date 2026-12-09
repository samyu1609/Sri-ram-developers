"""Phase 22 part 1: role dashboards. Real HTTP calls, real tokens, isolated SQLite file DB.

Run:  pytest backend/tests/test_phase22_dashboards.py
Every figure asserted here is computed from rows the test inserted itself, so a hard-coded / mock number would fail.
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest

from backend.app.models.document_record import DocumentRecord
from backend.app.models.enquiry import Enquiry
from backend.app.models.financial import Payment, PaymentRefundRequest
from backend.app.models.land import LandRecord, LayoutProject
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.site_visit import SiteVisit
from backend.app.models.system import AuditLog, Notification
from backend.app.services import dashboard_service as ds
from phase18_support import PW, p18  # noqa: F401
from test_phase20_portfolio import leader_headers, make_member, make_money, seed

DASH = "/api/v1/dashboard"
SENSITIVE = ("aadhaar", "pan_", "password", "token", "bank_account", "file_url", "hash")


@pytest.fixture()
def env(p18):
    return p18


def hdr(env, email, portal):
    return {"Authorization": "Bearer " + env["token_for"](email, portal)}


def get(env, which, headers, **params):
    return env["client"].get(f"{DASH}/{which}", params=params, headers=headers)


def data(resp):
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def ago(days=0, hours=0):
    return datetime.now(timezone.utc) - timedelta(days=days, hours=hours)


def add(env, *rows):
    S = env["Session"]()
    try:
        S.add_all(rows)
        S.commit()
    finally:
        S.close()


def no_sensitive_keys(obj, path=""):
    """Walk the JSON: no key may look like a secret / identity field."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            assert not any(s in k.lower() for s in SENSITIVE), f"{path}/{k}"
            no_sensitive_keys(v, f"{path}/{k}")
    elif isinstance(obj, list):
        for i in obj:
            no_sensitive_keys(i, path)


# ================================================================== access control
def test_each_dashboard_is_closed_to_the_wrong_role_and_to_anonymous(env):
    c = env["client"]
    a = hdr(env, "p18admin@sriramcity.com", "ADMIN")
    m = hdr(env, "p18member@sriramcity.com", "MEMBER")
    s = hdr(env, "p18staff@sriramcity.com", "STAFF")
    for role in ("admin", "leader", "member", "staff"):
        assert c.get(f"{DASH}/{role}").status_code == 401
    assert get(env, "admin", m).status_code == 403
    assert get(env, "admin", s).status_code == 403
    assert get(env, "staff", m).status_code == 403
    assert get(env, "member", s).status_code == 403
    assert get(env, "member", a).status_code in (403,)          # Admin is not a Member
    lead, hl = leader_headers(env, 1)
    assert get(env, "admin", hl).status_code == 403
    assert get(env, "member", hl).status_code == 403
    assert get(env, "staff", hl).status_code == 403


def test_there_is_no_role_switch_a_client_can_flip(env):
    lead, hl = leader_headers(env, 1)
    d = data(get(env, "leader", hl, role="ADMIN", leader_id=str(uuid.uuid4()), user_id=str(uuid.uuid4())))
    assert d["profile"]["login_id"] == lead["login_id"] and "leader_portfolio" not in d      # extra params change nothing


def test_dashboards_are_never_cached(env):
    r = get(env, "admin", hdr(env, "p18admin@sriramcity.com", "ADMIN"))
    assert r.headers["cache-control"] == "no-store"


# ================================================================== date range
def test_date_range_validation_and_defaults(env):
    a = hdr(env, "p18admin@sriramcity.com", "ADMIN")
    assert get(env, "admin", a, date_from="2026-12-10", date_to="2026-12-01").status_code == 422
    assert get(env, "admin", a, date_from="2024-01-01", date_to="2026-12-01").status_code == 422     # > 366 days
    assert get(env, "admin", a, date_from="not-a-date").status_code == 422
    d = data(get(env, "admin", a))
    assert d["range"]["days"] == ds.DEFAULT_RANGE_DAYS and d["range"]["timezone"] == "Asia/Kolkata"
    one = data(get(env, "admin", a, date_from="2026-12-01", date_to="2026-12-01"))
    assert one["range"]["days"] == 1 and len(one["charts"]["collections_by_day"]) == 1


def test_range_boundaries_are_ist_days_inclusive_of_the_last_day():
    r = ds.resolve_range(ds.date(2026, 12, 1), ds.date(2026, 12, 1))
    assert r.end - r.start == timedelta(days=1)
    assert r.start == datetime(2026, 11, 30, 18, 30, tzinfo=timezone.utc)       # 00:00 IST = 18:30 UTC the evening before


# ================================================================== ADMIN
def test_admin_numbers_equal_what_is_in_the_database(env):
    c, adm = env["client"], hdr(env, "p18admin@sriramcity.com", "ADMIN")
    l1, h1 = leader_headers(env, 1)
    l2, _ = leader_headers(env, 2)
    seed(env, l1["id"], 4)                                     # APPROVED
    seed(env, l1["id"], 3, status="PENDING_APPROVAL")
    seed(env, l2["id"], 2, status="PENDING_APPROVAL")
    seed(env, l2["id"], 1, status="REJECTED")
    ids = seed(env, l2["id"], 1)
    uid, _hm = make_member(env, ids[0], "A1")
    make_money(env, uid, "A1")                                 # 1 booking (25,000 paid) + verified payment of 25,000

    # extra money: a pending payment (to verify), an OLD verified payment (outside the default window), an approved refund
    S = env["Session"]()
    try:
        bk = S.query(PlotBooking).first()
        S.add_all([
            Payment(user_id=bk.buyer_user_id, booking_id=bk.id, transaction_reference="PEND-1", payment_stage="SALE_AGREEMENT_30",
                    amount=10000, payment_method="UPI", status="PENDING"),
            Payment(user_id=bk.buyer_user_id, booking_id=bk.id, receipt_number="RC-OLD", transaction_reference="OLD-1",
                    payment_stage="TOKEN_ADVANCE", amount=99999, payment_method="UPI", status="VERIFIED", verified_at=ago(days=200)),
        ])
        recent = S.query(Payment).filter_by(transaction_reference="TR-A1").one()
        recent.verified_at = ago(hours=2)
        S.flush()
        S.add(PaymentRefundRequest(payment_id=recent.id, booking_id=bk.id, amount=5000, reason="customer asked for refund",
                                   status="APPROVED", requested_by=bk.buyer_user_id, requested_at=ago(hours=3),
                                   decided_by=bk.buyer_user_id, decided_at=ago(hours=1)))
        S.add(PaymentRefundRequest(payment_id=recent.id, booking_id=bk.id, amount=1000, reason="second request waiting",
                                   status="PENDING", requested_by=bk.buyer_user_id, requested_at=ago(hours=1)))
        lp = S.query(LayoutProject).first()
        S.add_all([LandRecord(layout_project_id=lp.id, plot_number=f"X{i}", survey_number="1", area_sqft=100, price_per_sqft=10,
                              total_price=1000, status=st) for i, st in enumerate(("AVAILABLE", "AVAILABLE", "BLOCKED"))])
        S.add_all([Enquiry(prospect_name="E1", prospect_phone="9000000001", status="NEW"),
                   Enquiry(prospect_name="E2", prospect_phone="9000000002", status="CONVERTED"),
                   Enquiry(prospect_name="E-old", prospect_phone="9000000003", status="NEW", created_at=ago(days=90)),
                   SiteVisit(customer_name="V1", customer_phone="9000000001", project_name="Green", scheduled_datetime=ago(hours=1), status="COMPLETED")])
        S.add(BuyerProfile(buyer_code="BUY-K1", full_name="K", father_or_spouse_name="F", mobile_number="8800000001",
                           address="a", aadhaar_number="222233334444", kyc_status="UNDER_REVIEW"))
        S.commit()
    finally:
        S.close()

    d = data(get(env, "admin", adm))
    k = d["kpis"]
    assert k["total_leaders"] == 2
    assert k["active_leaders"] == k["total_leaders"]
    assert k["assigned_customers"] == 4 + 3 + 2 + 1             # APPROVED + PENDING live, REJECTED excluded
    assert k["pending_registrations"] == 3 + 2
    assert k["pending_buyer_kyc"] == 1
    assert k["pending_payment_verification"] == {"count": 1, "amount": "10000.00"}
    assert k["verified_collections"] == "25000.00"            # the 99,999 payment is outside the window
    assert k["refunds_approved"] == "5000.00" and k["net_collections"] == "20000.00"
    assert k["refunds_awaiting_approval"] == 1
    assert k["enquiries_in_range"] == 2                        # the 90-day-old one is outside
    assert k["site_visits_in_range"] == 1 and k["bookings_in_range"] == 1
    assert d["breakdowns"]["plots"]["AVAILABLE"] >= 2 and d["breakdowns"]["plots"]["BLOCKED"] >= 1
    assert k["plots_total"] == sum(d["breakdowns"]["plots"].values())
    assert sum(r["total"] for r in d["plot_availability_by_project"]) == k["plots_total"]
    # chart series agree with the KPI and are gap-free
    series = d["charts"]["collections_by_day"]
    assert len(series) == 30 and sum(float(x["amount"]) for x in series) == 25000.0
    assert sum(x["count"] for x in series) == 1


def test_admin_wide_range_includes_older_collections(env):
    adm = hdr(env, "p18admin@sriramcity.com", "ADMIN")
    l1, _ = leader_headers(env, 1)
    (cid,) = seed(env, l1["id"], 1)
    uid, _ = make_member(env, cid, "W1")
    make_money(env, uid, "W1")
    S = env["Session"]()
    try:
        p = S.query(Payment).first()
        p.verified_at = ago(days=200)
        S.commit()
    finally:
        S.close()
    assert data(get(env, "admin", adm))["kpis"]["verified_collections"] == "0.00"
    start = (datetime.now(timezone.utc) - timedelta(days=250)).date().isoformat()
    wide = data(get(env, "admin", adm, date_from=start))
    assert wide["kpis"]["verified_collections"] == "25000.00"


def test_admin_leader_portfolio_is_paginated_searchable_and_matches_counts(env):
    adm = hdr(env, "p18admin@sriramcity.com", "ADMIN")
    leaders = [leader_headers(env, n)[0] for n in (1, 2, 3)]
    for i, ld in enumerate(leaders):
        seed(env, ld["id"], i + 1)                              # 1, 2, 3 customers
    d = data(get(env, "admin", adm, leader_page=1, leader_page_size=2))
    p = d["leader_portfolio"]
    assert p["meta"]["total"] == 3 and p["meta"]["total_pages"] == 2 and len(p["items"]) == 2
    d2 = data(get(env, "admin", adm, leader_page=2, leader_page_size=2))
    assert len(d2["leader_portfolio"]["items"]) == 1
    every = {it["login_id"]: it["counts"]["assigned_customers"] for page in (d, d2) for it in page["leader_portfolio"]["items"]}
    assert every == {leaders[0]["login_id"]: 1, leaders[1]["login_id"]: 2, leaders[2]["login_id"]: 3}
    assert all(it["counts"]["capacity_limit"] == 128 for page in (d, d2) for it in page["leader_portfolio"]["items"])
    hit = data(get(env, "admin", adm, leader_q=leaders[1]["login_id"]))
    assert [i["login_id"] for i in hit["leader_portfolio"]["items"]] == [leaders[1]["login_id"]]
    assert get(env, "admin", adm, leader_page_size=101).status_code == 422
    assert get(env, "admin", adm, leader_status="NOPE").status_code == 422


def test_admin_audit_alerts_follow_the_stated_rules_and_hide_values(env):
    adm = hdr(env, "p18admin@sriramcity.com", "ADMIN")
    add(env,
        AuditLog(action="LOGIN_FAILED", entity_name="users", new_values={"identifier": "secret@x.com"}),
        AuditLog(action="REFRESH_REUSE_DETECTED", entity_name="auth_refresh_tokens"),
        AuditLog(action="CREATE", entity_name="plot_bookings", new_values={"aadhaar": "123412341234"}),
        AuditLog(action="LOGIN_FAILED", entity_name="users", created_at=ago(days=100)))     # outside the window
    d = data(get(env, "admin", adm))
    al = d["audit_alerts"]
    assert al["counts"].get("LOGIN_FAILED") == 1 and al["counts"].get("REFRESH_REUSE_DETECTED") == 1
    assert "CREATE" not in al["counts"]                        # ordinary writes are activity, not alerts
    sev = {r["action"]: r["severity"] for r in al["latest"]}
    assert sev["REFRESH_REUSE_DETECTED"] == "HIGH" and sev["LOGIN_FAILED"] == "LOW"
    assert any(r["action"] == "CREATE" for r in d["recent_activity"])
    no_sensitive_keys(d)
    assert "123412341234" not in str(d) and "secret@x.com" not in str(d)       # old/new values are never returned


# ================================================================== LEADER
def test_leader_dashboard_is_own_data_only_with_capacity_out_of_128(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    seed(env, a["id"], 5)
    seed(env, a["id"], 2, status="PENDING_APPROVAL")
    seed(env, a["id"], 1, status="REJECTED")
    seed(env, b["id"], 9)
    d = data(get(env, "leader", ha))
    assert d["profile"]["login_id"] == a["login_id"] and d["profile"]["reference_id"] == a["reference_id"]
    assert d["capacity"]["label"] == "7 / 128" and d["capacity"]["available_capacity"] == 121
    assert d["kpis"]["pending_registrations"] == 2
    assert d["registrations"]["by_status"]["REJECTED"] == 1
    assert d["registrations"]["by_kyc_status"]["VERIFIED"] == 5 and d["registrations"]["by_kyc_status"]["UNDER_REVIEW"] == 2
    assert data(get(env, "leader", hb))["capacity"]["label"] == "9 / 128"
    assert d["meetings"]["available"] is True and d["meetings"]["upcoming"] == [] and d["reports"]["available"] is True   # part 2
    no_sensitive_keys(d)


def test_leader_dashboard_network_levels_and_member_collections_are_own_data_only(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (left,) = seed(env, a["id"], 1, tree_level=1, placement_side="LEFT")
    seed(env, a["id"], 1, tree_level=1, placement_side="RIGHT")
    seed(env, a["id"], 1, tree_level=2, placement_side="LEFT", parent_registration_id=uuid.UUID(left))
    seed(env, b["id"], 1, tree_level=1, placement_side="LEFT")
    uid, _ = make_member(env, left, "n1")
    make_money(env, uid, "n1")
    d = data(get(env, "leader", ha))
    net = d["network"]
    assert net["placed_members"] == 3 and net["deepest_level"] == 2
    assert net["levels"][0] == {"level": 1, "filled": 2, "slots": 2}
    assert net["levels"][1] == {"level": 2, "filled": 1, "slots": 4} and len(net["levels"]) == 7
    assert net["direct"] == {"left": 1, "right": 1, "filled": 2, "slots": 2}
    col = d["collections"]
    assert col["collected_total"] == "25000.00" and col["paying_members"] == 1 and col["by_status"]["VERIFIED"] == 1
    assert sum(r["count"] for r in d["charts"]["collections_by_day"]) == 1
    assert sum(r["count"] for r in d["charts"]["registrations_by_day"]) == 3
    other = data(get(env, "leader", hb))
    assert other["network"]["placed_members"] == 1 and other["collections"]["collected_total"] == "0.00"
    no_sensitive_keys(d)


def test_leader_sees_enquiries_and_visits_only_for_customers_who_verified_the_contact(env):
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (mine,) = seed(env, a["id"], 1)
    (theirs,) = seed(env, b["id"], 1)
    (unverified,) = seed(env, a["id"], 1, mobile_verified_at=None, email_verified_at=None, mobile="+919000000099", email="nv@example.com")
    S = env["Session"]()
    try:
        from backend.app.models.member_onboarding import MemberRegistration
        my = S.get(MemberRegistration, uuid.UUID(mine))
        th = S.get(MemberRegistration, uuid.UUID(theirs))
        S.add_all([
            Enquiry(prospect_name="mine", prospect_phone=my.mobile[3:], status="NEW"),               # 10-digit form
            Enquiry(prospect_name="mine2", prospect_phone=my.mobile, status="CONTACTED"),            # +91 form
            Enquiry(prospect_name="theirs", prospect_phone=th.mobile[3:], status="NEW"),
            Enquiry(prospect_name="nv", prospect_phone="9000000099", status="NEW"),                  # contact never verified
            SiteVisit(customer_name="mine", customer_phone=my.mobile[3:], project_name="Green",
                      scheduled_datetime=datetime.now(timezone.utc) + timedelta(days=2), status="SCHEDULED"),
            SiteVisit(customer_name="theirs", customer_phone=th.mobile[3:], project_name="Green",
                      scheduled_datetime=datetime.now(timezone.utc) + timedelta(days=2), status="SCHEDULED"),
        ])
        S.commit()
    finally:
        S.close()
    d = data(get(env, "leader", ha, date_to=str((datetime.now(timezone.utc) + timedelta(days=5)).date())))
    assert d["kpis"]["enquiries_in_range"] == 2 and d["enquiries"]["NEW"] == 1 and d["enquiries"]["CONTACTED"] == 1
    assert d["kpis"]["site_visits_in_range"] == 1 and len(d["site_visits"]["upcoming"]) == 1
    assert "0000" not in d["site_visits"]["upcoming"][0]["customer_phone_masked"] or "*" in d["site_visits"]["upcoming"][0]["customer_phone_masked"]
    assert unverified not in str(d)


def test_leader_own_bookings_only_when_authorised(env, monkeypatch):
    a, ha = leader_headers(env, 1)
    d = data(get(env, "leader", ha))
    assert d["own_bookings"]["authorized"] is True and d["own_bookings"]["by_status"]["BOOKED"] == 0
    from backend.app.core import roles
    for r in ("LEADER", "RERA_AGENT"):          # LEADER and RERA_AGENT are one compatibility group
        monkeypatch.setitem(roles.ROLE_PERMISSIONS, r, roles.ROLE_PERMISSIONS[r] - {"bookings:read_own"})
    S = env["Session"]()                      # the seeded Role also carries the permission as a database row: revoke that too
    try:
        from backend.app.models.auth import Role
        role = S.query(Role).filter_by(name="LEADER").one()
        role.permissions = [p for p in role.permissions if p.code != "bookings:read_own"]
        S.commit()
    finally:
        S.close()
    d = data(get(env, "leader", ha))
    assert d["own_bookings"] == {"authorized": False}


def test_leader_notifications_block_counts_unread(env):
    a, ha = leader_headers(env, 1)
    S = env["Session"]()
    try:
        from backend.app.models.leader_account import LeaderAccount
        uid = S.query(LeaderAccount).filter_by(login_id=a["login_id"]).one().user_id
        for i in range(7):
            S.add(Notification(user_id=uid, title=f"N{i}", message="m", notification_type="INFO", is_read=(i < 2)))
        S.commit()
    finally:
        S.close()
    n = data(get(env, "leader", ha))["notifications"]
    assert n["unread_count"] >= 5 and len(n["latest"]) == 5


# ================================================================== MEMBER
def test_member_dashboard_shows_own_money_documents_and_receipts_only(env):
    a, _ = leader_headers(env, 1)
    c1, c2 = seed(env, a["id"], 2)
    u1, h1 = make_member(env, c1, "M1")
    u2, h2 = make_member(env, c2, "M2")
    make_money(env, u1, "M1")
    make_money(env, u2, "M2", plot_no="P2")
    S = env["Session"]()
    try:
        bk = S.query(PlotBooking).filter_by(buyer_user_id=uuid.UUID(u1)).one()
        S.add(Payment(user_id=uuid.UUID(u1), booking_id=bk.id, transaction_reference="PEND-M1", payment_stage="SALE_AGREEMENT_30",
                      amount=7000, payment_method="UPI", status="PENDING"))
        S.add(SiteVisit(user_id=uuid.UUID(u1), customer_name="M", customer_phone="9000000050", project_name="Green",
                        scheduled_datetime=datetime.now(timezone.utc) + timedelta(days=1), status="SCHEDULED"))
        S.commit()
    finally:
        S.close()
    d = data(get(env, "member", h1))
    k = d["kpis"]
    assert k["bookings"] == 1 and k["paid_total"] == "25000.00" and k["pending_balance"] == "75000.00" and k["agreed_total"] == "100000.00"
    assert k["payments_pending_verification"] == 1 and k["receipts_issued"] == 1
    refs = {p["reference"] for p in d["payments"]["ledger"]}
    assert refs == {"TR-M1", "PEND-M1"} and "TR-M2" not in refs               # the other member's ledger is invisible
    series = d["charts"]["payments_by_day"]
    assert sum(r["count"] for r in series) == 1 and sum(float(r["amount"]) for r in series) == 25000.0   # verified only, own only
    by_ref = {p["reference"]: p for p in d["payments"]["ledger"]}
    assert by_ref["TR-M1"]["receipt_number"] == "RC-M1" and by_ref["PEND-M1"]["receipt_number"] is None     # no receipt before verification
    assert d["documents"]["by_status"]["PENDING"] == 1
    assert d["service_requests"]["soil_tests"] == {"PENDING": 1} and d["service_requests"]["total"] == 1
    assert d["site_visits"]["by_status"]["SCHEDULED"] == 1 and len(d["site_visits"]["upcoming"]) == 1
    assert d["profile"]["leader"]["reference_id"] == a["reference_id"]
    assert d["bookings"]["latest"][0]["plot_number"].endswith("M1")
    no_sensitive_keys(d)
    assert "secret_M1" not in str(d)                                            # document file locations never leave the server
    assert data(get(env, "member", h2))["kpis"]["paid_total"] == "25000.00"


def test_member_with_nothing_yet_gets_zeros_not_errors(env):
    a, _ = leader_headers(env, 1)
    (c,) = seed(env, a["id"], 1)
    _, h = make_member(env, c, "Z1")
    d = data(get(env, "member", h))
    assert d["kpis"]["bookings"] == 0 and d["kpis"]["paid_total"] == "0.00" and d["payments"]["ledger"] == []


# ================================================================== STAFF
def test_staff_sees_only_assigned_work_and_optional_queues_need_permission(env):
    sid = env["make_user"]("st1@sriramcity.com", ["STAFF"], login_id="EMP-S1")
    oid = env["make_user"]("st2@sriramcity.com", ["STAFF"], login_id="EMP-S2")
    hs, ho = hdr(env, "st1@sriramcity.com", "STAFF"), hdr(env, "st2@sriramcity.com", "STAFF")
    S = env["Session"]()
    try:
        S.add_all([
            Enquiry(prospect_name="mine-new", prospect_phone="9111111111", status="NEW", assigned_staff_id=uuid.UUID(sid)),
            Enquiry(prospect_name="mine-contacted", prospect_phone="9111111112", status="CONTACTED", assigned_staff_id=uuid.UUID(sid)),
            Enquiry(prospect_name="mine-done", prospect_phone="9111111113", status="CONVERTED", assigned_staff_id=uuid.UUID(sid)),
            Enquiry(prospect_name="not-mine", prospect_phone="9111111114", status="NEW", assigned_staff_id=uuid.UUID(oid)),
            SiteVisit(customer_name="v-mine", customer_phone="9111111111", project_name="G", status="SCHEDULED", assigned_staff_id=uuid.UUID(sid),
                      scheduled_datetime=datetime.now(timezone.utc) + timedelta(hours=5)),
            SiteVisit(customer_name="v-other", customer_phone="9111111119", project_name="G", status="SCHEDULED", assigned_staff_id=uuid.UUID(oid),
                      scheduled_datetime=datetime.now(timezone.utc) + timedelta(hours=5)),
        ])
        S.commit()
    finally:
        S.close()
    end = str((datetime.now(timezone.utc) + timedelta(days=2)).date())
    d = data(get(env, "staff", hs, date_to=end))
    assert d["assigned_enquiries"]["by_status"]["NEW"] == 1 and d["assigned_enquiries"]["open"] == 2
    assert {f["name"] for f in d["assigned_enquiries"]["follow_ups"]} == {"mine-new", "mine-contacted"}
    assert [v["customer"] for v in d["site_visits"]["upcoming"]] == ["v-mine"]
    assert all("*" in f["phone_masked"] for f in d["assigned_enquiries"]["follow_ups"])
    assert d["daily_summary"]["enquiries_touched"] == 3 and d["daily_summary"]["payments_verified"] is None
    # STAFF holds buyers:read / documents:read / bookings:read but NOT payments:verify
    assert d["payment_verification_queue"] == {"authorized": False}
    assert d["registration_queue"]["authorized"] is True and d["document_tasks"]["authorized"] is True
    assert data(get(env, "staff", ho, date_to=end))["assigned_enquiries"]["by_status"]["NEW"] == 1
    no_sensitive_keys(d)


def test_payment_queue_appears_for_accounts_only(env):
    a, _ = leader_headers(env, 1)
    (c,) = seed(env, a["id"], 1)
    uid, _ = make_member(env, c, "Q1")
    make_money(env, uid, "Q1")
    S = env["Session"]()
    try:
        bk = S.query(PlotBooking).first()
        S.add_all([Payment(user_id=bk.buyer_user_id, booking_id=bk.id, transaction_reference=f"Q-{i}", payment_stage="SALE_AGREEMENT_30",
                           amount=1000 * (i + 1), payment_method="UPI", status="PENDING") for i in range(3)])
        S.commit()
    finally:
        S.close()
    env["make_user"]("acc1@sriramcity.com", ["ACCOUNTS"], login_id="EMP-A1")
    env["make_user"]("st9@sriramcity.com", ["STAFF"], login_id="EMP-S9")
    acc = data(get(env, "staff", hdr(env, "acc1@sriramcity.com", "STAFF")))["payment_verification_queue"]
    assert acc["authorized"] is True and acc["pending"] == 3 and acc["pending_amount"] == "6000.00" and len(acc["oldest"]) == 3
    st = data(get(env, "staff", hdr(env, "st9@sriramcity.com", "STAFF")))
    assert st["payment_verification_queue"] == {"authorized": False}
    assert "Q-0" not in str(st)                               # an unauthorised queue is never queried or leaked


def test_staff_registration_queue_is_masked_and_carries_no_identity_data(env):
    a, _ = leader_headers(env, 1)
    seed(env, a["id"], 2, status="PENDING_APPROVAL", submitted_at=datetime.now(timezone.utc))
    env["make_user"]("st3@sriramcity.com", ["STAFF"], login_id="EMP-S3")
    d = data(get(env, "staff", hdr(env, "st3@sriramcity.com", "STAFF")))
    q = d["registration_queue"]
    assert q["waiting"] == 2 and len(q["oldest"]) == 2
    assert all("*" in r["mobile_masked"] or "X" in r["mobile_masked"].upper() for r in q["oldest"])
    assert "example.com" not in str(d)                         # no e-mail addresses
    no_sensitive_keys(d)
