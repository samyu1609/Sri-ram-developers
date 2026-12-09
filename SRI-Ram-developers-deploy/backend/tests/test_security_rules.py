"""Validation, RBAC authorisation, concurrency booking lock, and payment milestone tests.

Run from repo root: python -m pytest backend/tests -v
"""
import concurrent.futures
import os
import tempfile
import threading
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from uuid import UUID, uuid4
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.exc import IntegrityError

from backend.app.api.deps import require_permissions, require_roles
from backend.app.core.database import Base, build_engine, get_db
from backend.app.core.exceptions import ForbiddenException
from backend.app.core.roles import SUPER_ADMIN, has_permission, normalize_roles
from backend.app.core.security import create_access_token, get_password_hash
from backend.app.main import app
from backend.app.models.auth import Role, User, UserProfile
from backend.app.models.channel_partner import ChannelPartner
from backend.app.models.document_record import DocumentRecord
from backend.app.models.land import LandRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.models.system import AuditLog
from backend.app.schemas.enquiry import EnquiryCreate, EnquiryUpdate
from backend.app.schemas.enterprise import BrokerageCalculateRequest, BuyerProfileCreate, ChannelPartnerCreate
from backend.app.schemas.land import LandRecordCreate
from backend.app.schemas.user import UserCreate
from backend.app.services.id_sequence_service import next_leader_id, next_member_id
from backend.app.services.reference_id_service import new_referral_reference_id
from backend.app.models.registration import RegistrationActivationToken, RegistrationApprovalHistory
from backend.scripts.seed_initial_roles import seed_roles_and_permissions


def _user(*roles):
    return SimpleNamespace(
        roles=[SimpleNamespace(name=r, permissions=[]) for r in roles],
        is_active=True,
    )


def test_register_cannot_request_roles():
    u = UserCreate(email="a@b.com", full_name="Test User", password="longenough1", role_names=["SUPER_ADMIN"])
    assert not hasattr(u, "role_names")


def test_require_roles_and_permissions_enforced():
    admin_check = require_roles(["SUPER_ADMIN", "ADMIN"])
    with pytest.raises(ForbiddenException):
        admin_check(user=_user("CUSTOMER"))
    with pytest.raises(ForbiddenException):
        admin_check(user=_user("SALES_EXEC"))
    assert admin_check(user=_user("ADMIN"))

    finance_perm = require_permissions("payments:verify")
    with pytest.raises(ForbiddenException):
        finance_perm(user=_user("SALES_EXEC"))
    with pytest.raises(ForbiddenException):
        finance_perm(user=_user("RERA_AGENT"))
    assert finance_perm(user=_user("ACCOUNTS"))


def test_legacy_roles_map_to_portals_without_expanding_privilege():
    assert normalize_roles(["RERA_AGENT"]) == {"LEADER", "RERA_AGENT"}
    assert normalize_roles(["CUSTOMER"]) == {"CUSTOMER", "MEMBER"}
    assert normalize_roles(["SALES_EXEC"]) == {"SALES_EXEC", "STAFF"}
    assert has_permission(["SALES_EXEC"], "buyers:create")
    assert not has_permission(["SALES_EXEC"], "users:manage")
    assert not has_permission(["SALES_EXEC"], "payments:verify")
    assert not has_permission(["CUSTOMER"], "brokerage:read_own")


@pytest.mark.parametrize("phone,ok", [("9791666137", True), ("+91 97916 66137", True), ("1234567890", False), ("98765", False)])
def test_enquiry_phone_validation(phone, ok):
    kwargs = dict(prospect_name="Test Name", prospect_phone=phone)
    if ok:
        assert EnquiryCreate(**kwargs).prospect_phone == "9791666137"
    else:
        with pytest.raises(ValidationError):
            EnquiryCreate(**kwargs)


def test_enquiry_status_whitelist():
    with pytest.raises(ValidationError):
        EnquiryUpdate(status="HACKED")


def test_land_defaults_and_validation():
    rec = LandRecordCreate(
        layout_project_id=uuid4(),
        survey_number="12/3",
        plot_number="7",
        area_sqft=Decimal("1500"),
        facing_direction="NORTH_EAST",
        road_width_ft=Decimal("30"),
        price_per_sqft=Decimal("1200"),
    )
    assert (rec.status, rec.legal_clearance_status) == ("AVAILABLE", "VERIFIED")
    with pytest.raises(ValidationError):
        LandRecordCreate(
            layout_project_id=uuid4(),
            survey_number="1",
            plot_number="1",
            area_sqft=Decimal("0"),
            price_per_sqft=Decimal("1"),
        )
    with pytest.raises(ValidationError):
        LandRecordCreate(
            layout_project_id=uuid4(),
            survey_number="1",
            plot_number="1",
            area_sqft=Decimal("1000"),
            price_per_sqft=Decimal("100"),
            status="SOLD_OUT",
        )


def test_single_level_brokerage_rate_bounds():
    ok = BrokerageCalculateRequest(booking_id=uuid4(), brokerage_rate_percent=Decimal("3.50"))
    assert ok.brokerage_rate_percent == Decimal("3.50")

    with pytest.raises(ValidationError):
        BrokerageCalculateRequest(booking_id=uuid4(), brokerage_rate_percent=Decimal("1.50"))
    with pytest.raises(ValidationError):
        BrokerageCalculateRequest(booking_id=uuid4(), brokerage_rate_percent=Decimal("5.50"))

    with pytest.raises(ValidationError):
        ChannelPartnerCreate(rera_registration_number="TN/AG/100", pan_number="BADPAN", default_brokerage_rate=Decimal("3.00"))


def test_buyer_profile_kyc_validation_and_masking():
    buyer = BuyerProfileCreate(
        full_name="Karthik Raja",
        father_or_spouse_name="Raja",
        mobile_number="9876543210",
        address="Perundurai Main Road, Erode",
        aadhaar_number="1234 5678 9012",
        pan_number="abcde1234f",
        bank_ifsc="sbin0001234",
    )
    assert buyer.aadhaar_number == "123456789012"
    assert buyer.pan_number == "ABCDE1234F"
    assert buyer.bank_ifsc == "SBIN0001234"


# ==============================================================================
# INTEGRATION TESTS: CONCURRENT LOCKING, PAYMENT MILESTONES & RBAC ENFORCEMENT
# ==============================================================================
@pytest.fixture()
def isolated_erp_env():
    """Spin up an isolated file-backed SQLite DB & FastAPI TestClient per test."""
    tmp = tempfile.NamedTemporaryFile(prefix="src_pytest_", suffix=".db", delete=False)
    tmp.close()
    sqlite_url = f"sqlite:///{tmp.name.replace(os.sep, '/')}"
    test_engine = build_engine(sqlite_url)
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    db = TestSessionLocal()
    try:
        seed_roles_and_permissions(db)
        sa_role = db.query(Role).filter(Role.name == SUPER_ADMIN).first()
        admin = User(
            email="superadmin@sriramcity.com",
            phone="9791666137",
            full_name="Super Admin",
            hashed_password=get_password_hash("SuperAdminPass123!"),
            is_active=True,
            is_verified=True,
            roles=[sa_role],
        )
        db.add(admin)
        db.flush()
        db.add(UserProfile(user_id=admin.id))
        db.commit()
    finally:
        db.close()


    def _override_get_db():
        s = TestSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    client = TestClient(app)

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "superadmin@sriramcity.com", "password": "SuperAdminPass123!"},
    )
    assert login_res.status_code == 200
    admin_headers = {"Authorization": f"Bearer {login_res.json()['data']['access_token']}"}

    def _create_user_with_role(email: str, full_name: str, phone: str, role_name: str | None = None):
        approved = TestSessionLocal()
        try:
            customer_role = approved.query(Role).filter(Role.name == "CUSTOMER").first()
            approved_user = User(
                email=email.lower(), phone=phone, full_name=full_name,
                hashed_password=get_password_hash("StrongPassword123!"),
                is_active=True, is_verified=True, roles=[customer_role],
            )
            approved.add(approved_user)
            approved.flush()
            approved.add(UserProfile(user_id=approved_user.id))
            user_id = str(approved_user.id)
            approved.commit()
        finally:
            approved.close()
        if role_name and role_name != "CUSTOMER":
            assign = client.patch(
                f"/api/v1/auth/users/{user_id}/role",
                params={"role_name": role_name, "replace_existing": True},
                headers=admin_headers,
            )
            assert assign.status_code == 200, assign.text
        tok_res = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "StrongPassword123!"},
        )
        assert tok_res.status_code == 200
        return user_id, {"Authorization": f"Bearer {tok_res.json()['data']['access_token']}"}


    def _seed_project_and_plot(code: str = "SRC-T1", plot_no: str = "Plot-101"):
        proj = client.post(
            "/api/v1/land/projects",
            json={
                "project_code": code,
                "name": f"Royal Enclave {code}",
                "dtcp_approval_number": f"DTCP/{code}/2026",
                "tnrera_registration_number": f"TN/10/Layout/{code}",
                "village": "Perundurai",
                "survey_numbers": "142/2",
                "location": "Chinna Madathupalayam, Perundurai",
            },
            headers=admin_headers,
        )
        assert proj.status_code == 201, proj.text
        proj_id = proj.json()["data"]["id"]
        plot = client.post(
            "/api/v1/land",
            json={
                "layout_project_id": proj_id,
                "plot_number": plot_no,
                "survey_number": "142/2A",
                "area_sqft": "1200.00",
                "price_per_sqft": "1500.00",
                "facing_direction": "EAST",
            },
            headers=admin_headers,
        )
        assert plot.status_code == 201, plot.text
        return proj_id, plot.json()["data"]

    try:
        yield {
            "client": client,
            "SessionLocal": TestSessionLocal,
            "admin_headers": admin_headers,
            "create_user": _create_user_with_role,
            "seed_plot": _seed_project_and_plot,
        }
    finally:
        client.close()
        app.dependency_overrides.clear()
        test_engine.dispose()
        if os.path.exists(tmp.name):
            os.remove(tmp.name)


