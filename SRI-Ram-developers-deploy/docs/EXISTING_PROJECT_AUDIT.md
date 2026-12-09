# SRI RAM CITY – EXISTING PROJECT AUDIT

## 1. Project Technology Stack Audit

The repository was verified against actual installed versions and runtime environments:

| Layer | Documented Technology | Actual Verified Version | Status |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React 18 | `react@18.3.1`, `react-dom@18.3.1` | Verified Operational |
| **Build Tooling** | Vite 6 | `vite@6.4.5` | Verified (Builds in 7.5s - 9.1s) |
| **Language** | TypeScript | `typescript@5.6.3` | Verified (Strict Typechecking) |
| **Styling** | Tailwind CSS | `tailwindcss@3.4.17` | Configured with Luxury Palette |
| **3D Rendering** | Three.js | `three@0.174.0`, `@types/three@0.174.0` | Verified (WebGL 3D Solar System) |
| **Backend Runtime** | Python 3.13 | Python 3.13.5 (Windows x86_64) | Verified Operational |
| **API Framework** | FastAPI | `fastapi@0.115.11`, `uvicorn@0.34.0` | Verified (Swagger at `/docs`) |
| **Database Engine** | PostgreSQL 18 | PostgreSQL 18.6 on x86_64-windows | Active on `localhost:5432` |
| **ORM / Migration** | SQLAlchemy 2.0 & Alembic | `sqlalchemy@2.0.38`, `alembic@1.15.1` | 26 Normalized Tables Synchronized |
| **Security / Auth** | Argon2id & PyJWT | `argon2-cffi@25.1.0`, `pyjwt@2.10.1` | 64-Byte Secret Key & Token Auth |

---

## 2. Frontend Source Code Audit

### Public Modules & Layout
- `frontend/src/components/3d/PlanetIntro.tsx`: **Upgraded & Verified.** Features a full 3D Solar System (Sun with multi-layered glowing corona, 8 orbiting planets with axial rotation and realistic surface textures, Saturn rings, starfield, atmospheric glow, Skip Intro, and a 100% static brand reveal screen navigable via click or right-click).
- `frontend/src/pages/public/HomePage.tsx`: **Upgraded & Verified.** 16 sequential story-driven sections matching international standards: Hero, About Company, Vision & Mission, Why Choose Us, Services, Featured Plots, Soil Information, Soil Testing, Land Buying Guide, 15-Stage Construction Guide, Building Materials, Government Approvals, Construction Planning, FAQs, Contact Form (connected to PostgreSQL `/api/v1/enquiries`), and Footer.
- `frontend/src/components/layout/MainLayout.tsx`: **Upgraded & Verified.** Top announcement bar with Perundurai address, sticky responsive navbar, bilingual switcher, dropdown guides, 3D replay action, and contact CTA.
- `frontend/src/context/LanguageContext.tsx`: **Upgraded & Verified.** Complete bilingual translation dictionary in English and Tamil covering all 16 sections, celestial guidance, geotechnical soil data, and disclaimers.
- `frontend/src/pages/public/PropertiesPage.tsx`: **Upgraded & Verified.** Dual-mode property showcase (Card Grid and Interactive Masterplan Layout Map) with live plot reservation and site visit scheduling modals.
- `frontend/src/pages/public/SoilInfoPage.tsx`: **Fully Implemented.** 8 soil types with geotechnical bearing capacities, drainage specs, and test booking form.
- `frontend/src/pages/public/ConstructionGuidePage.tsx`: **Fully Implemented.** 15 civil engineering stages and 11 material categories.
- `frontend/src/pages/public/LandBuyingGuidePage.tsx`: **Fully Implemented.** Revenue documents checklist (Patta, Chitta, A-Register, FMB, EC, Parent Deeds).
- `frontend/src/pages/public/ApprovalsPage.tsx`: **Fully Implemented.** Verified statutory certificates (DTCP/TN/ERD/2022/481, TN/10/Layout/2023/1029, Panchayat NOC).
- `frontend/src/pages/public/SchemesPage.tsx`: **Fully Implemented.** 6 investment tiers, 1:2 binary tree explanation, and interactive Membership Application Modal (Page 12 of PDF).

### Consoles & Role-Gated Portals
- `frontend/src/pages/admin/AdminDashboard.tsx`: **Enriched.** Live verification queue for pending member applications, soil test requests, site visit scheduling, and PostgreSQL 18 schema health metrics.
- `frontend/src/pages/admin/EmployeeManagement.tsx`: **Fully Implemented.** Staff directory, department allocation, and new staff registration connected to `/api/v1/employees`.
- `frontend/src/pages/admin/AuditLogManagement.tsx`: **Fully Implemented.** Immutable audit trail viewer with action filtering and JSON state diffs connected to `/api/v1/audit`.
- `frontend/src/pages/admin/UserManagement.tsx`: **Connected.** User directory, active toggle, and role modification.
- `frontend/src/pages/admin/LandManagement.tsx`: **Connected.** Add, edit, publish, and delete land plots.
- `frontend/src/pages/member/MemberDashboard.tsx`: **Operational.** Displays unique Member ID (`SRC-MEM-XXXX`), current stage progress, and interactive 1:2 binary referral tree.
- `frontend/src/pages/member/MyPlots.tsx`: **Operational.** Tracks allocated plots through the 5 statutory states with Patta & Sale Deed numbers.
- `frontend/src/pages/member/Financials.tsx`: **Operational.** Passbook ledger and payment receipt submission modal.
- `frontend/src/pages/staff/StaffDashboard.tsx` & `EnquiryManagement.tsx`: **Operational.** Lead pipeline, site visit coordination, and customer call logging.

