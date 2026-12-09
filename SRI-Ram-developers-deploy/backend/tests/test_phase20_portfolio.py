"""Phase 20 - Leader Customer Portfolio, Member self-view, Admin Master View, reassignment, exports.

Every test drives the real FastAPI app over HTTP with real tokens against an isolated SQLite file DB.
Bulk customers are inserted directly (the OTP onboarding flow is covered by the Phase 19 tests).
"""
import io
import itertools
import json
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from backend.app.core.config import settings
from backend.app.models.document_record import DocumentRecord
from backend.app.models.enquiry import Enquiry
from backend.app.models.financial import FinancialTransaction, Payment
from backend.app.models.land import LandRecord, LayoutProject
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.leader_account import LeaderAccount
from backend.app.models.member_onboarding import LeaderInvitation, MemberRegistration
from backend.app.models.membership import BuyerProfile
from backend.app.models.soil import SoilTestRequest
from backend.app.models.system import AuditLog, Notification
from phase18_support import PW, p18  # noqa: F401

LEAD = "/api/v1/leader/portfolio"
MEM = "/api/v1/member/portfolio"
ADM = "/api/v1/admin/portfolio"
_seq = itertools.count(1)


@pytest.fixture()
def env(p18):
    return p18


# ------------------------------------------------------------------ helpers
def leader_headers(env, n):
    d, pw = env["make_active"](n)
    r = env["login"](d["login_id"], "LEADER", pw)
    assert r.status_code == 200, r.text
    return d, {"Authorization": "Bearer " + r.json()["data"]["access_token"]}


def _invitation(S, leader_id):
    inv = S.query(LeaderInvitation).filter_by(leader_account_id=leader_id, revoked_at=None).first()
    if inv is None:
        inv = LeaderInvitation(leader_account_id=leader_id, token_hash=uuid.uuid4().hex + uuid.uuid4().hex,
                               expires_at=datetime.now(timezone.utc) + timedelta(days=30))
        S.add(inv)
        S.flush()
    return inv


def seed(env, leader_id, n, *, status="APPROVED", name="Cust", **over):
    """Insert n registrations owned by leader_id; returns their ids."""
    S = env["Session"]()
    try:
        inv = _invitation(S, uuid.UUID(str(leader_id)))
        ids = []
        for _ in range(n):
            k = next(_seq)
            now = datetime.now(timezone.utc)
            kw = dict(leader_account_id=uuid.UUID(str(leader_id)), invitation_id=inv.id, access_token_hash=uuid.uuid4().hex + uuid.uuid4().hex,
                      status=status, full_name=f"{name} {k}", mobile=f"+919{k:09d}", email=f"cust{k}@example.com", city="Erode",
                      state="Tamil Nadu", mobile_verified_at=now, email_verified_at=now, consent_accepted_at=now,
                      member_login_id=f"MB-202612-{k:04d}" if status == "APPROVED" else None, version=1)
            kw.update(over)
            r = MemberRegistration(**kw)
            S.add(r)
            S.flush()
            ids.append(str(r.id))
        S.commit()
        return ids
    finally:
        S.close()


def make_member(env, reg_id, tag):
    """Give an APPROVED registration a real MEMBER login. Returns (user_id, headers)."""
    login = f"MB-9{tag}".upper()   # login IDs are matched upper-case
    uid = env["make_user"](f"member_{tag}@example.com", ["MEMBER"], login_id=login)
    S = env["Session"]()
    try:
        S.query(MemberRegistration).filter_by(id=uuid.UUID(reg_id)).update({"user_id": uuid.UUID(uid)})
        S.commit()
    finally:
        S.close()
    r = env["login"](login, "MEMBER")
    assert r.status_code == 200, r.text
    return uid, {"Authorization": "Bearer " + r.json()["data"]["access_token"]}