def test_concurrent_plot_booking_lock_single_winner(isolated_erp_env):
    """Verify simultaneous plot booking requests allow only one winner and reject the second cleanly."""
    client = isolated_erp_env["client"]
    SessionLocal = isolated_erp_env["SessionLocal"]
    _, plot = isolated_erp_env["seed_plot"]("LOCK1", "Plot-L1")

    _, hdr1 = isolated_erp_env["create_user"]("buyer1@sriramcity.com", "Buyer One", "9842200001")
    _, hdr2 = isolated_erp_env["create_user"]("buyer2@sriramcity.com", "Buyer Two", "9842200002")

    b1 = client.post(
        "/api/v1/membership/buyers",
        json={
            "full_name": "Buyer One",
            "father_or_spouse_name": "Father One",
            "mobile_number": "9842200001",
            "address": "Perundurai Road, Erode",
            "aadhaar_number": "111122223333",
        },
        headers=hdr1,
    )
    b2 = client.post(
        "/api/v1/membership/buyers",
        json={
            "full_name": "Buyer Two",
            "father_or_spouse_name": "Father Two",
            "mobile_number": "9842200002",
            "address": "Perundurai Road, Erode",
            "aadhaar_number": "444455556666",
        },
        headers=hdr2,
    )
    assert b1.status_code == 201 and b2.status_code == 201

    barrier = threading.Barrier(2)

    def _book(headers):
        local_client = TestClient(app)
        try:
            barrier.wait(timeout=5)
            resp = local_client.post(
                "/api/v1/land-allocation/book",
                json={"plot_id": plot["id"]},
                headers=headers,
            )
            return resp.status_code
        finally:
            local_client.close()

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(_book, hdr1)
        f2 = pool.submit(_book, hdr2)
        statuses = sorted([f1.result(), f2.result()])

    assert statuses == [201, 409], f"Expected [201, 409] under lock, got {statuses}"

    db = SessionLocal()
    try:
        from uuid import UUID

        active_bookings = (
            db.query(PlotBooking)
            .filter(
                PlotBooking.plot_id == UUID(plot["id"]),
                PlotBooking.booking_status != "CANCELLED",
            )
            .all()
        )
        assert len(active_bookings) == 1
        refreshed_plot = db.query(LandRecord).filter(LandRecord.id == active_bookings[0].plot_id).first()
        assert refreshed_plot.status == "BOOKED"
    finally:
        db.close()


def test_payment_milestone_balances_and_overpayment_rejected(isolated_erp_env):
    """Verify milestone tranche math, verified payment balance updates, and overpayment blocking."""
    client = isolated_erp_env["client"]
    admin_headers = isolated_erp_env["admin_headers"]
    _, plot = isolated_erp_env["seed_plot"]("PAY1", "Plot-P1")  # 1200 * 1500 = 1,800,000.00

    _, buyer_hdr = isolated_erp_env["create_user"]("paybuyer@sriramcity.com", "S. Kavitha", "9842200010")
    _, acc_hdr = isolated_erp_env["create_user"](
        "accounts1@sriramcity.com", "Accounts Officer", "9842200011", "ACCOUNTS"
    )

    buy = client.post(
        "/api/v1/membership/buyers",
        json={
            "full_name": "S. Kavitha",
            "father_or_spouse_name": "Subramanian",
            "mobile_number": "9842200010",
            "address": "Kumaran Nagar, Perundurai",
            "aadhaar_number": "222233334444",
        },
        headers=buyer_hdr,
    )
    assert buy.status_code == 201

    blk = client.post(
        "/api/v1/land-allocation/block",
        json={"plot_id": plot["id"], "hold_hours": 48},
        headers=buyer_hdr,
    )
    assert blk.status_code == 201, blk.text
    booking = blk.json()["data"]
    booking_id = booking["id"]
    assert Decimal(booking["agreed_total_price"]) == Decimal("1800000.00")
    assert Decimal(booking["pending_balance"]) == Decimal("1800000.00")

    ms_res = client.get(f"/api/v1/stages/bookings/{booking_id}/milestones", headers=buyer_hdr)
    assert ms_res.status_code == 200
    milestones = ms_res.json()["data"]["milestones"]
    assert len(milestones) == 4
    assert sum(Decimal(m["due_amount"]) for m in milestones) == Decimal("1800000.00")

    # Overpayment exceeds pending balance -> rejected 400
    over = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": booking_id,
            "payment_stage": "TOKEN_ADVANCE",
            "amount": 1900000,
            "payment_method": "UPI",
            "transaction_reference": "UPI-OVER-001",
        },
        headers=buyer_hdr,
    )
    assert over.status_code == 400

    # Valid Token Advance payment (Cash 1,80,000) + Accounts verification
    p1 = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": booking_id,
            "payment_stage": "TOKEN_ADVANCE",
            "amount": 180000,
            "payment_method": "CASH",
            "transaction_reference": "CASH-TOK-001",
        },
        headers=buyer_hdr,
    )
    assert p1.status_code == 201, p1.text
    duplicate_reference = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": booking_id,
            "payment_stage": "TOKEN_ADVANCE",
            "amount": 100,
            "payment_method": "UPI",
            "transaction_reference": "CASH-TOK-001",
        },
        headers=buyer_hdr,
    )
    assert duplicate_reference.status_code == 409
    v1 = client.patch(
        f"/api/v1/financial/payments/{p1.json()['data']['id']}/verify",
        params={"status_update": "VERIFIED"},
        headers=acc_hdr,
    )
    assert v1.status_code == 200
    # Phase 21 part 2: no receipt at submission, one number issued by verification
    assert p1.json()["data"]["receipt_number"] is None
    assert v1.json()["data"]["receipt_number"].startswith("SRC-RCPT-")

    # Cannot mark REGISTERED while pending balance > 0
    premature_reg = client.patch(
        f"/api/v1/land-allocation/{booking_id}/status",
        json={
            "booking_status": "REGISTERED",
            "patta_number": "PATTA-001",
            "sale_deed_number": "DEED-001",
        },
        headers=admin_headers,
    )
    assert premature_reg.status_code == 400

    # Partial payment + final balance settlement
    p2 = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": booking_id,
            "payment_stage": "SALE_AGREEMENT_30",
            "amount": 360000,
            "payment_method": "NEFT",
            "transaction_reference": "NEFT-AGMT-002",
        },
        headers=acc_hdr,
    )
    assert p2.status_code == 201
    assert client.patch(
        f"/api/v1/financial/payments/{p2.json()['data']['id']}/verify",
        params={"status_update": "VERIFIED"},
        headers=acc_hdr,
    ).status_code == 200

    p3 = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": booking_id,
            "payment_stage": "DEVELOPMENT_REGISTRATION_70",
            "amount": 1260000,
            "payment_method": "RTGS",
            "transaction_reference": "RTGS-REG-003",
        },
        headers=acc_hdr,
    )
    assert p3.status_code == 201
    assert client.patch(
        f"/api/v1/financial/payments/{p3.json()['data']['id']}/verify",
        params={"status_update": "VERIFIED"},
        headers=acc_hdr,
    ).status_code == 200

    summary = client.get(f"/api/v1/financial/bookings/{booking_id}/summary", headers=buyer_hdr).json()["data"]
    assert Decimal(summary["total_paid_amount"]) == Decimal("1800000.00")
    assert Decimal(summary["pending_balance"]) == Decimal("0.00")
    assert all(
        m["status"] == "PAID" for m in summary["milestones"] if m["stage_order"] <= 3
    )

    # Any payment after 0 balance is blocked
    extra = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": booking_id,
            "payment_stage": "COMPLETED",
            "amount": 100,
            "payment_method": "UPI",
            "transaction_reference": "UPI-EXTRA-999",
        },
        headers=buyer_hdr,
    )
    assert extra.status_code == 400

    # ---- Phase 21: refunds are approval-gated (reason + a second person), never a single PATCH ----
    pay1 = p1.json()["data"]["id"]
    direct = client.patch(
        f"/api/v1/financial/payments/{pay1}/verify",
        params={"status_update": "REFUNDED", "notes": "isolation-test reversal"},
        headers=acc_hdr,
    )
    assert direct.status_code == 400 and direct.json()["error"]["code"] == "REFUND_REQUIRES_APPROVAL"
    assert Decimal(client.get(f"/api/v1/financial/bookings/{booking_id}/summary", headers=buyer_hdr)
                   .json()["data"]["total_paid_amount"]) == Decimal("1800000.00")      # nothing moved

    req_url = f"/api/v1/financial/payments/{pay1}/refund-requests"
    assert client.post(req_url, json={"reason": "short"}, headers=acc_hdr).status_code == 422
    assert client.post(req_url, json={"reason": "Customer withdrew from booking"}, headers=buyer_hdr).status_code == 403
    rq = client.post(req_url, json={"reason": "Customer withdrew; isolation-test reversal"}, headers=acc_hdr)
    assert rq.status_code == 201, rq.text
    rid = rq.json()["data"]["id"]
    assert rq.json()["data"]["status"] == "PENDING"
    assert client.post(req_url, json={"reason": "Duplicate request attempt"}, headers=acc_hdr).status_code == 409
    assert Decimal(client.get(f"/api/v1/financial/bookings/{booking_id}/summary", headers=buyer_hdr)
                   .json()["data"]["total_paid_amount"]) == Decimal("1800000.00")      # a request moves no money

    decide = f"/api/v1/financial/refund-requests/{rid}/decision"
    body = {"decision": "APPROVE", "note": "Approved after review", "approval_reference": "BOARD-2026-001"}
    assert client.post(decide, json=body, headers=acc_hdr).status_code == 403             # Accounts is not an approver
    assert client.post(decide, json={"decision": "APPROVE", "note": "Approved after review"},
                       headers=admin_headers).status_code == 422                           # approval reference required

    # maker/checker: an Admin who raised a request cannot decide it
    p2_id = p2.json()["data"]["id"]
    own = client.post(f"/api/v1/financial/payments/{p2_id}/refund-requests",
                      json={"reason": "Admin raised test request"}, headers=admin_headers)
    assert own.status_code == 201, own.text
    own_decide = client.post(f"/api/v1/financial/refund-requests/{own.json()['data']['id']}/decision",
                             json=body, headers=admin_headers)
    assert own_decide.status_code == 403

    approved = client.post(decide, json=body, headers=admin_headers)
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["status"] == "APPROVED"
    assert approved.json()["data"]["ledger_reference"].startswith("RFND-")
    assert client.post(decide, json=body, headers=admin_headers).status_code == 409        # already decided
    listed = client.get("/api/v1/financial/refund-requests", params={"status": "APPROVED"}, headers=acc_hdr)
    assert listed.status_code == 200 and listed.json()["meta"]["total"] == 1
    assert client.get("/api/v1/financial/refund-requests", headers=buyer_hdr).status_code == 403

    S = isolated_erp_env["SessionLocal"]()
    try:
        actions = {a for (a,) in S.query(AuditLog.action).all()}
        assert {"REFUND_REQUESTED", "REFUND_APPROVED"} <= actions
        from sqlalchemy import text
        for stmt in ("UPDATE financial_transactions SET amount = 1",
                     "DELETE FROM financial_transactions",
                     "DELETE FROM payment_refund_requests",
                     "UPDATE payment_refund_requests SET reason = 'tampered after the decision was made'"):
            with pytest.raises(Exception):
                S.execute(text(stmt))
                S.commit()
            S.rollback()
    finally:
        S.close()
    summary = client.get(f"/api/v1/financial/bookings/{booking_id}/summary", headers=buyer_hdr).json()["data"]
    assert Decimal(summary["total_paid_amount"]) == Decimal("1620000.00")
    ledger = client.get(f"/api/v1/financial/transactions", params={"booking_id": booking_id}, headers=buyer_hdr)
    assert ledger.status_code == 200
    assert sum(1 for row in ledger.json()["data"] if row["transaction_type"] == "REFUND") == 1


