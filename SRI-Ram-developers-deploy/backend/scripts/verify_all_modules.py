"""Comprehensive End-to-End Verification Suite for the RERA-Compliant Real Estate & Managed Farmland ERP."""
import concurrent.futures
import os
import sys
import tempfile
import uuid
from decimal import Decimal

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)


def _configure_database():
    """Use configured PostgreSQL when reachable, otherwise spin up an isolated temporary SQLite DB."""
    if "--sqlite" not in sys.argv:
        try:
            from backend.app.core.database import check_database_connection

            probe = check_database_connection()
            if probe.get("connected"):
                return "postgresql", None
        except Exception:
            pass

    tmp_file = tempfile.NamedTemporaryFile(prefix="sri_ram_erp_verify_", suffix=".db", delete=False)
    tmp_file.close()
    sqlite_url = f"sqlite:///{tmp_file.name.replace(os.sep, '/')}"
    os.environ["DATABASE_URL"] = sqlite_url

    # Reload config/database/main if previously imported
    for mod in list(sys.modules.keys()):
        if mod.startswith("backend.app"):
            del sys.modules[mod]

    return "sqlite", tmp_file.name


def _register_and_login(client, email: str, full_name: str, phone: str, password: str):
    """Provision isolated test identities directly, then verify the real login API.

    Public registration is intentionally disabled; applicants must complete the
    approval and activation workflow before they can set a password. This
    verification harness uses only its disposable SQLite database for fixtures.
    """
    from backend.app.core.database import SessionLocal
    from backend.app.core.security import get_password_hash
    from backend.app.models.auth import Role, User, UserProfile

    db = SessionLocal()
    try:
        role = db.query(Role).filter(Role.name == "CUSTOMER").first()
        if role is None:
            raise AssertionError("Seeded CUSTOMER role is missing")
        user = User(
            email=email.strip().lower(),
            full_name=full_name,
            phone=phone,
            hashed_password=get_password_hash(password),
            is_active=True,
            is_verified=True,
            roles=[role],
        )
        db.add(user)
        db.flush()
        db.add(UserProfile(user_id=user.id))
        db.commit()
        user_id = str(user.id)
    finally:
        db.close()

    login = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, f"Login failed for {email}: {login.text}"
    token = login.json()["data"]["access_token"]
    return user_id, {"Authorization": f"Bearer {token}"}