---

## 3. Backend Endpoints & API Controllers Audit

| Router Module | File Path | Registered Endpoints | Test Status |
| :--- | :--- | :--- | :--- |
| `health` | `backend/app/api/v1/endpoints/health.py` | `GET /api/v1/health` | Passed (100%) |
| `auth` | `backend/app/api/v1/endpoints/auth.py` | `POST /register`, `POST /login`, `GET /me`, `GET /users`, `PATCH /users/{id}/role` | Passed (100%) |
| `land` | `backend/app/api/v1/endpoints/land.py` | `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `DELETE /{id}`, `POST /{id}/reserve` | Passed (100%) |
| `enquiries` | `backend/app/api/v1/endpoints/enquiries.py`| `POST /`, `GET /`, `PATCH /{id}` | Passed (100%) |
| `membership` | `backend/app/api/v1/endpoints/membership.py` | `GET /schemes`, `POST /apply`, `GET /applications`, `PATCH /applications/{id}/status`, `GET /my-membership` | Passed (100%) |
| `referrals` | `backend/app/api/v1/endpoints/referrals.py`| `GET /tree`, `GET /direct-referrals`, `POST /assign-sponsor` | Passed (100%) |
| `stages` | `backend/app/api/v1/endpoints/stages.py` | `GET /matrix`, `GET /my-progress`, `POST /evaluate-progression` | Passed (100%) |
| `soil` | `backend/app/api/v1/endpoints/soil.py` | `GET /types`, `POST /test-request`, `GET /test-requests`, `PATCH /test-requests/{id}` | Passed (100%) |
| `site_visits`| `backend/app/api/v1/endpoints/site_visits.py` | `POST /book`, `GET /`, `PATCH /{id}` | Passed (100%) |
| `documents` | `backend/app/api/v1/endpoints/documents.py`| `GET /public-approvals`, `POST /upload-approval` | Passed (100%) |
| `financial` | `backend/app/api/v1/endpoints/financial.py` | `POST /payments`, `GET /payments`, `PATCH /payments/{id}/verify`, `GET /transactions` | Passed (100%) |
| `land_alloc` | `backend/app/api/v1/endpoints/land_allocation.py`| `GET /my-allocations`, `GET /all`, `PATCH /{id}/status` | Passed (100%) |
| `employees` | `backend/app/api/v1/endpoints/employees.py` | `GET /`, `POST /`, `GET /my-assignments` | Passed (100%) |
| `audit` | `backend/app/api/v1/endpoints/audit.py` | `GET /` (Admin audit trail with entity and action filters) | Passed (100%) |

---

## 4. PostgreSQL Database Schema Audit (26 Tables)

All tables exist and have been seeded in `sriramcity_db` on PostgreSQL 18.6:
1. `users`: Core identity, phone numbers, Argon2id hashes, KYC verification flag.
2. `roles`: Role definitions (`admin`, `staff`, `member`, `customer`).
3. `permissions`: Granular permissions for financial verification, stage evaluation, plot reservations.
4. `user_roles`: Association table for many-to-many user-role assignment.
5. `role_permissions`: Association table for role permissions.
6. `user_profiles`: Aadhaar number, PAN, nominee name, relationship, bank IFSC.
7. `membership_plans`: 6 documented tiers (₹10k to ₹200k), land allotment dimensions.
8. `memberships`: Member record, unique identifier (`SRC-MEM-XXXX`), active status.
9. `member_applications`: PDF Page 12 form submissions awaiting KYC verification.
10. `stage_configurations`: 42 progression rules (6 tiers × 7 steps) with `is_rule_enabled = False`.
11. `member_stage_progress`: Individual stage completion tracking.
12. `hierarchy_relationships`: 1:2 binary referral hierarchy (`LEFT` and `RIGHT` legs).
13. `land_records`: Plotted inventory with survey numbers, DTCP/RERA approvals, and dimensions.
14. `land_allocations`: 5-stage plot ownership transition (`ENQUIRY` to `REGISTERED_OWNERSHIP`).
15. `soil_types_master`: Geotechnical classifications with allowable bearing pressure.
16. `soil_test_requests`: Engineering site visit and soil test booking logs.
17. `site_visits`: Scheduled customer site tours with transit pickup requests.
18. `document_records`: Verified statutory certificates (TNRERA, DTCP, Village Panchayat NOC, FMB).
19. `payments`: Payment receipts submitted via UPI/IMPS/Cheque with reference IDs.
20. `financial_transactions`: Double-entry passbook ledger (Credits, Debits, Running Balance).
21. `commission_ledger`: Compliance-gated referral accruals.
22. `enquiries`: Public inquiries for plots, construction advice, and partnerships.
23. `notifications`: Real-time user announcements and alerts.
24. `audit_logs`: Regulatory audit trail capturing user IP, action, and JSON state diffs.
25. `employees`: Staff directory with department, designation, and assignment tracking.
26. `system_settings`: Global compliance switches.