def test_rbac_plot_pricing_and_brokerage_restricted(isolated_erp_env):
    """Verify SALES_EXEC and CUSTOMER cannot alter plot prices or approve/pay agent brokerage."""
    client = isolated_erp_env["client"]
    admin_headers = isolated_erp_env["admin_headers"]
    _, plot = isolated_erp_env["seed_plot"]("RBAC1", "Plot-R1")

    _, sales_hdr = isolated_erp_env["create_user"](
        "sales_rbac@sriramcity.com", "Sales Exec", "9842200020", "SALES_EXEC"
    )
    _, cust_hdr = isolated_erp_env["create_user"](
        "cust_rbac@sriramcity.com", "Buyer User", "9842200021", "CUSTOMER"
    )
    _, acc_hdr = isolated_erp_env["create_user"](
        "acc_rbac@sriramcity.com", "Accounts Exec", "9842200022", "ACCOUNTS"
    )
    agent_uid, agent_hdr = isolated_erp_env["create_user"](
        "agent_rbac@sriramcity.com", "RERA Partner", "9842200023", "CUSTOMER"
    )

    # Register & verify RERA Partner
    pr = client.post(
        "/api/v1/referrals/partners/register",
        json={
            "rera_registration_number": "TN/Agent/RBAC/2026",
            "agency_name": "Kaveri Realty",
            "pan_number": "ABCDE9988K",
            "default_brokerage_rate": "3.00",
        },
        headers=agent_hdr,
    )
    assert pr.status_code == 201, pr.text
    partner_id = pr.json()["data"]["id"]
    for doc_type in ("RERA_LICENSE", "IDENTITY_PROOF", "ADDRESS_PROOF"):
        doc_response = client.post(f"/api/v1/referrals/partners/{partner_id}/application-documents", headers=admin_headers, json={
            "document_type": doc_type, "title": f"RBAC {doc_type}", "approval_number": f"RBAC-{doc_type}",
            "issuing_authority": "Test Authority", "file_url": f"private://rbac/{doc_type.lower()}",
        })
        assert doc_response.status_code == 201, doc_response.text
        assert client.patch(f"/api/v1/documents/vault/{doc_response.json()['data']['id']}/verify", headers=admin_headers,
                            json={"verification_status": "VERIFIED"}).status_code == 200
    approved_agent = client.patch(
            f"/api/v1/referrals/partners/{partner_id}/verify",
            json={"verification_status": "VERIFIED"},
            headers=admin_headers,
        )
    assert approved_agent.status_code == 200, approved_agent.text
    assert client.post("/api/v1/membership/activate", json={
        "token": approved_agent.json()["data"]["activation_token"],
        "password": "ActivatedPartnerPassword!",
    }).status_code == 200
    # Activation changes the partner's roles, so the pre-activation token is (correctly) rejected with 401
    # "access has changed". Sign in again to get a token that reflects the activated account.
    relogin = client.post("/api/v1/auth/login", json={"email": "agent_rbac@sriramcity.com",
                                                     "password": "ActivatedPartnerPassword!"})
    assert relogin.status_code == 200, relogin.text
    agent_hdr = {"Authorization": f"Bearer {relogin.json()['data']['access_token']}"}

    # SALES_EXEC & CUSTOMER must be forbidden (403) from changing plot pricing or status
    for forbidden_hdr in (sales_hdr, cust_hdr):
        assert (
            client.patch(
                f"/api/v1/land/{plot['id']}",
                json={"price_per_sqft": "900.00"},
                headers=forbidden_hdr,
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/api/v1/land/{plot['id']}/status",
                json={"status": "BOOKED"},
                headers=forbidden_hdr,
            ).status_code
            == 403
        )

    # ADMIN can update plot price
    upd = client.patch(
        f"/api/v1/land/{plot['id']}",
        json={"price_per_sqft": "1600.00"},
        headers=admin_headers,
    )
    assert upd.status_code == 200
    assert Decimal(upd.json()["data"]["total_price"]) == Decimal("1920000.00")

    # Onboard buyer, book plot with partner, submit & verify token payment
    buy = client.post(
        "/api/v1/membership/buyers",
        json={
            "full_name": "Buyer RBAC",
            "father_or_spouse_name": "Parent",
            "mobile_number": "9842200021",
            "address": "Perundurai",
            "aadhaar_number": "777788889999",
        },
        headers=cust_hdr,
    )
    assert buy.status_code == 201
    assignment_db = isolated_erp_env["SessionLocal"]()
    try:
        buyer_profile = assignment_db.query(BuyerProfile).filter(
            BuyerProfile.id == UUID(buy.json()["data"]["id"])
        ).first()
        buyer_profile.assigned_agent_id = UUID(partner_id)
        assignment_db.commit()
    finally:
        assignment_db.close()
    bk = client.post(
        "/api/v1/land-allocation/book",
        json={"plot_id": plot["id"], "channel_partner_id": partner_id},
        headers=cust_hdr,
    ).json()["data"]
    pay = client.post(
        "/api/v1/financial/payments",
        json={
            "booking_id": bk["id"],
            "payment_stage": "TOKEN_ADVANCE",
            "amount": 192000,
            "payment_method": "UPI",
            "transaction_reference": "UPI-RBAC-001",
        },
        headers=cust_hdr,
    ).json()["data"]
    assert (
        client.patch(
            f"/api/v1/financial/payments/{pay['id']}/verify",
            params={"status_update": "VERIFIED"},
            headers=acc_hdr,
        ).status_code
        == 200
    )

    # SALES_EXEC, CUSTOMER & RERA_AGENT must receive 403 when calculating brokerage
    for forbidden_hdr in (sales_hdr, cust_hdr, agent_hdr):
        assert (
            client.post(
                "/api/v1/referrals/brokerage/calculate",
                json={"booking_id": bk["id"], "brokerage_rate_percent": "3.00"},
                headers=forbidden_hdr,
            ).status_code
            == 403
        )

    # ACCOUNTS succeeds in calculating brokerage
    calc = client.post(
        "/api/v1/referrals/brokerage/calculate",
        json={"booking_id": bk["id"], "brokerage_rate_percent": "3.00"},
        headers=acc_hdr,
    )
    assert calc.status_code == 201
    br_id = calc.json()["data"]["id"]

    # Only Admin may approve or pay brokerage; Accounts can calculate it but cannot authorize payout.
    for forbidden_hdr in (sales_hdr, cust_hdr, agent_hdr, acc_hdr):
        assert (
            client.patch(
                f"/api/v1/referrals/brokerage/{br_id}/payout",
                json={"status": "APPROVED"},
                headers=forbidden_hdr,
            ).status_code
            == 403
        )

    # Admin approves and pays brokerage
    paid = client.patch(
        f"/api/v1/referrals/brokerage/{br_id}/payout",
        json={"status": "PAID", "payout_reference": "NEFT-RBAC-999"},
        headers=admin_headers,
    )
    assert paid.status_code == 200
    assert paid.json()["data"]["status"] == "PAID"