def make_money(env, uid, tag, *, plot_no="P1"):
    """One booking + verified payment + ledger row + KYC doc + soil request for user uid."""
    S = env["Session"]()
    try:
        u = uuid.UUID(uid)
        lp = S.query(LayoutProject).first() or LayoutProject(project_code="LP-1", name="Green Layout", dtcp_approval_number="D1",
                                                              tnrera_registration_number="R1", village="V", survey_numbers="1", location="L")
        S.add(lp); S.flush()
        plot = LandRecord(layout_project_id=lp.id, plot_number=f"{plot_no}-{tag}", survey_number="1", area_sqft=1000,
                          price_per_sqft=100, total_price=100000)
        bp = BuyerProfile(user_id=u, buyer_code=f"BUY-{tag}", full_name=f"Buyer {tag}", father_or_spouse_name="F",
                          mobile_number=f"88{next(_seq):08d}", address="addr", aadhaar_number=f"2{next(_seq):011d}", kyc_status="VERIFIED")
        S.add_all([plot, bp]); S.flush()
        bk = PlotBooking(booking_number=f"BK-{tag}", plot_id=plot.id, buyer_id=bp.id, buyer_user_id=u,
                         booking_date=datetime.now(timezone.utc), agreed_total_price=100000, total_paid_amount=25000, pending_balance=75000)
        S.add(bk); S.flush()
        pay = Payment(user_id=u, booking_id=bk.id, receipt_number=f"RC-{tag}", transaction_reference=f"TR-{tag}",
                      payment_stage="TOKEN_ADVANCE", amount=25000, payment_method="UPI", status="VERIFIED")
        S.add(pay); S.flush()
        S.add_all([FinancialTransaction(payment_id=pay.id, booking_id=bk.id, user_id=u, transaction_type="TOKEN_RECEIPT", amount=25000,
                                        booking_paid_after=25000, booking_balance_after=75000, reference_number=f"FT-{tag}", receipt_number=f"RC-{tag}"),
                   DocumentRecord(title=f"KYC {tag}", document_type="KYC_PAN", buyer_id=bp.id, approval_number=f"A-{tag}",
                                  issuing_authority="Self", file_url=f"/private/secret_{tag}.pdf", is_public=False),
                   SoilTestRequest(user_id=u, customer_name=f"Buyer {tag}", customer_phone="9000000000", site_location="Perundurai")])
        S.commit()
    finally:
        S.close()


def ids_of(resp):
    assert resp.status_code == 200, resp.text
    return {c["id"] for c in resp.json()["data"]}