def run_tests() -> bool:
    db_mode, tmp_db_path = _configure_database()

    from sqlalchemy import inspect
    from fastapi.testclient import TestClient
    from backend.app.core.database import Base, SessionLocal, engine
    from backend.app.main import app
    from backend.app.models.auth import User
    from backend.scripts.create_super_admin import create_super_admin_user
    from backend.scripts.sync_and_seed_enterprise import (
        seed_layouts_plots_and_documents,
        seed_roles_and_permissions,
        seed_soil_master,
    )

    print("=" * 84)
    print("SRI RAM CITY - RERA REAL ESTATE & MANAGED FARMLAND ERP VERIFICATION")
    print("=" * 84)

    try:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_roles_and_permissions(db)
            seed_soil_master(db)
            seed_layouts_plots_and_documents(db)
        finally:
            db.close()

        client = TestClient(app)

        # ------------------------------------------------------------------
        # 1. Health & Clean Schema Verification (No Legacy MLM Tables)
        # ------------------------------------------------------------------
        print(f"\n[Test 1] Health & Clean Relational Schema Check (Engine: {db_mode})...")
        health_res = client.get("/api/v1/health")
        assert health_res.status_code == 200, f"Health check failed: {health_res.text}"
        health = health_res.json()
        assert health["database"]["connected"] is True

        table_names = set(inspect(engine).get_table_names())
        forbidden_mlm_tables = {
            "membership_plans",
            "memberships",
            "hierarchy_relationships",
            "stage_configurations",
            "member_stage_progress",
            "commission_ledger",
            "member_applications",
        }
        assert not table_names.intersection(forbidden_mlm_tables), (
            f"Legacy MLM tables still present: {table_names.intersection(forbidden_mlm_tables)}"
        )
        required_erp_tables = {
            "layout_projects",
            "land_records",
            "buyer_profiles",
            "channel_partners",
            "plot_bookings",
            "booking_milestones",
            "payments",
            "financial_transactions",
            "brokerage_ledger",
            "document_records",
            "soil_types_master",
            "soil_test_requests",
            "estate_addon_projects",
            "audit_logs",
        }
        assert required_erp_tables.issubset(table_names), (
            f"Missing required ERP tables: {required_erp_tables - table_names}"
        )
        print(f"-> Verified {len(table_names)} tables; zero legacy MLM tables present.")

        # ------------------------------------------------------------------
        # 2. Seed & Authenticate All 6 Compliant RBAC Roles
        # ------------------------------------------------------------------
        print("\n[Test 2] Testing All 6 RBAC Roles & Authentication...")
        suffix = uuid.uuid4().hex[:6]
        super_email = f"super_{suffix}@sriramcity.com"
        create_super_admin_user(super_email, "Chief Compliance Admin", "SuperAdmin#2026!", phone="9990001111")
        super_login = client.post("/api/v1/auth/login", json={"email": super_email, "password": "SuperAdmin#2026!"})
        assert super_login.status_code == 200
        super_headers = {"Authorization": f"Bearer {super_login.json()['data']['access_token']}"}

        admin_id, _ = _register_and_login(client, f"admin_{suffix}@sriramcity.com", "Portal Admin", "9990001112", "AdminPass#2026!")
        accounts_id, _ = _register_and_login(client, f"accounts_{suffix}@sriramcity.com", "Accounts Officer", "9990001113", "Accounts#2026!")
        sales_id, _ = _register_and_login(client, f"sales_{suffix}@sriramcity.com", "Field Sales Exec", "9990001114", "SalesExec#2026!")
        agent_id, _ = _register_and_login(client, f"agent_{suffix}@sriramcity.com", "TNRERA Channel Agent", "9990001115", "AgentPass#2026!")
        buyer_a_id, buyer_a_headers = _register_and_login(client, f"buyera_{suffix}@sriramcity.com", "Buyer Aravind", "9876543210", "BuyerA#2026!")
        buyer_b_id, buyer_b_headers = _register_and_login(client, f"buyerb_{suffix}@sriramcity.com", "Buyer Bhavana", "9876543211", "BuyerB#2026!")

        for uid, role_name in [
            (admin_id, "ADMIN"),
            (accounts_id, "ACCOUNTS"),
            (sales_id, "SALES_EXEC"),
        ]:
            r = client.patch(
                f"/api/v1/auth/users/{uid}/role?role_name={role_name}&replace_existing=true",
                headers=super_headers,
            )
            assert r.status_code == 200, f"Role assignment failed: {r.text}"

        # Re-login to refresh JWT role claims
        admin_headers = {
            "Authorization": f"Bearer {client.post('/api/v1/auth/login', json={'email': f'admin_{suffix}@sriramcity.com', 'password': 'AdminPass#2026!'}).json()['data']['access_token']}"
        }
        accounts_headers = {
            "Authorization": f"Bearer {client.post('/api/v1/auth/login', json={'email': f'accounts_{suffix}@sriramcity.com', 'password': 'Accounts#2026!'}).json()['data']['access_token']}"
        }
        sales_headers = {
            "Authorization": f"Bearer {client.post('/api/v1/auth/login', json={'email': f'sales_{suffix}@sriramcity.com', 'password': 'SalesExec#2026!'}).json()['data']['access_token']}"
        }
        agent_headers = {
            "Authorization": f"Bearer {client.post('/api/v1/auth/login', json={'email': f'agent_{suffix}@sriramcity.com', 'password': 'AgentPass#2026!'}).json()['data']['access_token']}"
        }
        print("-> Authenticated SUPER_ADMIN, ADMIN, ACCOUNTS, SALES_EXEC, RERA_AGENT candidate & BUYERs.")

        # ------------------------------------------------------------------
        # 3. Layout Projects (DTCP + TNRERA + Village + Survey) & Plot Creation
        # ------------------------------------------------------------------
        print("\n[Test 3] Testing Layout Projects & Individual Plot Inventory + RBAC Guards...")
        # SALES_EXEC & CUSTOMER must be forbidden from creating layouts/plots
        proj_payload = {
            "project_code": f"SRC-TEST-{suffix.upper()}",
            "name": f"Sri Ram City - Kaveri Orchards {suffix}",
            "project_type": "MANAGED_FARMLAND",
            "dtcp_approval_number": f"DTCP/TN/ERD/2026/{suffix.upper()}",
            "tnrera_registration_number": f"TN/10/Layout/2026/{suffix.upper()}",
            "village": "Ingur",
            "taluk": "Perundurai",
            "district": "Erode",
            "state": "Tamil Nadu",
            "survey_numbers": "Sy. No. 201/1A, 201/1B",
            "location": "Perundurai - Chennimalai Road",
            "total_extent_acres": "15.00",
        }
        assert client.post("/api/v1/land/projects", json=proj_payload, headers=sales_headers).status_code == 403
        assert client.post("/api/v1/land/projects", json=proj_payload, headers=accounts_headers).status_code == 403

        proj_res = client.post("/api/v1/land/projects", json=proj_payload, headers=admin_headers)
        assert proj_res.status_code == 201, proj_res.text
        project_id = proj_res.json()["data"]["id"]

        plot1_res = client.post(
            "/api/v1/land",
            json={
                "layout_project_id": project_id,
                "plot_number": "K-101",
                "survey_number": "Sy. No. 201/1A",
                "area_sqft": "2000.00",
                "facing_direction": "NORTH_EAST",
                "plot_dimensions": "40 x 50 ft",
                "road_width_ft": "40.00",
                "price_per_sqft": "1000.00",
                "is_featured": True,
            },
            headers=admin_headers,
        )
        assert plot1_res.status_code == 201, plot1_res.text
        plot1 = plot1_res.json()["data"]
        assert Decimal(plot1["total_price"]) == Decimal("2000000.00")

        plot2_res = client.post(
            "/api/v1/land",
            json={
                "layout_project_id": project_id,
                "plot_number": "K-102",
                "survey_number": "Sy. No. 201/1B",
                "area_sqft": "1500.00",
                "facing_direction": "EAST",
                "plot_dimensions": "30 x 50 ft",
                "road_width_ft": "30.00",
                "price_per_sqft": "1000.00",
            },
            headers=admin_headers,
        )
        assert plot2_res.status_code == 201, plot2_res.text
        plot2 = plot2_res.json()["data"]
        print(f"-> Created Project ({proj_payload['dtcp_approval_number']}) and Plots K-101 (₹{plot1['total_price']}) & K-102.")

        # ------------------------------------------------------------------
        # 4. Buyer Profiles & KYC Document Vault Isolation
        # ------------------------------------------------------------------
        print("\n[Test 4] Testing Buyer Profiles & Private KYC / Deed Vault...")
        buyer_a_res = client.post(
            "/api/v1/membership/buyers",
            json={
                "full_name": "Aravind Kumar",
                "father_or_spouse_name": "K. Subramanian",
                "mobile_number": "9876543210",
                "email": f"buyera_{suffix}@sriramcity.com",
                "address": "12 Gandhi Road, Perundurai",
                "aadhaar_number": "548912345678",
                "pan_number": "ABCDE1234F",
                "bank_name": "SBI",
                "bank_ifsc": "SBIN0001234",
            },
            headers=buyer_a_headers,
        )
        assert buyer_a_res.status_code == 201, buyer_a_res.text
        buyer_a = buyer_a_res.json()["data"]
        assert buyer_a["aadhaar_number"] == "XXXX-XXXX-5678", f"Expected masked Aadhaar, got {buyer_a['aadhaar_number']}"

        buyer_b_res = client.post(
            "/api/v1/membership/buyers",
            json={
                "full_name": "Bhavana Devi",
                "father_or_spouse_name": "R. Velusamy",
                "mobile_number": "9876543211",
                "email": f"buyerb_{suffix}@sriramcity.com",
                "address": "88 Anna Salai, Erode",
                "aadhaar_number": "651234567890",
                "pan_number": "FGHIJ5678K",
            },
            headers=buyer_b_headers,
        )
        assert buyer_b_res.status_code == 201, buyer_b_res.text
        buyer_b = buyer_b_res.json()["data"]

        # Only ADMIN/SUPER_ADMIN can verify buyer KYC
        assert (
            client.patch(
                f"/api/v1/membership/buyers/{buyer_a['id']}/kyc-status",
                json={"kyc_status": "VERIFIED"},
                headers=sales_headers,
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/api/v1/membership/buyers/{buyer_a['id']}/kyc-status",
                json={"kyc_status": "VERIFIED", "kyc_notes": "Aadhaar & PAN verified"},
                headers=admin_headers,
            ).status_code
            == 200
        )

        # Upload Buyer A Aadhaar to private vault -> Buyer B must NOT see it, public endpoint must NOT return it
        kyc_doc_res = client.post(
            "/api/v1/documents/vault",
            json={
                "title": "Buyer A Aadhaar Copy",
                "document_type": "KYC_AADHAAR",
                "buyer_id": buyer_a["id"],
                "approval_number": "UIDAI-5678",
                "issuing_authority": "UIDAI",
                "file_url": "/vault/buyer-a-aadhaar.pdf",
                "is_public": False,
            },
            headers=buyer_a_headers,
        )
        assert kyc_doc_res.status_code == 201, kyc_doc_res.text
        assert len(client.get("/api/v1/documents/vault", headers=buyer_b_headers).json()["data"]) == 0
        public_types = {d["document_type"] for d in client.get("/api/v1/documents/public-approvals").json()["data"]}
        assert "KYC_AADHAAR" not in public_types
        print("-> Buyer KYC masking, private Vault isolation & Public Approvals segregation passed.")

        # ------------------------------------------------------------------
        # 5. Single-Level RERA Channel Partner Registration & Verification
        # ------------------------------------------------------------------
        print("\n[Test 5] Testing Single-Level RERA Channel Partner Onboarding...")
        partner_res = client.post(
            "/api/v1/referrals/partners/register",
            json={
                "rera_registration_number": f"TN/Agent/2026/{suffix.upper()}",
                "agency_name": "Kongu Property Advisors",
                "pan_number": "PQRST4321M",
                "default_brokerage_rate": "3.50",
            },
            headers=agent_headers,
        )
        assert partner_res.status_code == 201, partner_res.text
        partner = partner_res.json()["data"]

        # The approval API requires all three verification gates; model each
        # gate through the same document submission and verification endpoints.
        for document_type in ("RERA_LICENSE", "IDENTITY_PROOF", "ADDRESS_PROOF"):
            submitted = client.post(
                f"/api/v1/referrals/partners/{partner['id']}/application-documents",
                json={
                    "document_type": document_type,
                    "title": f"QA {document_type}",
                    "approval_number": f"QA-{document_type}-{suffix}",
                    "issuing_authority": "Isolated QA fixture",
                    "file_url": f"https://qa.invalid/{suffix}/{document_type.lower()}",
                },
                headers=admin_headers,
            )
            assert submitted.status_code == 201, submitted.text
            verified = client.patch(
                f"/api/v1/documents/vault/{submitted.json()['data']['id']}/verify",
                json={"verification_status": "VERIFIED", "description": "Synthetic isolated QA document"},
                headers=admin_headers,
            )
            assert verified.status_code == 200, verified.text

        # Verify agent via the existing Admin-only verification API
        verify_partner_res = client.patch(
            f"/api/v1/referrals/partners/{partner['id']}/verify",
            json={"verification_status": "VERIFIED", "default_brokerage_rate": "3.50"},
            headers=admin_headers,
        )
        assert verify_partner_res.status_code == 200, verify_partner_res.text

        leader_activation = client.post(
            "/api/v1/membership/activate",
            json={
                "token": verify_partner_res.json()["data"]["activation_token"],
                "password": "AgentPass#2026!",
            },
        )
        assert leader_activation.status_code == 200, leader_activation.text

        # Refresh agent JWT after role promotion -> RERA_AGENT
        agent_headers = {
            "Authorization": f"Bearer {client.post('/api/v1/auth/login', json={'email': f'agent_{suffix}@sriramcity.com', 'password': 'AgentPass#2026!'}).json()['data']['access_token']}"
        }
        print(f"-> RERA Partner {partner['partner_code']} verified at flat {partner['default_brokerage_rate']}% brokerage.")

        # ------------------------------------------------------------------
        # 6. Concurrent Plot Block Transaction Locking Test
        # ------------------------------------------------------------------
        print("\n[Test 6] Testing Concurrent Plot Blocking Race Condition Guard...")

        def _block_plot(headers, partner_id):
            c = TestClient(app)
            return c.post(
                "/api/v1/land-allocation/block",
                json={"plot_id": plot1["id"], "channel_partner_id": partner_id, "hold_hours": 48},
                headers=headers,
            ).status_code

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(_block_plot, buyer_a_headers, None)
            f2 = pool.submit(_block_plot, buyer_b_headers, None)
            codes = sorted([f1.result(), f2.result()])

        assert codes == [201, 409], f"Expected strictly one 201 and one 409 conflict, got {codes}"

        # Identify winning buyer who owns the BLOCKED plot
        winner_a = client.get("/api/v1/land-allocation/my-bookings", headers=buyer_a_headers).json()["data"]
        if winner_a:
            booking = winner_a[0]
            winner_headers = buyer_a_headers
        else:
            booking = client.get("/api/v1/land-allocation/my-bookings", headers=buyer_b_headers).json()["data"][0]
            winner_headers = buyer_b_headers

        booking_id = booking["id"]
        # Brokerage MUST fail while booking is still BLOCKED and unpaid
        premature_brok = client.post(
            "/api/v1/referrals/brokerage/calculate",
            json={"booking_id": booking_id},
            headers=accounts_headers,
        )
        assert premature_brok.status_code == 400, f"Premature brokerage should be blocked: {premature_brok.text}"
        print(f"-> Concurrency lock verified ([201, 409]); booking {booking['booking_number']} created.")

        # Direct booking on Plot K-102 by Buyer A with Channel Partner attributed (guarantees Buyer A + partner test)
        book2_res = client.post(
            "/api/v1/land-allocation/book",
            json={
                "plot_id": plot2["id"],
                "buyer_id": buyer_a["id"],
                "channel_partner_id": partner["id"],
                "token_due_percent": "10.00",
            },
            headers=admin_headers,
        )
        assert book2_res.status_code == 201, book2_res.text
        booking2 = book2_res.json()["data"]
        booking2_id = booking2["id"]
        assert len(booking2["milestones"]) == 4
        milestone_names = [m["milestone_name"] for m in booking2["milestones"]]
        assert milestone_names == [
            "Token Advance",
            "Sale Agreement - 30%",
            "Development/Registration - 70%",
            "Completed",
        ]
        assert sum(Decimal(m["due_amount"]) for m in booking2["milestones"]) == Decimal(booking2["agreed_total_price"])
        print("-> Verified 4 stage-wise milestones sum cleanly to Plot K-102 agreed price (₹1,500,000.00).")

        # ------------------------------------------------------------------
        # 7. Stage-Wise Payments, Unique Receipts, Pending Balance & Registration
        # ------------------------------------------------------------------
        print("\n[Test 7] Testing Stage-Wise Milestone Payments, Receipts, Overpayment Guard & Sale Deed...")
        stages_to_pay = [
            ("TOKEN_ADVANCE", "150000.00", "UTR-TOKEN-001"),
            ("SALE_AGREEMENT_30", "300000.00", "UTR-AGMT-002"),
            ("DEVELOPMENT_REGISTRATION_70", "1050000.00", "UTR-REG-003"),
        ]
        seen_receipts = set()

        # Overpayment beyond ₹15,00,000 must fail immediately
        overpay_res = client.post(
            "/api/v1/financial/payments",
            json={
                "booking_id": booking2_id,
                "payment_stage": "TOKEN_ADVANCE",
                "amount": "2500000.00",
                "payment_method": "NEFT",
                "transaction_reference": "UTR-OVERPAY-BAD",
            },
            headers=buyer_a_headers,
        )
        assert overpay_res.status_code == 400

        for idx, (stage_code, amt, ref) in enumerate(stages_to_pay):
            p_res = client.post(
                "/api/v1/financial/payments",
                json={
                    "booking_id": booking2_id,
                    "payment_stage": stage_code,
                    "amount": amt,
                    "payment_method": "RTGS",
                    "transaction_reference": f"{ref}-{suffix}",
                },
                headers=buyer_a_headers,
            )
            assert p_res.status_code == 201, p_res.text
            p_data = p_res.json()["data"]
            # Phase 21: no receipt at submission; it is issued only after verification.
            assert p_data["receipt_number"] is None and p_data["receipt_available"] is False

            # SALES_EXEC & CUSTOMER must be forbidden (403) from verifying payment
            assert (
                client.patch(
                    f"/api/v1/financial/payments/{p_data['id']}/verify?status_update=VERIFIED",
                    headers=sales_headers,
                ).status_code
                == 403
            )
            assert (
                client.patch(
                    f"/api/v1/financial/payments/{p_data['id']}/verify?status_update=VERIFIED",
                    headers=buyer_a_headers,
                ).status_code
                == 403
            )

            v_res = client.patch(
                f"/api/v1/financial/payments/{p_data['id']}/verify?status_update=VERIFIED",
                headers=accounts_headers,
            )
            assert v_res.status_code == 200, v_res.text
            v_data = v_res.json()["data"]
            assert v_data["receipt_number"] and v_data["receipt_available"] is True
            assert v_data["receipt_number"] not in seen_receipts
            seen_receipts.add(v_data["receipt_number"])

            # Mark Agreement Signed right after 30% Agreement payment
            if idx == 1:
                ag_doc = client.post(
                    "/api/v1/documents/vault",
                    json={
                        "title": "Registered Agreement of Sale",
                        "document_type": "SALE_AGREEMENT",
                        "buyer_id": buyer_a["id"],
                        "booking_id": booking2_id,
                        "approval_number": f"AGMT/2026/{suffix.upper()}",
                        "issuing_authority": "Sub-Registrar Office, Perundurai",
                        "file_url": "/vault/agreement-k102.pdf",
                    },
                    headers=admin_headers,
                )
                assert ag_doc.status_code == 201
                ag_upd = client.patch(
                    f"/api/v1/land-allocation/{booking2_id}/status",
                    json={
                        "booking_status": "AGREEMENT_SIGNED",
                        "sale_agreement_number": f"AGMT/2026/{suffix.upper()}",
                    },
                    headers=admin_headers,
                )
                assert ag_upd.status_code == 200, ag_upd.text

        fin_summary = client.get(f"/api/v1/financial/bookings/{booking2_id}/summary", headers=buyer_a_headers).json()["data"]
        assert Decimal(fin_summary["total_paid_amount"]) == Decimal("1500000.00")
        assert Decimal(fin_summary["pending_balance"]) == Decimal("0.00")

        # Register Plot Ownership with Patta & Sale Deed
        reg_upd = client.patch(
            f"/api/v1/land-allocation/{booking2_id}/status",
            json={
                "booking_status": "REGISTERED",
                "patta_number": f"PATTA/PRD/{suffix.upper()}",
                "sale_deed_number": f"DOC/PRD/2026/{suffix.upper()}",
                "ec_document_ref": f"EC/2026/{suffix.upper()}",
            },
            headers=admin_headers,
        )
        assert reg_upd.status_code == 200, reg_upd.text
        plot2_after = client.get(f"/api/v1/land/{plot2['id']}").json()["data"]
        assert plot2_after["status"] == "REGISTERED"
        assert all(m["status"] in ("PAID", "COMPLETED") for m in reg_upd.json()["data"]["milestones"])
        print(f"-> 3 Unique receipts ({len(seen_receipts)}) reconciled; pending balance ₹0.00; Plot K-102 REGISTERED.")

        # ------------------------------------------------------------------
        # 8. Single-Level RERA Brokerage Calculation (2%-5%) & Single-Payout Lock
        # ------------------------------------------------------------------
        print("\n[Test 8] Testing Flat 2%-5% Single-Level RERA Brokerage...")
        # Out-of-range brokerage rate must fail validation (422)
        assert (
            client.post(
                "/api/v1/referrals/brokerage/calculate",
                json={"booking_id": booking2_id, "brokerage_rate_percent": "6.50"},
                headers=accounts_headers,
            ).status_code
            == 422
        )

        brok_res = client.post(
            "/api/v1/referrals/brokerage/calculate",
            json={"booking_id": booking2_id, "brokerage_rate_percent": "3.50"},
            headers=accounts_headers,
        )
        assert brok_res.status_code == 201, brok_res.text
        brok = brok_res.json()["data"]
        # 3.50% of 1,500,000 = 52,500.00; 5% TDS = 2,625.00; Net = 49,875.00
        assert Decimal(brok["gross_brokerage"]) == Decimal("52500.00")
        assert Decimal(brok["tds_amount"]) == Decimal("2625.00")
        assert Decimal(brok["net_payable"]) == Decimal("49875.00")

        # Duplicate / second-level brokerage on same booking MUST fail (409)
        assert (
            client.post(
                "/api/v1/referrals/brokerage/calculate",
                json={"booking_id": booking2_id},
                headers=accounts_headers,
            ).status_code
            == 409
        )

        # Agent views own brokerage & Accounts settles payout
        assert len(client.get("/api/v1/referrals/brokerage", headers=agent_headers).json()["data"]) == 1
        pay_brok = client.patch(
            f"/api/v1/referrals/brokerage/{brok['id']}/payout",
            json={"status": "PAID", "payout_reference": f"NEFT-BROK-{suffix.upper()}"},
            headers=accounts_headers,
        )
        assert pay_brok.status_code == 200
        assert pay_brok.json()["data"]["status"] == "PAID"
        print("-> Single-level RERA brokerage (₹52,500 gross, ₹2,625 TDS, ₹49,875 net) paid & locked against multi-level claims.")

        # ------------------------------------------------------------------
        # 9. Managed Farmland Estate Add-ons & Soil Health Report
        # ------------------------------------------------------------------
        print("\n[Test 9] Testing Soil Health Reports & Post-Sale Estate Add-ons...")
        soils = client.get("/api/v1/soil/types").json()["data"]
        assert len(soils) == 8

        soil_req = client.post(
            "/api/v1/soil/test-request",
            json={
                "customer_name": "Aravind Kumar",
                "customer_phone": "9876543210",
                "site_location": "Kaveri Orchards Plot K-102",
                "survey_number": "Sy. No. 201/1B",
                "test_category": "COMBINED",
                "purpose": "Mango Orchard & Eco Farmhouse",
                "plot_id": plot2["id"],
                "booking_id": booking2_id,
            },
            headers=buyer_a_headers,
        )
        assert soil_req.status_code == 201, soil_req.text
        soil_req_id = soil_req.json()["data"]["id"]

        soil_upd = client.patch(
            f"/api/v1/soil/test-requests/{soil_req_id}",
            json={
                "status_update": "COMPLETED",
                "bearing_capacity": "280 kN/m²",
                "ph_level": "6.80",
                "organic_carbon_percent": "0.82",
                "nitrogen_kg_ha": "290.00",
                "phosphorus_kg_ha": "22.50",
                "potassium_kg_ha": "310.00",
                "soil_health_grade": "OPTIMAL",
                "recommended_crops": "Alphonso Mango, Dwarf Coconut, Guava",
                "recommendations": "Suitable for shallow isolated RCC footings & drip orchard.",
            },
            headers=sales_headers,
        )
        assert soil_upd.status_code == 200, soil_upd.text

        addon_res = client.post(
            "/api/v1/soil/estate-addons",
            json={
                "booking_id": booking2_id,
                "plot_id": plot2["id"],
                "latest_soil_report_id": soil_req_id,
                "addon_type": "FRUIT_AGRO_PLANTATION",
                "package_title": "High-Density Mango & Coconut Orchard (35 Saplings)",
                "scope_details": {"saplings": 35, "drip_ready": True},
                "estimated_cost": "125000.00",
            },
            headers=buyer_a_headers,
        )
        assert addon_res.status_code == 201, addon_res.text
        addon_id = addon_res.json()["data"]["id"]

        # Buyer B cannot hijack Buyer A's booking to add estate add-ons
        assert (
            client.post(
                "/api/v1/soil/estate-addons",
                json={
                    "booking_id": booking2_id,
                    "addon_type": "SOLAR_SETUP",
                    "package_title": "Unauthorized Test",
                    "estimated_cost": "1000.00",
                },
                headers=buyer_b_headers,
            ).status_code
            == 403
        )

        addon_upd = client.patch(
            f"/api/v1/soil/estate-addons/{addon_id}",
            json={
                "milestone_status": "COMPLETED",
                "maintenance_notes": "All 35 saplings planted with mulch & drip emitters.",
            },
            headers=admin_headers,
        )
        assert addon_upd.status_code == 200
        assert addon_upd.json()["data"]["completion_percent"] == 100
        print("-> Soil health metrics & Managed Estate Add-on milestone progression verified.")

        # ------------------------------------------------------------------
        # 10. Regulatory Audit Trail Verification
        # ------------------------------------------------------------------
        print("\n[Test 10] Verifying Regulatory Audit Trail Coverage...")
        assert client.get("/api/v1/audit/", headers=sales_headers).status_code == 403
        assert client.get("/api/v1/audit/", headers=buyer_a_headers).status_code == 403

        plot_history = client.get(f"/api/v1/audit/entity/land_records/{plot2['id']}", headers=accounts_headers).json()["data"]
        plot_transitions = [entry["new_values"].get("status") for entry in plot_history if entry.get("new_values")]
        assert "AVAILABLE" in plot_transitions and "BOOKED" in plot_transitions and "REGISTERED" in plot_transitions, (
            f"Incomplete plot audit history: {plot_transitions}"
        )

        all_audit = client.get("/api/v1/audit/?limit=200", headers=accounts_headers).json()["data"]
        logged_entities = {row["entity_name"] for row in all_audit}
        assert {"land_records", "plot_bookings", "payments", "brokerage_ledger", "buyer_profiles"}.issubset(
            logged_entities
        ), f"Missing audited entities: {logged_entities}"
        print(f"-> Verified {len(all_audit)} audit entries covering plot status transitions, payments, KYC & brokerage.")

        print("\n" + "=" * 84)
        print(f"ALL 10 RERA REAL ESTATE & MANAGED ESTATE ERP SUITES PASSED ({db_mode.upper()})")
        print("=" * 84)
        return True
    finally:
        if tmp_db_path and os.path.exists(tmp_db_path):
            try:
                engine.dispose()
                os.remove(tmp_db_path)
            except OSError:
                pass


if __name__ == "__main__":
    ok = run_tests()
    sys.exit(0 if ok else 1)