def test_customer_profiles_status_and_compliant_visual_tree(isolated_erp_env):
    """Verify /customers, all 5 profile statuses, /referrals/tree, /network/tree & zero MLM payouts."""
    from backend.scripts.sync_and_seed_enterprise import (
        seed_layouts_plots_and_documents,
        seed_sample_customers_and_hierarchy,
        seed_soil_master,
    )

    client = isolated_erp_env["client"]
    TestSessionLocal = isolated_erp_env["SessionLocal"]
    admin_headers = isolated_erp_env["admin_headers"]
    create_user = isolated_erp_env["create_user"]

    db = TestSessionLocal()
    try:
        seed_roles_and_permissions(db)
        seed_soil_master(db)
        seed_layouts_plots_and_documents(db)
        seed_sample_customers_and_hierarchy(db)
    finally:
        db.close()

    _, sales_hdr = create_user("sales_tree@sriramcity.com", "Sales Tree", "9842290002", "SALES_EXEC")
    # Login as seeded customer Murugesan (root of buyer sponsor tree)
    buyer_login = client.post(
        "/api/v1/auth/login",
        json={"email": "murugesan.buyer@sriramcity.com", "password": "SriRamCity#2026!"},
    )
    assert buyer_login.status_code == 200, buyer_login.text
    buyer_hdr = {"Authorization": f"Bearer {buyer_login.json()['data']['access_token']}"}

    # 1. Backoffice sees all 8 seeded customers across all 5 profile statuses
    list_res = client.get("/api/v1/customers", headers=admin_headers)
    assert list_res.status_code == 200
    customers = list_res.json()["data"]
    assert len(customers) >= 8
    statuses_seen = {c["profile_status"] for c in customers}
    assert {"PENDING", "KYC_VERIFIED", "ACTIVE", "BOOKED", "COMPLETED"}.issubset(statuses_seen)

    # All Aadhaar values remain masked
    for c in customers:
        assert c["aadhaar_number"].startswith("XXXX-XXXX-")
        # Regular buyers never accrue multi-level network commissions
        assert Decimal(str(c["total_commission"])) == Decimal("0.00")

    # Customer only sees their own profile
    cust_list = client.get("/api/v1/customers", headers=buyer_hdr)
    assert cust_list.status_code == 200
    assert len(cust_list.json()["data"]) == 1
    assert cust_list.json()["data"][0]["buyer_code"] == "SRC-BUY-2026-0001"
    assert cust_list.json()["data"][0]["left_branch_count"] == 0
    assert cust_list.json()["data"][0]["right_branch_count"] == 0

    # 2. Customer profile status RBAC & audit logging
    pending_buyer = next(c for c in customers if c["profile_status"] == "PENDING")
    assert (
        client.patch(
            f"/api/v1/customers/{pending_buyer['id']}/status",
            json={"profile_status": "KYC_VERIFIED"},
            headers=buyer_hdr,
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/customers/{pending_buyer['id']}/status",
            json={"profile_status": "KYC_VERIFIED"},
            headers=sales_hdr,
        ).status_code
        == 403
    )
    upd = client.patch(
        f"/api/v1/customers/{pending_buyer['id']}/status",
        json={"profile_status": "KYC_VERIFIED", "kyc_notes": "Aadhaar verified at office"},
        headers=admin_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["data"]["profile_status"] == "KYC_VERIFIED"
    assert upd.json()["data"]["kyc_status"] == "VERIFIED"

    # 3. Visual Tree endpoints (/referrals/admin/tree, /referrals/tree, /network/tree, /member-detail)
    admin_tree = client.get("/api/v1/referrals/admin/tree?depth=5", headers=admin_headers)
    assert admin_tree.status_code == 200
    root_node = admin_tree.json()["data"]
    assert root_node["total_downline"] >= 8
    assert root_node["left"] is not None

    sponsor_chk = client.get("/api/v1/referrals/sponsor-check/SRC-BUY-2026-0001", headers=admin_headers)
    assert sponsor_chk.status_code == 200
    assert sponsor_chk.json()["data"]["valid"] is True
    assert client.get("/api/v1/referrals/sponsor-check/SRC-BUY-2026-0001").status_code == 401
    assert client.get("/api/v1/referrals/sponsor-check/SRC-BUY-2026-0001", headers=buyer_hdr).status_code == 403

    focused_tree = client.get(
        f"/api/v1/network/admin/tree?root_user_id={sponsor_chk.json()['data']['sponsor_id']}&depth=4",
        headers=admin_headers,
    )
    assert focused_tree.status_code == 200
    murugesan_tree = focused_tree.json()["data"]
    assert murugesan_tree["member_id"] == "SRC-BUY-2026-0001"
    assert murugesan_tree["left"] is not None and murugesan_tree["right"] is not None
    assert murugesan_tree["left"]["left"] is not None

    detail_res = client.get(
        f"/api/v1/referrals/member-detail/{sponsor_chk.json()['data']['sponsor_id']}",
        headers=admin_headers,
    )
    assert detail_res.status_code == 200
    detail_data = detail_res.json()["data"]
    assert len(detail_data["direct_downlines"]) >= 2
    assert detail_data["counts"]["total_downline"] >= 6

    buyer_tree = client.get("/api/v1/referrals/tree?depth=4", headers=buyer_hdr)
    assert buyer_tree.status_code == 200
    assert buyer_tree.json()["data"]["member_id"] == "SRC-BUY-2026-0001"
    assert buyer_tree.json()["data"]["children"] == []
    assert buyer_tree.json()["data"]["total_downline"] == 0
    buyer_detail = client.get(
        f"/api/v1/referrals/member-detail/{sponsor_chk.json()['data']['sponsor_id']}",
        headers=buyer_hdr,
    )
    assert buyer_detail.status_code == 200
    assert buyer_detail.json()["data"]["direct_downlines"] == []


def test_legacy_scheme_data_is_not_public(isolated_erp_env):
    """Joining-fee tiers must require administrative authentication."""
    client = isolated_erp_env["client"]
    admin_headers = isolated_erp_env["admin_headers"]
    _, customer_headers = isolated_erp_env["create_user"](
        "scheme_customer@sriramcity.com", "Scheme Customer", "9842290099", "CUSTOMER"
    )

    endpoint = "/api/v1/membership/schemes"
    assert client.get(endpoint).status_code == 401
    assert client.get(endpoint, headers=customer_headers).status_code == 403

    admin_response = client.get(endpoint, headers=admin_headers)
    assert admin_response.status_code == 200
    assert admin_response.json()["data"]


def test_leader_role_assignment_requires_verified_partner(isolated_erp_env):
    """Admin role assignment cannot bypass channel-partner verification."""
    client = isolated_erp_env["client"]
    admin_headers = isolated_erp_env["admin_headers"]
    user_id, _ = isolated_erp_env["create_user"](
        "unverified_leader@sriramcity.com", "Unverified Leader", "9842290098", "CUSTOMER"
    )
    response = client.patch(
        f"/api/v1/auth/users/{user_id}/role",
        params={"role_name": "LEADER"},
        headers=admin_headers,
    )
    assert response.status_code == 403
    legacy_response = client.patch(
        f"/api/v1/auth/users/{user_id}/role",
        params={"role_name": "RERA_AGENT"},
        headers=admin_headers,
    )
    assert legacy_response.status_code == 403


def test_auth_rejects_invalid_inactive_and_pending_accounts_and_expired_tokens(isolated_erp_env):
    """Login rejects wrong credentials, disabled users, and unapproved members; expired JWTs fail /me."""
    client = isolated_erp_env["client"]
    SessionLocal = isolated_erp_env["SessionLocal"]
    pending_email = "pending_auth@sriramcity.com"
    registered = client.post(
        "/api/v1/auth/register",
        json={"email": pending_email, "full_name": "Pending Account", "phone": "9842290095", "password": "StrongPassword123!"},
    )
    assert registered.status_code == 410
    assert registered.json()["error"]["code"] == "REGISTRATION_WORKFLOW_REQUIRED"

    user_id, _ = isolated_erp_env["create_user"]("disabled_auth@sriramcity.com", "Disabled Account", "9842290094", "STAFF")
    db = SessionLocal()
    try:
        disabled = db.query(User).filter(User.id == UUID(user_id)).first()
        disabled.is_active = False
        db.commit()
    finally:
        db.close()
    disabled_response = client.post("/api/v1/auth/login", json={"email": "disabled_auth@sriramcity.com", "password": "StrongPassword123!"})
    assert disabled_response.status_code == 401
    assert "inactive" in disabled_response.json()["error"]["message"].lower()

    expired_token = create_access_token(subject=str(user_id), claims={"email": "disabled_auth@sriramcity.com"}, expires_delta=timedelta(seconds=-1))
    expired_response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert expired_response.status_code == 401


def test_four_role_login_uses_server_assigned_roles_and_enforces_admin_api(isolated_erp_env):
    """Each portal role receives only its server-assigned identity; non-admin tokens cannot use admin APIs."""
    client = isolated_erp_env["client"]
    SessionLocal = isolated_erp_env["SessionLocal"]
    db = SessionLocal()
    accounts = {
        "ADMIN": "role_admin@sriramcity.com",
        "LEADER": "role_leader@sriramcity.com",
        "MEMBER": "role_member@sriramcity.com",
        "STAFF": "role_staff@sriramcity.com",
    }
    try:
        roles = {role.name: role for role in db.query(Role).filter(Role.name.in_(accounts)).all()}
        assert set(roles) == set(accounts)
        for role_name, email in accounts.items():
            user = User(
                email=email,
                phone=None,
                full_name=f"Test {role_name.title()}",
                hashed_password=get_password_hash("FourRoleTestPass123!"),
                is_active=True,
                is_verified=True,
                roles=[roles[role_name]],
            )
            db.add(user)
        db.commit()
    finally:
        db.close()

    tokens = {}
    user_ids = {}
    for role_name, email in accounts.items():
        response = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "FourRoleTestPass123!"},
        )
        assert response.status_code == 200, role_name
        data = response.json()["data"]
        assert [role["name"] for role in data["user"]["roles"]] == [role_name]
        tokens[role_name] = {"Authorization": f"Bearer {data['access_token']}"}
        user_ids[role_name] = data["user"]["id"]

    assert client.get("/api/v1/auth/roles", headers=tokens["ADMIN"]).status_code == 200
    assert client.get("/api/v1/auth/roles", headers=tokens["LEADER"]).status_code == 403
    assert client.get("/api/v1/auth/roles", headers=tokens["MEMBER"]).status_code == 403
    assert client.get("/api/v1/auth/roles", headers=tokens["STAFF"]).status_code == 403
    assert client.patch(
        f"/api/v1/auth/users/{user_ids['STAFF']}/role",
        params={"role_name": "SUPER_ADMIN"},
        headers=tokens["ADMIN"],
    ).status_code == 403
    assert client.patch(
        f"/api/v1/auth/users/{user_ids['STAFF']}/role",
        params={"role_name": "MEMBER"},
        headers=tokens["ADMIN"],
    ).status_code == 200
    audit_db = SessionLocal()
    try:
        assert audit_db.query(AuditLog).filter(
            AuditLog.user_id == UUID(user_ids["ADMIN"]),
            AuditLog.action == "UPDATE_ROLE",
            AuditLog.entity_id == user_ids["STAFF"],
        ).count() == 1
    finally:
        audit_db.close()