# ================================================================== LEADER OWNERSHIP
def test_leader_sees_only_own_customers_with_accurate_counts(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    a_ids = seed(env, a["id"], 5) + seed(env, a["id"], 2, status="PENDING_APPROVAL") + seed(env, a["id"], 1, status="REJECTED")
    b_ids = seed(env, b["id"], 4)
    r = c.get(f"{LEAD}/customers?page_size=100", headers=ha)
    assert r.status_code == 200
    assert {x["id"] for x in r.json()["data"]} == set(a_ids)
    assert r.json()["meta"]["total"] == 8
    assert not (set(b_ids) & {x["id"] for x in r.json()["data"]})
    me = c.get(f"{LEAD}/me", headers=ha).json()["data"]
    assert me["counts"]["assigned_customers"] == 7            # REJECTED does not occupy a slot
    assert me["counts"]["by_status"]["REJECTED"] == 1 and me["counts"]["available_capacity"] == 121
    assert c.get(f"{LEAD}/me", headers=hb).json()["data"]["counts"]["assigned_customers"] == 4


def test_foreign_and_unknown_customer_ids_are_indistinguishable_404(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (b_cust,) = seed(env, b["id"], 1)
    foreign = c.get(f"{LEAD}/customers/{b_cust}", headers=ha)
    unknown = c.get(f"{LEAD}/customers/{uuid.uuid4()}", headers=ha)
    assert foreign.status_code == unknown.status_code == 404
    assert foreign.json() == unknown.json()                    # no existence oracle
    assert c.get(f"{LEAD}/customers/{b_cust}", headers=hb).status_code == 200


def test_leader_cannot_widen_scope_with_query_parameters(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    seed(env, a["id"], 2)
    b_ids = seed(env, b["id"], 3)
    for qs in (f"leader_id={b['id']}", f"leader_account_id={b['id']}", "q=Cust&leader_id=" + b["id"]):
        got = ids_of(c.get(f"{LEAD}/customers?{qs}", headers=ha))
        assert not (got & set(b_ids))


def test_leader_cannot_reassign_or_manage_leaders(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    (cust,) = seed(env, a["id"], 1)
    body = {"to_leader_id": b["id"], "reason": "Leader tries to move a customer", "approval_reference": "SELF-1"}
    assert c.post(f"{ADM}/customers/{cust}/reassign", json=body, headers=ha).status_code == 403
    assert c.post(f"{LEAD}/customers/{cust}/reassign", json=body, headers=ha).status_code in (404, 405)
    assert c.post("/api/v1/admin/leaders", json={}, headers=ha).status_code == 403          # cannot create Leaders
    assert c.get(f"{ADM}/leaders", headers=ha).status_code == 403
    assert c.get(f"{ADM}/customers", headers=ha).status_code == 403
    assert c.get(f"{ADM}/reassignments", headers=ha).status_code == 403
    still = c.get(f"{LEAD}/customers/{cust}", headers=ha)
    assert still.status_code == 200


def test_leader_and_member_portfolio_routes_are_read_only_and_not_a_tree():
    from backend.app.api.v1.endpoints import portfolio
    for router in (portfolio.leader, portfolio.member):
        for route in router.routes:
            assert route.methods <= {"GET"}, f"{route.path} allows {route.methods}"
    paths = " ".join(r.path for r in portfolio.leader.routes + portfolio.member.routes + portfolio.admin.routes).lower()
    for banned in ("downline", "upline", "sponsor", "commission", "reward", "tree", "placement"):
        assert banned not in paths
    from backend.app.models.portfolio import CustomerReassignment
    cols = {c.name for c in CustomerReassignment.__table__.columns}
    assert not cols & {"parent_leader_id", "sponsor_id", "commission", "reward_amount", "level"}


def test_suspended_leader_loses_portfolio_access(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    seed(env, a["id"], 1)
    assert c.get(f"{LEAD}/customers", headers=ha).status_code == 200
    S = env["Session"]()
    S.query(LeaderAccount).filter_by(id=uuid.UUID(a["id"])).update({"status": "SUSPENDED"})
    S.commit(); S.close()
    assert c.get(f"{LEAD}/customers", headers=ha).status_code == 403


def test_leader_responses_carry_no_sensitive_data(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    (cust,) = seed(env, a["id"], 1, aadhaar_enc="enc1:SECRET", aadhaar_last4="1234", pan_enc="enc1:SECRET2",
                   bank_account_enc="enc1:SECRET3", bank_account_last4="7890", bank_ifsc="HDFC0001234",
                   address_line1="12 Private Lane", dob="1990-01-01", access_token_hash="h" * 64)
    uid = env["make_user"]("sens@example.com", ["MEMBER"], login_id="MB-SENS")
    S = env["Session"](); S.query(MemberRegistration).filter_by(id=uuid.UUID(cust)).update({"user_id": uuid.UUID(uid)}); S.commit(); S.close()
    make_money(env, uid, "S1")
    blob = "".join([c.get(f"{LEAD}/customers", headers=ha).text, c.get(f"{LEAD}/customers/{cust}", headers=ha).text,
                    c.get(f"{LEAD}/me", headers=ha).text]).lower()
    blob = blob.replace("password_set", "")          # onboarding-step boolean (no value), the only legitimate match
    for needle in ("aadhaar", "pan_", "bank", "ifsc", "secret", "password", "token", "12 private lane", "1990-01-01",
                   "file_url", "/private/", "agreed_total_price", "total_paid_amount", "1234", "7890"):
        assert needle not in blob, needle
    cust_row = c.get(f"{LEAD}/customers", headers=ha).json()["data"][0]
    assert "*" in cust_row["mobile_masked"] and "*" in cust_row["email_masked"]
    assert cust_row["mobile_masked"] != f"+919{1:09d}"


def test_no_store_headers_on_personal_data(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    (cust,) = seed(env, a["id"], 1)
    for url in (f"{LEAD}/me", f"{LEAD}/customers", f"{LEAD}/customers/{cust}"):
        assert c.get(url, headers=ha).headers["cache-control"] == "no-store"


# ================================================================== PAGINATION, 128 CAP, SEARCH
def test_128_customers_paginate_without_unbounded_load(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    ids = seed(env, a["id"], 128)
    r1 = c.get(f"{LEAD}/customers?page_size=100", headers=ha).json()
    r2 = c.get(f"{LEAD}/customers?page_size=100&page=2", headers=ha).json()
    assert len(r1["data"]) == 100 and len(r2["data"]) == 28
    assert r1["meta"]["total"] == r2["meta"]["total"] == 128 and r1["meta"]["total_pages"] == 2
    assert {x["id"] for x in r1["data"]} | {x["id"] for x in r2["data"]} == set(ids)    # no gaps, no duplicates
    assert not ({x["id"] for x in r1["data"]} & {x["id"] for x in r2["data"]})
    assert c.get(f"{LEAD}/customers?page_size=101", headers=ha).status_code == 422
    assert c.get(f"{LEAD}/customers?page_size=0", headers=ha).status_code == 422
    assert c.get(f"{LEAD}/customers?page=0", headers=ha).status_code == 422
    me = c.get(f"{LEAD}/me", headers=ha).json()["data"]["counts"]
    assert me["assigned_customers"] == 128 and me["available_capacity"] == 0


def test_search_filters(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    (x,) = seed(env, a["id"], 1, name="Meenakshi")
    (y,) = seed(env, a["id"], 1, name="Karthik", status="PENDING_APPROVAL")
    (z,) = seed(env, a["id"], 1, name="Old Customer", created_at=datetime(2025, 1, 15, tzinfo=timezone.utc))
    S = env["Session"](); mid = S.get(MemberRegistration, uuid.UUID(x)).member_login_id; mob = S.get(MemberRegistration, uuid.UUID(y)).mobile; S.close()
    g = lambda qs: ids_of(c.get(f"{LEAD}/customers?{qs}", headers=ha))  # noqa: E731
    assert g(f"q={mid}") == {x}
    assert g("q=meena") == {x}                                   # case-insensitive partial name
    assert g(f"q={mob[-8:]}") == {y}                             # mobile digits
    assert g("status=PENDING_APPROVAL") == {y}
    assert g("kyc_status=UNDER_REVIEW") == {y} and g("kyc_status=VERIFIED") == {x, z}
    assert g("registered_from=2025-01-01&registered_to=2025-01-31") == {z}
    assert g("registered_from=2025-01-15&registered_to=2025-01-15") == {z}      # inclusive day
    assert g("q=%25") == set() and g("q=_") == set()                          # LIKE wildcards are literal
    assert c.get(f"{LEAD}/customers?registered_from=2026-02-01&registered_to=2026-01-01", headers=ha).status_code == 422
    assert c.get(f"{LEAD}/customers?status=BOGUS", headers=ha).status_code == 422


# ================================================================== CUSTOMER DETAIL
def test_leader_detail_shows_progress_and_activity_but_no_amounts(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    (cust,) = seed(env, a["id"], 1)
    uid = env["make_user"]("d1@example.com", ["MEMBER"], login_id="MB-D1")
    S = env["Session"]()
    reg = S.get(MemberRegistration, uuid.UUID(cust)); reg.user_id = uuid.UUID(uid)
    S.add(Enquiry(prospect_name="x", prospect_phone=reg.mobile[3:], interested_project="Green Layout", status="NEW"))
    S.add(Enquiry(prospect_name="stranger", prospect_phone="9111111111", interested_project="Other", status="NEW"))
    S.commit(); S.close()
    make_money(env, uid, "D1")
    d = c.get(f"{LEAD}/customers/{cust}", headers=ha).json()["data"]
    assert d["onboarding"]["percent"] == 100 and d["kyc_status"] == "VERIFIED" and d["buyer_kyc_status"] == "VERIFIED"
    assert d["enquiries"]["total"] == 1 and d["enquiries"]["items"][0]["project"] == "Green Layout"
    assert d["bookings"]["total"] == 1 and d["bookings"]["items"][0]["booking_number"] == "BK-D1"
    assert d["service_requests"]["total"] == 1 and d["service_requests"]["items"][0]["kind"] == "SOIL_TEST"
    assert "agreed_total_price" not in d["bookings"]["items"][0]
    adm = c.get(f"{ADM}/customers/{cust}", headers=env["admin"]).json()["data"]
    assert adm["bookings"]["items"][0]["agreed_total_price"] == "100000.00" and adm["leader"]["reference_id"] == a["reference_id"]


def test_enquiries_match_only_verified_contacts(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    (cust,) = seed(env, a["id"], 1, mobile_verified_at=None, email_verified_at=None)
    S = env["Session"]()
    reg = S.get(MemberRegistration, uuid.UUID(cust))
    S.add(Enquiry(prospect_name="x", prospect_phone=reg.mobile[3:], prospect_email=reg.email, status="NEW"))
    S.commit(); S.close()
    assert c.get(f"{LEAD}/customers/{cust}", headers=ha).json()["data"]["enquiries"]["total"] == 0
    S = env["Session"](); S.query(MemberRegistration).filter_by(id=uuid.UUID(cust)).update({"mobile_verified_at": datetime.now(timezone.utc)}); S.commit(); S.close()
    assert c.get(f"{LEAD}/customers/{cust}", headers=ha).json()["data"]["enquiries"]["total"] == 1


# ================================================================== MEMBER SELF-VIEW
def test_member_sees_only_own_records_and_assigned_leader(env):
    c = env["client"]
    a, _ = leader_headers(env, 1)
    r1, r2 = seed(env, a["id"], 2)
    u1, h1 = make_member(env, r1, "1")
    u2, h2 = make_member(env, r2, "2")
    make_money(env, u1, "M1"); make_money(env, u2, "M2")
    for path, key in (("bookings", "booking_number"), ("receipts", "receipt_number"), ("transactions", "receipt_number")):
        mine1 = c.get(f"{MEM}/{path}", headers=h1).json()
        mine2 = c.get(f"{MEM}/{path}", headers=h2).json()
        assert mine1["meta"]["total"] == 1 and mine2["meta"]["total"] == 1
        assert mine1["data"][0][key].endswith("M1") or mine1["data"][0][key].endswith("-M1")
        assert mine2["data"][0][key].endswith("M2")
    docs = c.get(f"{MEM}/documents", headers=h1)
    assert docs.json()["meta"]["total"] == 1 and "file_url" not in docs.text and "secret_" not in docs.text
    assert "M2" not in docs.text and "BK-M2" not in c.get(f"{MEM}/bookings", headers=h1).text
    svc = c.get(f"{MEM}/service-requests", headers=h1).json()["data"]
    assert svc["soil_tests"]["total"] == 1
    prof = c.get(f"{MEM}/profile", headers=h1).json()["data"]
    assert prof["assigned_leader"]["reference_id"] == a["reference_id"] and "email" not in prof["assigned_leader"]
    assert "*" in prof["assigned_leader"]["mobile_masked"]
    assert "cust" not in c.get(f"{MEM}/profile", headers=h1).text.replace(prof["email"], "")     # no other member data
    assert c.get(f"{MEM}/bookings?user_id={u2}", headers=h1).json()["data"][0]["booking_number"] == "BK-M1"   # id params ignored


def test_member_cannot_reach_leader_or_admin_views(env):
    c = env["client"]
    a, _ = leader_headers(env, 1)
    (r1,) = seed(env, a["id"], 1)
    _, h1 = make_member(env, r1, "1")
    for url in (f"{LEAD}/customers", f"{LEAD}/me", f"{LEAD}/export", f"{ADM}/summary", f"{ADM}/leaders", f"{ADM}/customers",
                f"{ADM}/export", f"{ADM}/reassignments"):
        assert c.get(url, headers=h1).status_code == 403, url
    assert c.get(f"{MEM}/profile").status_code == 401                                   # anonymous
    assert c.get(f"{LEAD}/customers").status_code == 401


def test_leader_and_staff_cannot_use_member_endpoints(env):
    c = env["client"]
    _, ha = leader_headers(env, 1)
    env["make_user"]("staffp20@example.com", ["STAFF"], login_id="EMP-P20")
    hs = {"Authorization": "Bearer " + env["token_for"]("staffp20@example.com", "STAFF")}
    for h in (ha, hs):
        assert c.get(f"{MEM}/bookings", headers=h).status_code == 403
        assert c.get(f"{ADM}/customers", headers=h).status_code == 403
        assert c.post(f"{ADM}/customers/{uuid.uuid4()}/reassign", headers=h,
                      json={"to_leader_id": str(uuid.uuid4()), "reason": "not allowed here", "approval_reference": "X-1"}).status_code == 403


def test_member_without_registration_record_still_safe(env):
    c = env["client"]
    env["make_user"]("legacy@example.com", ["MEMBER"], login_id="MB-LEGACY")
    h = {"Authorization": "Bearer " + env["token_for"]("legacy@example.com", "MEMBER")}
    prof = c.get(f"{MEM}/profile", headers=h).json()["data"]
    assert prof["assigned_leader"] is None
    assert c.get(f"{MEM}/bookings", headers=h).json()["meta"]["total"] == 0


# ================================================================== ADMIN MASTER VIEW
def test_admin_sees_all_32_leaders_with_accurate_counts_and_pagination(env):
    c = env["client"]
    leaders = [env["create"](n) for n in range(1, 33)]
    seed(env, leaders[0]["id"], 3); seed(env, leaders[0]["id"], 2, status="PENDING_APPROVAL"); seed(env, leaders[0]["id"], 1, status="REJECTED")
    seed(env, leaders[31]["id"], 128)
    r = c.get(f"{ADM}/leaders?page_size=100", headers=env["admin"]).json()
    assert r["meta"]["total"] == 32 and len(r["data"]) == 32
    by_id = {x["id"]: x for x in r["data"]}
    first = by_id[leaders[0]["id"]]["counts"]
    assert first["assigned_customers"] == 5 and first["by_status"]["REJECTED"] == 1 and first["available_capacity"] == 123
    assert by_id[leaders[31]["id"]]["counts"]["available_capacity"] == 0
    assert by_id[leaders[5]["id"]]["counts"]["assigned_customers"] == 0
    p = [c.get(f"{ADM}/leaders?page_size=10&page={i}", headers=env["admin"]).json() for i in (1, 2, 3, 4)]
    assert [len(x["data"]) for x in p] == [10, 10, 10, 2] and p[0]["meta"]["total_pages"] == 4
    assert len({y["id"] for x in p for y in x["data"]}) == 32
    s = c.get(f"{ADM}/summary", headers=env["admin"]).json()["data"]
    assert s["total_leaders"] == 32 and s["assigned_customers"] == 133 and s["leaders_at_capacity"] == 1
    assert s["customers_by_status"]["REJECTED"] == 1
    assert c.get(f"{ADM}/leaders?page_size=101", headers=env["admin"]).status_code == 422


def test_admin_expands_leader_and_searches_across_leaders(env):
    c = env["client"]
    a, b = env["create"](1), env["create"](2)
    (x,) = seed(env, a["id"], 1, name="Lakshmi"); (y,) = seed(env, b["id"], 1, name="Lakshmi Devi"); seed(env, b["id"], 2)
    adm = env["admin"]
    assert len(c.get(f"{ADM}/leaders/{b['id']}/customers", headers=adm).json()["data"]) == 3
    assert c.get(f"{ADM}/leaders/{b['id']}/customers", headers=adm).json()["meta"]["total"] == 3
    found = c.get(f"{ADM}/customers?q=Lakshmi", headers=adm).json()["data"]
    assert {f["id"] for f in found} == {x, y}
    assert {f["leader"]["reference_id"] for f in found} == {a["reference_id"], b["reference_id"]}
    only_b = ids_of(c.get(f"{ADM}/customers?q=Lakshmi&leader_id={b['id']}", headers=adm))
    assert only_b == {y}
    assert c.get(f"{ADM}/leaders/{uuid.uuid4()}/customers", headers=adm).status_code == 404
    assert c.get(f"{ADM}/leaders?q={a['reference_id']}", headers=adm).json()["meta"]["total"] == 1


# ================================================================== REASSIGNMENT
def reassign(env, cust, to_id, reason="Customer relocated to the Salem region", ref="APR-2026-001", headers=None):
    return env["client"].post(f"{ADM}/customers/{cust}/reassign", headers=headers or env["admin"],
                              json={"to_leader_id": to_id, "reason": reason, "approval_reference": ref})


def test_reassignment_moves_ownership_and_writes_ledger_audit_and_notices(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    b, hb = leader_headers(env, 2)
    (cust,) = seed(env, a["id"], 1)
    assert c.get(f"{LEAD}/customers/{cust}", headers=ha).status_code == 200
    r = reassign(env, cust, b["id"])
    assert r.status_code == 200, r.text
    assert c.get(f"{LEAD}/customers/{cust}", headers=ha).status_code == 404          # old owner loses access at once
    assert c.get(f"{LEAD}/customers/{cust}", headers=hb).status_code == 200          # new owner gains it
    assert c.get(f"{LEAD}/me", headers=ha).json()["data"]["counts"]["assigned_customers"] == 0
    assert c.get(f"{LEAD}/me", headers=hb).json()["data"]["counts"]["assigned_customers"] == 1
    hist = c.get(f"{ADM}/customers/{cust}/reassignments", headers=env["admin"]).json()["data"]
    assert len(hist) == 1 and hist[0]["from_leader"]["reference_id"] == a["reference_id"] and hist[0]["to_leader"]["reference_id"] == b["reference_id"]
    assert hist[0]["reason"].startswith("Customer relocated") and hist[0]["approval_reference"] == "APR-2026-001" and hist[0]["approved_by"]["login_id"] == "ADM-P18"
    S = env["Session"]()
    log = S.query(AuditLog).filter_by(action="CUSTOMER_REASSIGNED", entity_id=cust).one()
    assert log.old_values["leader_reference_id"] == a["reference_id"] and log.new_values["leader_reference_id"] == b["reference_id"]
    assert log.new_values["ledger_id"] == hist[0]["id"] and log.new_values["reason"]
    assert S.query(Notification).filter_by(notification_type="PORTFOLIO").count() == 2
    S.close()
    assert reassign(env, cust, a["id"], ref="APR-2026-002").status_code == 200       # can move back; ledger keeps both
    assert c.get(f"{ADM}/customers/{cust}/reassignments", headers=env["admin"]).json()["meta"]["total"] == 2
    assert c.get(f"{ADM}/reassignments?leader_id={a['id']}", headers=env["admin"]).json()["meta"]["total"] == 2


def test_reassignment_validation_rules(env):
    a, _ = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    inactive = env["create"](3)                                 # DRAFT leader: not active
    (cust,) = seed(env, a["id"], 1)
    (rej,) = seed(env, a["id"], 1, status="REJECTED")
    assert reassign(env, cust, b["id"], reason="short").status_code == 422
    assert reassign(env, cust, b["id"], reason="          ").status_code == 422
    assert reassign(env, cust, b["id"], ref="").status_code == 422
    assert env["client"].post(f"{ADM}/customers/{cust}/reassign", headers=env["admin"], json={"to_leader_id": b["id"]}).status_code == 422
    assert reassign(env, cust, a["id"]).status_code == 409                          # already theirs
    assert reassign(env, cust, inactive["id"]).status_code == 409                   # target not ACTIVE
    assert reassign(env, cust, str(uuid.uuid4())).status_code == 404
    assert reassign(env, str(uuid.uuid4()), b["id"]).status_code == 404
    assert reassign(env, rej, b["id"]).status_code == 409                           # only live records move
    S = env["Session"]()
    assert S.get(MemberRegistration, uuid.UUID(cust)).leader_account_id == uuid.UUID(a["id"])      # nothing moved
    assert S.execute(text("select count(*) from customer_reassignments")).scalar() == 0
    S.close()


def test_reassignment_respects_target_capacity_of_128(env):
    a, _ = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    seed(env, b["id"], 128)
    (cust,) = seed(env, a["id"], 1)
    r = reassign(env, cust, b["id"])
    assert r.status_code == 409 and r.json()["error"]["code"] == "LEADER_CAPACITY_REACHED"
    S = env["Session"]()                                         # REJECTED/WITHDRAWN free slots, so a 128th live record still fits
    S.query(MemberRegistration).filter_by(leader_account_id=uuid.UUID(b["id"])).limit(1)
    first = S.query(MemberRegistration).filter_by(leader_account_id=uuid.UUID(b["id"])).first()
    first.status = "WITHDRAWN"; S.commit(); S.close()
    assert reassign(env, cust, b["id"]).status_code == 200


def test_reassignment_requires_admin_permission(env):
    a, ha = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    (cust,) = seed(env, a["id"], 1)
    env["make_user"]("acc20@example.com", ["ACCOUNTS"], login_id="ACC-P20")
    env["make_user"]("dir20@example.com", ["DIRECTOR"], login_id="DIR-P20")
    for email, portal in (("acc20@example.com", "STAFF"), ("dir20@example.com", "ADMIN")):
        r = env["login"](email, portal)
        if r.status_code != 200:                                  # portal refuses this role: also a pass (no token)
            continue
        h = {"Authorization": "Bearer " + r.json()["data"]["access_token"]}
        assert reassign(env, cust, b["id"], headers=h).status_code == 403
        assert env["client"].get(f"{ADM}/customers", headers=h).status_code == 403
    assert env["client"].post(f"{ADM}/customers/{cust}/reassign", json={}).status_code == 401
    S = env["Session"](); assert S.get(MemberRegistration, uuid.UUID(cust)).leader_account_id == uuid.UUID(a["id"]); S.close()


def test_ledger_is_append_only_at_database_and_api_level(env):
    c = env["client"]
    a, _ = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    (cust,) = seed(env, a["id"], 1)
    assert reassign(env, cust, b["id"]).status_code == 200
    S = env["Session"]()
    for sql in ("update customer_reassignments set reason = 'tampered reason text'", "delete from customer_reassignments"):
        with pytest.raises(DBAPIError):
            S.execute(text(sql)); S.commit()
        S.rollback()
    with pytest.raises(DBAPIError):                               # also blocks deleting the customer or a Leader out from under it
        S.execute(text("delete from member_registrations")); S.commit()
    S.rollback()
    assert S.execute(text("select count(*) from customer_reassignments")).scalar() == 1
    S.close()
    row_id = c.get(f"{ADM}/reassignments", headers=env["admin"]).json()["data"][0]["id"]
    for verb in (c.put, c.patch, c.delete):
        assert verb(f"{ADM}/reassignments/{row_id}", headers=env["admin"]).status_code in (404, 405)


# ================================================================== EXPORTS
def test_admin_exports_csv_xlsx_pdf_masked_and_audited(env):
    c = env["client"]
    a, b = env["create"](1), env["create"](2)
    seed(env, a["id"], 3, name="=HYPERLINK(\"http://evil\")"); seed(env, b["id"], 2, aadhaar_enc="enc1:X", aadhaar_last4="4321", pan_enc="enc1:Y",
                                                                        bank_account_enc="enc1:Z", bank_account_last4="8765")
    adm = env["admin"]
    r = c.get(f"{ADM}/export?format=csv", headers=adm)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv") and "attachment" in r.headers["content-disposition"]
    assert r.headers["cache-control"] == "no-store"
    text_ = r.content.decode("utf-8-sig")
    lines = text_.strip().splitlines()
    assert len(lines) == 1 + 5 and "Leader reference" in lines[0]
    assert "'=HYPERLINK" in text_ and ",=HYPERLINK" not in text_                     # formula injection neutralised
    for needle in ("4321", "8765", "aadhaar", "enc1", "+919", "@example.com"):
        assert needle.lower() not in text_.lower() or needle == "@example.com" and "*" in text_
    assert "+919000000001" not in text_
    only_b = c.get(f"{ADM}/export?format=csv&leader_id={b['id']}", headers=adm).content.decode("utf-8-sig").strip().splitlines()
    assert len(only_b) == 3
    x = c.get(f"{ADM}/export?format=xlsx", headers=adm)
    from openpyxl import load_workbook
    ws = load_workbook(io.BytesIO(x.content)).active
    assert ws.max_row == 6 and x.content[:2] == b"PK"
    p = c.get(f"{ADM}/export?format=pdf", headers=adm)
    assert p.status_code == 200 and p.content[:4] == b"%PDF" and p.headers["content-type"] == "application/pdf"
    S = env["Session"]()
    logs = S.query(AuditLog).filter_by(action="PORTFOLIO_EXPORTED").all()
    assert len(logs) == 4 and {l.new_values["format"] for l in logs} == {"csv", "xlsx", "pdf"} and all(l.new_values["masked"] for l in logs)
    S.close()
    assert c.get(f"{ADM}/export?format=exe", headers=adm).status_code == 422


def test_leader_export_is_own_rows_only(env):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    b, _ = leader_headers(env, 2)
    seed(env, a["id"], 2, name="Mine"); seed(env, b["id"], 3, name="Theirs")
    for fmt in ("csv", "xlsx", "pdf"):
        r = c.get(f"{LEAD}/export?format={fmt}&leader_id={b['id']}", headers=ha)
        assert r.status_code == 200
    body = c.get(f"{LEAD}/export?format=csv", headers=ha).content.decode("utf-8-sig")
    assert "Mine" in body and "Theirs" not in body and "Leader reference" not in body
    assert len(body.strip().splitlines()) == 3


def test_export_permission_and_size_cap(env, monkeypatch):
    c = env["client"]
    a, ha = leader_headers(env, 1)
    (r1,) = seed(env, a["id"], 1)
    _, hm = make_member(env, r1, "1")
    assert c.get(f"{ADM}/export", headers=ha).status_code == 403
    assert c.get(f"{ADM}/export", headers=hm).status_code == 403
    assert c.get(f"{LEAD}/export", headers=hm).status_code == 403
    assert c.get(f"{ADM}/export").status_code == 401
    seed(env, a["id"], 6)
    monkeypatch.setattr(settings, "PORTFOLIO_EXPORT_MAX_ROWS", 5)
    r = c.get(f"{ADM}/export?format=csv", headers=env["admin"])
    assert r.status_code == 422 and r.json()["error"]["code"] == "EXPORT_TOO_LARGE"
    S = env["Session"](); n = S.query(AuditLog).filter_by(action="PORTFOLIO_EXPORTED").count(); S.close()
    assert n == 0                                                   # refused exports are not logged as successful


# ================================================================== MIGRATION CHAIN
def test_alembic_has_single_head_and_phase20_is_in_history():
    import pathlib
    from alembic.config import Config
    from alembic.script import ScriptDirectory
    root = pathlib.Path(__file__).resolve().parents[1]
    cfg = Config(str(root / "alembic.ini"))
    cfg.set_main_option("script_location", str(root / "alembic"))
    heads = ScriptDirectory.from_config(cfg).get_heads()
    assert heads == ["l8m9n0o1p2q3"]            # Order-no/announcements migration (Phase 26) is the current head.
    assert ScriptDirectory.from_config(cfg).get_revision("e5f6a7b8c9d0").down_revision == "d4e5f6a7b8c9"
    assert ScriptDirectory.from_config(cfg).get_revision("d4e5f6a7b8c9").down_revision == "c3d4e5f6a7b8"