def test_staff_only_sees_assigned_customers_and_site_visits(isolated_erp_env):
    """Staff can work assigned records without receiving company-wide backoffice scope."""
    client = isolated_erp_env["client"]
    admin_headers = isolated_erp_env["admin_headers"]
    staff_id, staff_headers = isolated_erp_env["create_user"](
        "assigned_staff@sriramcity.com", "Assigned Staff", "9842290096", "STAFF"
    )
    sales_exec_id, sales_exec_headers = isolated_erp_env["create_user"](
        "assigned_sales_exec@sriramcity.com", "Assigned Sales Exec", "9842290093", "SALES_EXEC"
    )
    other_staff_id, _ = isolated_erp_env["create_user"](
        "other_staff@sriramcity.com", "Other Staff", "9842290097", "STAFF"
    )

    def create_assigned_buyer(name, phone, staff_user_id):
        response = client.post(
            "/api/v1/customers",
            json={
                "full_name": name,
                "father_or_spouse_name": "Fixture Parent",
                "mobile_number": phone,
                "address": "Perundurai test address",
                "aadhaar_number": "123456789012",
                "assigned_staff_id": staff_user_id,
            },
            headers=admin_headers,
        )
        assert response.status_code == 201, response.text
        return response.json()["data"]

    own_buyer = create_assigned_buyer("Assigned Buyer One", "9842290086", staff_id)
    sales_buyer = create_assigned_buyer("Assigned Sales Buyer", "9842290085", sales_exec_id)
    other_buyer = create_assigned_buyer("Assigned Buyer Two", "9842290087", other_staff_id)
    visible = client.get("/api/v1/customers?limit=200", headers=staff_headers)
    assert visible.status_code == 200
    assert [row["buyer_code"] for row in visible.json()["data"]] == [own_buyer["buyer_code"]]
    assert client.get(f"/api/v1/customers/{other_buyer['id']}", headers=staff_headers).status_code == 403
    assert client.get("/api/v1/membership/buyers", headers=staff_headers).status_code == 403
    sales_visible = client.get("/api/v1/customers?limit=200", headers=sales_exec_headers)
    assert sales_visible.status_code == 200
    assert [row["buyer_code"] for row in sales_visible.json()["data"]] == [sales_buyer["buyer_code"]]
    assert sales_visible.json()["data"][0]["pan_number"] is None
    assert client.get("/api/v1/membership/buyers", headers=sales_exec_headers).status_code == 403

    def create_visit(name, phone):
        response = client.post(
            "/api/v1/site-visits",
            json={
                "customer_name": name,
                "customer_phone": phone,
                "project_name": "Test Layout",
                "scheduled_datetime": "2027-01-15T10:00:00",
            },
        )
        assert response.status_code == 201, response.text
        return response.json()["data"]["id"]

    own_visit_id = create_visit("Assigned Visit", "9842290086")
    other_visit_id = create_visit("Other Visit", "9842290087")
    assert client.patch(
        f"/api/v1/site-visits/{own_visit_id}",
        params={"status_update": "CONFIRMED", "assigned_staff_id": staff_id},
        headers=admin_headers,
    ).status_code == 200
    assert client.patch(
        f"/api/v1/site-visits/{other_visit_id}",
        params={"status_update": "CONFIRMED", "assigned_staff_id": other_staff_id},
        headers=admin_headers,
    ).status_code == 200
    visits = client.get("/api/v1/site-visits", headers=staff_headers)
    assert visits.status_code == 200
    assert [row["id"] for row in visits.json()["data"]] == [own_visit_id]
    assert client.patch(
        f"/api/v1/site-visits/{other_visit_id}",
        params={"status_update": "COMPLETED"},
        headers=staff_headers,
    ).status_code == 404


def test_32_verified_partners_with_128_direct_buyer_assignments(isolated_erp_env):
    """Exercise numeric IDs and one-level assignments without sponsor links or payouts."""
    SessionLocal = isolated_erp_env["SessionLocal"]
    db = SessionLocal()
    try:
        rera_role = db.query(Role).filter(Role.name == "RERA_AGENT").one()
        leader_role = db.query(Role).filter(Role.name == "LEADER").one()
        member_role = db.query(Role).filter(Role.name == "MEMBER").one()
        customer_role = db.query(Role).filter(Role.name == "CUSTOMER").one()
        fixture_password_hash = get_password_hash("FixturePass123!")
        partner_ids = []
        partner_codes = []
        buyer_codes = []
        for partner_no in range(1, 33):
            user = User(
                    email=f"fixture_partner_{partner_no}@fixture.sriramcity.com",
                phone=str(9000000000 + partner_no),
                full_name=f"Verified Partner {partner_no}",
                    hashed_password=fixture_password_hash,
                is_active=True,
                is_verified=True,
                roles=[rera_role, leader_role],
            )
            db.add(user)
            db.flush()
            code = next_leader_id(db)
            partner = ChannelPartner(
                user_id=user.id,
                partner_code=code,
                rera_registration_number=f"TN/FIXTURE/{partner_no:03d}",
                pan_number=f"TSTPA{partner_no:04d}A",
                verification_status="VERIFIED",
                is_active=True,
            )
            db.add(partner)
            db.flush()
            partner_ids.append(partner.id)
            partner_codes.append(code)

            for local_no in range(1, 129):
                number = (partner_no - 1) * 128 + local_no
                code = next_member_id(db)
                assert code == str(number)
                buyer_codes.append(code)
                mobile = str(7000000000 + number)
                member_user = User(
                    email=f"fixture_member_{number}@fixture.sriramcity.com",
                    phone=mobile,
                    full_name=f"Fixture Buyer {number}",
                    hashed_password=fixture_password_hash,
                    is_active=True,
                    is_verified=True,
                    roles=[customer_role, member_role],
                )
                db.add(member_user)
                db.flush()
                db.add(BuyerProfile(
                    user_id=member_user.id,
                    buyer_code=code,
                    full_name=f"Fixture Buyer {number}",
                    father_or_spouse_name="Fixture Parent",
                    mobile_number=mobile,
                    address="Isolated fixture record",
                    aadhaar_number=f"{200000000000 + number:012d}",
                    assigned_agent_id=partner.id,
                    sponsor_buyer_id=None,
                    sponsor_user_id=None,
                    sponsor_code=None,
                ))
            db.flush()

        db.commit()
        buyer_one_profile_id = db.query(BuyerProfile.id).filter(BuyerProfile.buyer_code == "1").scalar()
        counts = [
            db.query(BuyerProfile).filter(BuyerProfile.assigned_agent_id == partner_id).count()
            for partner_id in partner_ids
        ]
        assert counts == [128] * 32
        assert db.query(ChannelPartner).filter(ChannelPartner.id.in_(partner_ids)).count() == 32
        assert db.query(BuyerProfile).count() == 4096
        assert db.query(User).filter(User.email.like("fixture_member_%@fixture.sriramcity.com")).count() == 4096
        assert db.query(User).join(User.roles).filter(
            Role.name == "LEADER", User.email.like("fixture_partner_%@fixture.sriramcity.com")
        ).count() == 32
        assert db.query(User).join(User.roles).filter(
            Role.name == "MEMBER", User.email.like("fixture_member_%@fixture.sriramcity.com")
        ).count() == 4096
        assert db.query(BuyerProfile).filter(BuyerProfile.user_id.is_not(None)).count() == 4096
        assert len(set(buyer_codes)) == 4096
        assert sorted(map(int, buyer_codes)) == list(range(1, 4097))
        assert list(map(int, partner_codes)) == list(range(1, 33))
        assert next_member_id(db) == "4097"
        assert next_leader_id(db) == "33"
        assert db.query(BuyerProfile).filter(
            BuyerProfile.sponsor_buyer_id.is_not(None)
            | BuyerProfile.sponsor_user_id.is_not(None)
            | BuyerProfile.sponsor_code.is_not(None)
        ).count() == 0
        db.commit()

        # Exercise a real isolated member login and prove the partner sees only their assigned buyers.
        db.close()
        member_login = isolated_erp_env["client"].post(
            "/api/v1/auth/login",
            json={"email": "fixture_member_1@fixture.sriramcity.com", "password": "FixturePass123!"},
        )
        assert member_login.status_code == 200
        member_headers = {"Authorization": f"Bearer {member_login.json()['data']['access_token']}"}
        own_profile = isolated_erp_env["client"].get("/api/v1/customers/me", headers=member_headers)
        assert own_profile.status_code == 200
        assert own_profile.json()["data"]["buyer_code"] == "1"

        partner_login = isolated_erp_env["client"].post(
            "/api/v1/auth/login",
            json={"email": "fixture_partner_1@fixture.sriramcity.com", "password": "FixturePass123!"},
        )
        assert partner_login.status_code == 200
        partner_headers = {"Authorization": f"Bearer {partner_login.json()['data']['access_token']}"}
        assigned = isolated_erp_env["client"].get("/api/v1/customers?limit=200", headers=partner_headers)
        assert assigned.status_code == 200
        assert len(assigned.json()["data"]) == 128
        assert assigned.json()["data"][0]["aadhaar_number"] == "REDACTED"
        assert assigned.json()["data"][0]["pan_number"] is None
        assert assigned.json()["data"][0]["bank_account_number"] is None
        own_leader_detail = isolated_erp_env["client"].get(
            f"/api/v1/referrals/member-detail/{buyer_one_profile_id}", headers=partner_headers
        )
        assert own_leader_detail.status_code == 200
        assert own_leader_detail.json()["data"]["buyer_profile"]["aadhaar_number"] == "REDACTED"
        assert own_leader_detail.json()["data"]["buyer_profile"]["pan_number"] is None
        cross_partner = isolated_erp_env["client"].get("/api/v1/customers/129", headers=partner_headers)
        assert cross_partner.status_code == 403
        cross_leader_detail = isolated_erp_env["client"].get(
            "/api/v1/referrals/member-detail/129", headers=partner_headers
        )
        assert cross_leader_detail.status_code == 403
        cross_leader_tree = isolated_erp_env["client"].get(
            f"/api/v1/referrals/admin/tree?root_user_id={partner_ids[1]}&depth=2",
            headers=partner_headers,
        )
        assert cross_leader_tree.status_code == 200
        assert cross_leader_tree.json()["data"]["member_id"] == partner_codes[0]

        def allocate_member_id():
            local = SessionLocal()
            try:
                value = next_member_id(local)
                local.commit()
                return int(value)
            finally:
                local.close()

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            parallel_ids = list(pool.map(lambda _: allocate_member_id(), range(32)))
        assert sorted(parallel_ids) == list(range(4098, 4130))

        rollback_db = SessionLocal()
        rolled_back_id = next_member_id(rollback_db)
        rollback_db.rollback()
        rollback_db.close()
        retry_db = SessionLocal()
        try:
            assert next_member_id(retry_db) == rolled_back_id
            retry_db.commit()
        finally:
            retry_db.close()
    finally:
        db.close()


def test_concurrent_leader_member_registration_references_and_constraints(isolated_erp_env):
    client = isolated_erp_env["client"]
    SessionLocal = isolated_erp_env["SessionLocal"]
    leaders = [
        isolated_erp_env["create_user"](
            f"phase7_leader_{i}@fixture.sriramcity.com",
            f"Phase Seven Leader {i}",
            f"88100000{i:02d}",
        )
        for i in range(8)
    ]
    members = [
        isolated_erp_env["create_user"](
            f"phase7_member_{i}@fixture.sriramcity.com",
            f"Phase Seven Member {i}",
            f"88200000{i:02d}",
        )
        for i in range(8)
    ]

    def register_leader(i):
        _, headers = leaders[i]
        result = client.post(
            "/api/v1/referrals/partners/register",
            json={
                "rera_registration_number": f"TN/PHASE7/{i:04d}",
                "agency_name": "Phase 7 Test Agency",
                "pan_number": f"TSTPA{i:04d}A",
                "default_brokerage_rate": "2.50",
            },
            headers=headers,
        )
        assert result.status_code == 201, result.text
        return result.json()["data"]

    def register_member(i):
        _, headers = members[i]
        result = client.post(
            "/api/v1/membership/buyers",
            json={
                "full_name": f"Phase Seven Member {i}",
                "father_or_spouse_name": "Test Parent",
                "mobile_number": f"88300000{i:02d}",
                "address": "Perundurai, Erode",
                "aadhaar_number": f"{300000000000 + i:012d}",
            },
            headers=headers,
        )
        assert result.status_code == 201, result.text
        return result.json()["data"]

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        partner_rows = list(pool.map(register_leader, range(8)))
        buyer_rows = list(pool.map(register_member, range(8)))

    partner_refs = [row["referral_reference_id"] for row in partner_rows]
    buyer_refs = [row["referral_reference_id"] for row in buyer_rows]
    # Legacy backoffice-created profiles in this sequence test are seeded as fully
    # KYC-verified so they represent eligible member sponsors.
    db = SessionLocal()
    try:
        db.query(BuyerProfile).filter(BuyerProfile.referral_reference_id.in_(buyer_refs)).update(
            {BuyerProfile.kyc_status: "VERIFIED"}, synchronize_session=False
        )
        db.commit()
    finally:
        db.close()
    assert partner_refs == [None] * 8
    assert len(set(buyer_refs)) == 8
    assert all(ref.startswith("SRC-M-") for ref in buyer_refs)
    assert all(row["verification_status"] == "PENDING" and not row["is_active"] for row in partner_rows)
    assert all(row["kyc_status"] == "PENDING" for row in buyer_rows)

    # Leader approval is Admin-only, and the lookup returns no personal contact fields.
    leader_approval = client.patch(
        f"/api/v1/referrals/partners/{partner_rows[0]['id']}/verify",
        json={"verification_status": "VERIFIED"},
        headers=leaders[1][1],
    )
    assert leader_approval.status_code == 403
    for doc_type in ("RERA_LICENSE", "IDENTITY_PROOF", "ADDRESS_PROOF"):
        doc_response = client.post(f"/api/v1/referrals/partners/{partner_rows[0]['id']}/application-documents",
            headers=isolated_erp_env["admin_headers"], json={
                "document_type": doc_type, "title": f"Phase 7 {doc_type}",
                "approval_number": f"P7-{doc_type}", "issuing_authority": "Test Authority",
                "file_url": f"private://phase7/{doc_type.lower()}",
            })
        assert doc_response.status_code == 201, doc_response.text
        assert client.patch(f"/api/v1/documents/vault/{doc_response.json()['data']['id']}/verify",
            headers=isolated_erp_env["admin_headers"], json={"verification_status": "VERIFIED"}).status_code == 200
    approved_partner = client.patch(
        f"/api/v1/referrals/partners/{partner_rows[0]['id']}/verify",
        json={"verification_status": "VERIFIED"},
        headers=isolated_erp_env["admin_headers"],
    )
    assert approved_partner.status_code == 200
    approved_ref = approved_partner.json()["data"]["referral_reference_id"]
    lookup = client.get(
        f"/api/v1/referrals/sponsor-check/{approved_ref}",
        headers=isolated_erp_env["admin_headers"],
    )
    assert lookup.status_code == 200 and lookup.json()["data"]["valid"]
    assert "sponsor_phone" not in lookup.json()["data"]
    assert "sponsor_name" not in lookup.json()["data"]

    sponsor_children = [
        isolated_erp_env["create_user"](
            f"phase7_sponsor_child_{i}@fixture.sriramcity.com",
            f"Phase Seven Sponsor Child {i}",
            f"88600000{i:02d}",
        )
        for i in range(3)
    ]
    child_results = []
    for i in range(2):
        result = client.post(
            "/api/v1/membership/buyers",
            json={
                "full_name": f"Referral Child {i}",
                "father_or_spouse_name": "Test Parent",
                "mobile_number": f"88700000{i:02d}",
                "address": "Perundurai, Erode",
                "aadhaar_number": f"{400000000000 + i:012d}",
                "sponsor_code": buyer_refs[0],
            },
            headers=sponsor_children[i][1],
        )
        assert result.status_code == 201, result.text
        child_results.append(result.json()["data"])
    child_reference_ids = [row["referral_reference_id"] for row in child_results]
    association_db = SessionLocal()
    try:
        linked_children = association_db.query(BuyerProfile).filter(
            BuyerProfile.referral_reference_id.in_(child_reference_ids)
        ).order_by(BuyerProfile.created_at.asc()).all()
        assert sorted(row.placement_side for row in linked_children) == ["LEFT", "RIGHT"]
        assert all(row.sponsor_code == buyer_refs[0] for row in linked_children)
    finally:
        association_db.close()
    duplicate_position = client.post(
        "/api/v1/membership/buyers",
        json={
            "full_name": "Referral Child 2",
            "father_or_spouse_name": "Test Parent",
            "mobile_number": "8870000002",
            "address": "Perundurai, Erode",
            "aadhaar_number": "400000000002",
            "sponsor_code": buyer_refs[0],
        },
        headers=sponsor_children[2][1],
    )
    assert duplicate_position.status_code == 409

    db = SessionLocal()
    try:
        member = db.query(BuyerProfile).filter(
            BuyerProfile.referral_reference_id == buyer_refs[1]
        ).first()
        # A member reference cannot be inserted into the leader namespace, and existing
        # member references cannot be reused for another member.
        duplicate_member = BuyerProfile(
            buyer_code=next_member_id(db),
            referral_reference_id=buyer_refs[0],
            full_name="Duplicate Test Member",
            father_or_spouse_name="Test Parent",
            mobile_number="8840000001",
            address="Perundurai, Erode",
            aadhaar_number="444455556666",
        )
        db.add(duplicate_member)
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()

        leader_user_id, _ = leaders[0]
        with pytest.raises(IntegrityError):
            db.add(ChannelPartner(
                user_id=UUID(leader_user_id),
                partner_code="duplicate-test-leader-code",
                referral_reference_id=buyer_refs[0],
                rera_registration_number="TN/PHASE7/DUP",
                pan_number="TSTPD0000A",
                default_brokerage_rate=Decimal("2.50"),
            ))
            db.flush()
        db.rollback()

        # The unique composite constraint is the final race-safe protection for a placement.
        parent = member
        child_a = BuyerProfile(
            buyer_code=next_member_id(db), full_name="Placement Child A", father_or_spouse_name="Test Parent",
            mobile_number="8850000001", address="Perundurai", aadhaar_number="555555555551",
            sponsor_buyer_id=parent.id, placement_side="LEFT",
        )
        db.add(child_a)
        db.flush()
        child_b = BuyerProfile(
            buyer_code=next_member_id(db), full_name="Placement Child B", father_or_spouse_name="Test Parent",
            mobile_number="8850000002", address="Perundurai", aadhaar_number="555555555552",
            sponsor_buyer_id=parent.id, placement_side="LEFT",
        )
        db.add(child_b)
        with pytest.raises(IntegrityError):
            db.flush()
    finally:
        db.rollback()
        db.close()


def test_phase8_registration_approval_and_activation_gates(isolated_erp_env):
    """Exercise Leader docs, Member review order, rejection, expiry and one-use activation."""
    client = isolated_erp_env["client"]
    admin_headers = isolated_erp_env["admin_headers"]
    SessionLocal = isolated_erp_env["SessionLocal"]

    # Admin-created Leader invitation is inactive and has no IDs before document approval.
    invite = client.post("/api/v1/referrals/partners/invite", headers=admin_headers, json={
        "email": "phase8_leader@sriramcity.com", "full_name": "Phase Eight Leader",
        "phone": "9842200891", "rera_registration_number": "TN/P8/LEADER/01",
        "pan_number": "ABCDE1234F", "default_brokerage_rate": "2.50",
    })
    assert invite.status_code == 201, invite.text
    invited = invite.json()["data"]
    assert invited["partner_code"] is None and invited["referral_reference_id"] is None
    partner_id = invited["id"]

    doc_ids = []
    for doc_type in ("RERA_LICENSE", "IDENTITY_PROOF", "ADDRESS_PROOF"):
        response = client.post(f"/api/v1/referrals/partners/{partner_id}/application-documents", headers=admin_headers, json={
            "document_type": doc_type, "title": f"Verified {doc_type}",
            "approval_number": f"P8-{doc_type}", "issuing_authority": "Test Authority",
            "file_url": f"private://phase8/{doc_type.lower()}",
        })
        assert response.status_code == 201, response.text
        doc_ids.append(response.json()["data"]["id"])
    early = client.patch(f"/api/v1/referrals/partners/{partner_id}/verify", headers=admin_headers,
                         json={"verification_status": "VERIFIED"})
    assert early.status_code == 409
    for doc_id in doc_ids:
        verified = client.patch(f"/api/v1/documents/vault/{doc_id}/verify", headers=admin_headers,
                                json={"verification_status": "VERIFIED"})
        assert verified.status_code == 200, verified.text
    approved = client.patch(f"/api/v1/referrals/partners/{partner_id}/verify", headers=admin_headers,
                            json={"verification_status": "VERIFIED"})
    assert approved.status_code == 200, approved.text
    leader = approved.json()["data"]
    assert leader["partner_code"] and leader["referral_reference_id"].startswith("SRC-L-")
    assert not leader["is_active"]
    activation_token = leader["activation_token"]
    login_before_activation = client.post("/api/v1/auth/login", json={
        "email": "phase8_leader@sriramcity.com", "password": "Anything123456!",
    })
    assert login_before_activation.status_code == 401
    activated = client.post("/api/v1/membership/activate", json={
        "token": activation_token, "password": "Phase8StrongPassword!",
    })
    assert activated.status_code == 200, activated.text
    assert client.post("/api/v1/membership/activate", json={
        "token": activation_token, "password": "Phase8StrongPassword!",
    }).status_code == 400
    login = client.post("/api/v1/auth/login", json={
        "email": "phase8_leader@sriramcity.com", "password": "Phase8StrongPassword!",
    })
    assert login.status_code == 200

    # Seed an already active Leader to validate applications without treating an
    # Admin-selected referral string as authorization.
    db = SessionLocal()
    try:
        leader_role = db.query(Role).filter(Role.name == "LEADER").first()
        rera_role = db.query(Role).filter(Role.name == "RERA_AGENT").first()
        leader_user = User(email="phase8_sponsor@sriramcity.com", phone="9842200892",
            full_name="Active Phase Eight Sponsor", hashed_password=get_password_hash("StrongPassword123!"),
            is_active=True, is_verified=True, roles=[leader_role, rera_role])
        db.add(leader_user)
        db.flush()
        db.add(UserProfile(user_id=leader_user.id))
        db.add(ChannelPartner(
            user_id=leader_user.id, partner_code=next_leader_id(db),
            referral_reference_id=new_referral_reference_id("leader"),
            rera_registration_number="TN/P8/SPONSOR/01", pan_number="ABCDE2345F",
            default_brokerage_rate=Decimal("2.50"), verification_status="VERIFIED", is_active=True,
        ))
        db.commit()
        sponsor_ref = db.query(ChannelPartner).filter(ChannelPartner.user_id == leader_user.id).one().referral_reference_id
        leader_user_id = str(leader_user.id)
    finally:
        db.close()
    leader_login = client.post("/api/v1/auth/login", json={
        "email": "phase8_sponsor@sriramcity.com", "password": "StrongPassword123!",
    })
    assert leader_login.status_code == 200, leader_login.text
    leader_headers = {"Authorization": f"Bearer {leader_login.json()['data']['access_token']}"}

    def apply(email, phone, ref=sponsor_ref):
        return client.post("/api/v1/membership/apply", json={
            "full_name": "Phase Eight Applicant", "father_or_spouse_name": "Test Parent",
            "email": email, "mobile_number": phone, "address": "Perundurai Main Road",
            "aadhaar_number": "444433332222", "referral_reference_id": ref,
            "aadhaar_document_url": "private://member/aadhaar",
            "address_document_url": "private://member/address",
        })

    applied = apply("phase8_member@sriramcity.com", "9842200893")
    assert applied.status_code == 201, applied.text
    app_data = applied.json()["data"]
    buyer_id = app_data["application_id"]
    assert client.post("/api/v1/auth/login", json={
        "email": "phase8_member@sriramcity.com", "password": "Anything123456!",
    }).status_code == 401
    assert apply("phase8_member@sriramcity.com", "9842200894").status_code == 409
    assert apply("phase8_member2@sriramcity.com", "9842200893").status_code == 409

    # Admin cannot skip Leader review; assigned Leader can approve; Admin cannot
    # skip required KYC document verification.
    assert client.patch(f"/api/v1/membership/buyers/{buyer_id}/kyc-status", headers=admin_headers,
                        json={"kyc_status": "VERIFIED"}).status_code == 409
    review = client.patch(f"/api/v1/membership/applications/{buyer_id}/leader-review", headers=leader_headers,
                          json={"decision": "APPROVED"})
    assert review.status_code == 200, review.text
    assert client.patch(f"/api/v1/membership/applications/{buyer_id}/leader-review", headers=leader_headers,
                        json={"decision": "REJECTED", "reason": "second decision"}).status_code == 409
    assert client.patch(f"/api/v1/membership/buyers/{buyer_id}/kyc-status", headers=admin_headers,
                        json={"kyc_status": "VERIFIED"}).status_code == 409
    db = SessionLocal()
    try:
        docs = db.query(DocumentRecord).filter(DocumentRecord.buyer_id == UUID(buyer_id)).all()
        doc_ids = [str(doc.id) for doc in docs]
    finally:
        db.close()
    for doc_id in doc_ids:
        assert client.patch(f"/api/v1/documents/vault/{doc_id}/verify", headers=admin_headers,
                            json={"verification_status": "VERIFIED"}).status_code == 200
    final = client.patch(f"/api/v1/membership/buyers/{buyer_id}/kyc-status", headers=admin_headers,
                         json={"kyc_status": "VERIFIED"})
    assert final.status_code == 200, final.text
    token = final.json()["data"]["activation_token"]
    db = SessionLocal()
    try:
        member_user_id = db.query(BuyerProfile.user_id).filter(BuyerProfile.id == UUID(buyer_id)).scalar()
        token_row = db.query(RegistrationActivationToken).filter(
            RegistrationActivationToken.user_id == member_user_id,
            RegistrationActivationToken.purpose == "MEMBER",
        ).order_by(RegistrationActivationToken.created_at.desc()).first()
        token_row.expires_at = token_row.expires_at.replace(year=2000)
        db.commit()
    finally:
        db.close()
    assert client.post("/api/v1/membership/activate", json={
        "token": token, "password": "Phase8MemberPassword!",
    }).status_code == 410
    resend = client.post(f"/api/v1/membership/buyers/{buyer_id}/activation-link", headers=admin_headers)
    assert resend.status_code == 200, resend.text
    token = resend.json()["data"]["activation_token"]
    assert client.post("/api/v1/membership/activate", json={
        "token": token, "password": "Phase8MemberPassword!",
    }).status_code == 200
    assert client.post("/api/v1/auth/login", json={
        "email": "phase8_member@sriramcity.com", "password": "Phase8MemberPassword!",
    }).status_code == 200

    # A Leader rejection is terminal, records a reason, and cannot issue activation.
    rejected = apply("phase8_rejected@sriramcity.com", "9842200895")
    assert rejected.status_code == 201, rejected.text
    rejected_id = rejected.json()["data"]["application_id"]
    bad_reason = client.patch(f"/api/v1/membership/applications/{rejected_id}/leader-review",
                              headers=leader_headers, json={"decision": "REJECTED", "reason": "no"})
    assert bad_reason.status_code == 422
    rejected_review = client.patch(f"/api/v1/membership/applications/{rejected_id}/leader-review",
                                   headers=leader_headers,
                                   json={"decision": "REJECTED", "reason": "Documents are incomplete"})
    assert rejected_review.status_code == 200
    final_reject = client.patch(f"/api/v1/membership/buyers/{rejected_id}/kyc-status", headers=admin_headers,
                                json={"kyc_status": "VERIFIED"})
    assert final_reject.status_code == 409
    history = client.get(f"/api/v1/membership/applications/{rejected_id}/history", headers=admin_headers)
    assert history.status_code == 200
    assert any(row["decision"] == "REJECTED" and row["reason"] == "Documents are incomplete"
               for row in history.json()["data"])

    admin_rejected_member = apply("phase8_admin_reject@sriramcity.com", "9842200896")
    assert admin_rejected_member.status_code == 201, admin_rejected_member.text
    admin_reject_id = admin_rejected_member.json()["data"]["application_id"]
    assert client.patch(f"/api/v1/membership/applications/{admin_reject_id}/leader-review", headers=leader_headers,
                        json={"decision": "APPROVED"}).status_code == 200
    assert client.patch(f"/api/v1/membership/buyers/{admin_reject_id}/kyc-status", headers=admin_headers,
                        json={"kyc_status": "REJECTED", "kyc_notes": "Identity details need correction"}).status_code == 200
    assert client.post("/api/v1/auth/login", json={
        "email": "phase8_admin_reject@sriramcity.com", "password": "AnyPassword123!",
    }).status_code == 401

    rejected_invite = client.post("/api/v1/referrals/partners/invite", headers=admin_headers, json={
        "email": "phase8_leader_reject@sriramcity.com", "full_name": "Rejected Leader",
        "phone": "9842200897", "rera_registration_number": "TN/P8/LEADER/REJECT",
        "pan_number": "ABCDE1234G", "default_brokerage_rate": "2.50",
    })
    assert rejected_invite.status_code == 201, rejected_invite.text
    rejected_leader_id = rejected_invite.json()["data"]["id"]
    bad_leader_reason = client.patch(f"/api/v1/referrals/partners/{rejected_leader_id}/verify", headers=admin_headers,
        json={"verification_status": "REJECTED", "rejection_reason": "No"})
    assert bad_leader_reason.status_code == 422
    leader_rejection = client.patch(f"/api/v1/referrals/partners/{rejected_leader_id}/verify", headers=admin_headers,
        json={"verification_status": "REJECTED", "rejection_reason": "RERA credentials could not be verified"})
    assert leader_rejection.status_code == 200, leader_rejection.text
    assert leader_rejection.json()["data"]["partner_code"] is None
    assert leader_rejection.json()["data"]["referral_reference_id"] is None
    assert not leader_rejection.json()["data"]["is_active"]


def test_phase9_network_pagination_and_role_ownership(isolated_erp_env):
    client = isolated_erp_env["client"]
    SessionLocal = isolated_erp_env["SessionLocal"]
    admin_headers = isolated_erp_env["admin_headers"]

    member_a_id, member_a_headers = isolated_erp_env["create_user"](
        "phase9_member_a@sriramcity.com", "Phase Nine Member A", "9842200911", "MEMBER"
    )
    member_b_id, _ = isolated_erp_env["create_user"](
        "phase9_member_b@sriramcity.com", "Phase Nine Member B", "9842200912", "MEMBER"
    )
    other_member_id, _ = isolated_erp_env["create_user"](
        "phase9_other_member@sriramcity.com", "Unrelated Member", "9842200913", "MEMBER"
    )
    db = SessionLocal()
    try:
        leader_role = db.query(Role).filter(Role.name == "LEADER").first()
        rera_role = db.query(Role).filter(Role.name == "RERA_AGENT").first()
        leader_user = User(email="phase9_leader@sriramcity.com", phone="9842200914", full_name="Scoped Leader",
            hashed_password=get_password_hash("Phase9LeaderPassword!"), is_active=True, is_verified=True,
            roles=[leader_role, rera_role])
        other_leader_user = User(email="phase9_other_leader@sriramcity.com", phone="9842200915", full_name="Other Leader",
            hashed_password=get_password_hash("Phase9LeaderPassword!"), is_active=True, is_verified=True,
            roles=[leader_role, rera_role])
        db.add_all([leader_user, other_leader_user]); db.flush()
        db.add_all([UserProfile(user_id=leader_user.id), UserProfile(user_id=other_leader_user.id)])
        partner_a = ChannelPartner(user_id=leader_user.id, partner_code=next_leader_id(db),
            referral_reference_id=new_referral_reference_id("leader"), rera_registration_number="TN/P9/LEADER/A",
            pan_number="ABCDE3412F", default_brokerage_rate=Decimal("2.50"), verification_status="VERIFIED", is_active=True)
        partner_b = ChannelPartner(user_id=other_leader_user.id, partner_code=next_leader_id(db),
            referral_reference_id=new_referral_reference_id("leader"), rera_registration_number="TN/P9/LEADER/B",
            pan_number="ABCDE3413F", default_brokerage_rate=Decimal("2.50"), verification_status="VERIFIED", is_active=True)
        db.add_all([partner_a, partner_b]); db.flush()
        rows = []
        for idx, user_id, agent in [(1, member_a_id, partner_a), (2, member_b_id, partner_a), (3, other_member_id, partner_b)]:
            row = BuyerProfile(user_id=UUID(user_id), buyer_code=next_member_id(db), full_name=f"Phase Nine Buyer {idx}",
                father_or_spouse_name="Test Parent", mobile_number=f"98422109{idx:02d}", email=f"phase9_buyer{idx}@sriramcity.com",
                address="Perundurai, Erode", aadhaar_number=f"55566677788{idx:01d}", assigned_agent_id=agent.id,
                sponsor_buyer_id=None if idx != 2 else None, kyc_status="PENDING", leader_review_status="PENDING")
            rows.append(row); db.add(row); db.flush()
        rows[1].sponsor_buyer_id = rows[0].id
        db.commit()
        refs = [row.referral_reference_id for row in rows]
        leader_ref = partner_a.referral_reference_id
    finally:
        db.close()

    leader_login = client.post("/api/v1/auth/login", json={
        "email": "phase9_leader@sriramcity.com", "password": "Phase9LeaderPassword!",
    })
    assert leader_login.status_code == 200, leader_login.text
    leader_headers = {"Authorization": f"Bearer {leader_login.json()['data']['access_token']}"}

    scoped = client.get("/api/v1/referrals/network?limit=1", headers=leader_headers)
    assert scoped.status_code == 200
    assert scoped.json()["data"]["scope"] == "LEADER"
    assert scoped.json()["data"]["total"] == 1
    assert scoped.json()["data"]["items"][0]["reference_id"] == refs[0]
    cross_leader = client.get(f"/api/v1/referrals/network?leader_id={new_referral_reference_id('leader')}", headers=leader_headers)
    assert cross_leader.status_code == 403
    assert client.get(f"/api/v1/referrals/network?parent_id={refs[2]}", headers=leader_headers).status_code == 404

    member_network = client.get("/api/v1/referrals/network", headers=member_a_headers)
    assert member_network.status_code == 200
    member_data = member_network.json()["data"]
    assert member_data["self"]["reference_id"] == refs[0]
    assert [row["reference_id"] for row in member_data["direct_referrals"]] == [refs[1]]
    assert refs[2] not in str(member_data)
    assert "email" not in member_data["self"] and "phone" not in member_data["self"]
    assert client.get(f"/api/v1/referrals/network/{refs[2]}/history", headers=member_a_headers).status_code == 403

    admin_search = client.get(f"/api/v1/referrals/network?reference_id={refs[2]}&limit=1", headers=admin_headers)
    assert admin_search.status_code == 200
    assert admin_search.json()["data"]["total"] == 1
    assert admin_search.json()["data"]["items"][0]["leader_id"] is not None
    assert client.get(f"/api/v1/referrals/network/{refs[0]}/history", headers=admin_headers).status_code == 200
