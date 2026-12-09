# Master Spec vs Repository — Evidence-Based Status Matrix

Date: 2026-12-09. Source: `samyu1609/Sri-ram-developers@1b46695` (folder `SRI-Ram-developers-deploy/`).
Method: static source inspection + executed baseline. No source code was modified.

## Baseline evidence (executed on Linux, Python 3.10, Node 20)

| Check | Result |
|---|---|
| `pytest backend/tests` (SQLite) | **380 passed, 10 failed** (267 s) |
| `tsc` / `npm run build` | **FAILS** — `src/pages/auth/LeaderActivationPage.tsx:241` passes `string \| null` to `<input value>` |
| Real-time transport (SSE/WebSocket) | None in backend or frontend; header bell polls every 15 s |
| Repo hygiene | `SRI-Ram-developers-deploy.zip` (47 MB, includes `frontend/node_modules`) committed at repo root |

Failing tests:
- 6× `test_phase27_leader_team_directory.py` — 500 from `leader_team_service.directory()` (line ~393): string IDs passed to `LandRecord.id.in_()` on a UUID column → `'str' object has no attribute 'hex'`. Real code bug.
- 3× `test_phase27_rule_audit.py` — `send-activation` returns non-200 in `phase18_support.make_active` (test/code drift with `LEADER_FEE_REQUIRED=True`).
- 1× `test_phase27_member_downline.py` — member-ID e-mail body contains the words "OTP"/"token"; test forbids them.

## Requirement matrix

Legend: W = already working (code + passing tests), P = partially working, M = missing, B = broken.

| # | Requirement | Status | Source files | Test evidence | Required action |
|---|---|---|---|---|---|
| 1 | Opening animation | P | `components/3d/PlanetIntro.tsx`, `pages/public/HomePage.tsx` | none (no browser run) | Verify in browser; reduced-motion/skip; fix build first |
| 2 | Original branding | P | `index.css`, `config/theme.ts` | none | Reconcile with company PDF (PDF absent from repo; only `docs/pdf_extracted_text.txt`) |
| 3 | Professional homepage | P | `pages/public/*`, `components/home/*` | none | Gallery (M), Future Plans (M), FAQ/legal pages (M), site-visit booking UI check |
| 4 | Emerald theme | W | `index.css` brand tokens, `tailwind.config.js` | static only | Keep |
| 5 | Responsive design | P | Tailwind responsive classes | none | Browser test at 4 breakpoints |
| 6 | Four login portals | P | `router.tsx` `/admin` `/leader` `/member` `/staff`, `pages/auth/LoginPage.tsx` | `test_phase17_portals.py` pass | Browser verify; build currently broken |
| 7 | Seven roles | P | `backend/app/core/roles.py` (SUPER_ADMIN…MEMBER + legacy SALES_EXEC/RERA_AGENT/CUSTOMER) | `test_phase17_*`, `test_security_rules.py` pass | **Director not read-only**: has `enquiries:manage`, `visits:manage` |
| 8 | Admin management | P | `pages/admin/*`, `pages/dashboard/DashboardPage.tsx` | phase18/22 tests pass | `AdminCms.tsx` exists but is **not routed**; CMS has no backend |
| 9 | Leader management | P | `admin_leaders.py`, `leader_*_service.py`, `pages/admin/leaders/` | phase18/25 pass; phase27 directory **B** | Fix directory bug |
| 10 | Member management | P | `member_onboarding.py`, `MemberRegistrationsPage.tsx` | phase19 pass | Browser verify |
| 11 | Staff management | P | `employees.py`, `EmployeeManagement.tsx`, `pages/staff/*` | none specific | Verify CRUD + staff dashboard data |
| 12 | Director analytics | P | `pages/director/DirectorDashboardPage.tsx`, `dashboard_service.py` | `test_phase22_dashboards.py` pass | Enforce read-only |
| 13 | Accounts / finance verification | W/P | `pages/accounts/*`, `financial.py`, `bank_statement_service.py`, `refund_service.py` | phase21 tests pass | Browser verify |
| 14 | Existing binary tree | P | `referrals_tree.py`, `member_downline_service.py`, `components/tree/*` | rule-audit tree tests **B** | Fix tests; preserve structure |
| 15–17 | 32 Leaders / 128 per Leader / 4,096 | P | `MEMBER_MAX_PER_LEADER=128`, `scripts/phase23_qa/seed.py` (full = 32×128) | seed not run here | **Decision needed**: 128 cap vs 254-slot 7-level tree; 32-Leader cap not enforced |
| 18 | Realistic fictional names | P | `phase23_qa/seed.py` | not run | Spec usernames (`leader001`, `member0001`, `SriRamDemo@123`) differ from current random-password CSV |
| 19 | Easy demo credentials | P | `seed.py` writes `QA_CREDENTIALS_<scenario>.csv` | not run | Add env-configured shared dev password + production refusal check |
| 20 | Role dashboards | P | `pages/*/Dashboard*.tsx`, `dashboard.py` | phase22 pass | Remove remaining static values; verify |
| 21 | Charts / interactive trees | P | `components/charts/*`, `BinaryTeamTree.tsx` | none | Browser verify |
| 22 | Property / land / plot | P | `land.py`, `land_allocation.py`, `booking_service.py` | `test_security_rules.py` booking lock pass | E2E verify concurrent booking |
| 23 | Bank / payment workflow | W | `payment_evidence.py`, `company_bank_accounts.py`, Razorpay evidence-only | phase21 pass | Keep |
| 24 | Verification & receipts | W | `receipt_service.py`, `receipt_pdf.py` | `test_phase21_receipts.py` pass | Keep |
| 25 | Meetings & training | P | backend `meetings.py`, `meeting_service.py`; `meetingsApi` in `services/api.ts` | phase22 meetings pass | **No page uses `meetingsApi`** — UI missing; training M |
| 26 | Real-time notifications | P | `notifications.py` (list/unread/read), header polling 15 s | phase22 notifications pass | **SSE + reconnect + missed-event recovery missing** |
| 27 | Announcements | P | `announcement_service.py`, `leader_insights.py`; shown on Leader/Member dashboards | phase26 pass | Admin compose/schedule UI check |
| 28 | Documents & membership applications | P | `documents.py`, `MemberRegistrationPage.tsx` | phase19 pass | Align application fields with spec §15 |
| 29 | CRM & enquiries | W/P | `enquiries.py`, `LeadsSiteVisitsCrmPage.tsx` | none specific | Verify |
| 30 | Site visits | W/P | `site_visits.py`, `siteVisitsApi` used by public + CRM pages | none specific | Verify |
| 31 | Construction | P | `construction.py`, `ConstructionHandoverPage.tsx` | `test_construction_workflow.py` pass | Verify 11-step flow in UI |
| 32 | Company Future Plans | M | — | — | Build section + CMS-backed content |
| 33 | Reports & exports | P | `reports.py`, `report_render.py`, `pages/reports/ReportsPage.tsx` | phase22 report tests pass | Verify UI→export wiring |
| 34 | Full FE/BE/DB connectivity | P | — | — | Build broken; unrouted pages; meetings UI missing |
| 35 | Every authorized action works | B | — | 10 failing tests | Fix failures first |
| 36 | Module-wise testing | P | 28 test files | 380/390 | Add tests for new batches |
| 37 | E2E workflow testing | M | `phase23_qa/chrome_tests.py` exists | not run | Run 20 workflows from spec §34 |
| 38 | Security / perf / deploy readiness | P | `config.py` safe-default validators, `backup_db.ps1` | `test_security_rules.py` pass | No Dockerfile/deploy config; no restore drill; 2 MB main bundle |
| — | Support tickets (spec §24) | M | — | — | Model + API + UI |
| — | Global search | P | `GlobalSearchModal.tsx` | none | Verify scope is role-authorized |
| — | First-login password change | P | frontend only references; no backend flag | none | Add for seeded/temporary credentials |

## Financial-safety findings (spec §4) — **conflict with current code**

| Rule in spec | Current code | Status |
|---|---|---|
| Commission engine and payouts disabled | `COMMISSION_ENGINE_ENABLED: bool = True` (config.py:81); runs once a SUPER_ADMIN records a legal sign-off | **Violates** default-off requirement |
| Attendance must not affect commissions/payouts | `leader_commission_service._hold()` blocks approve/pay after an ABSENT meeting mark | **Violates** |
| No recruitment-based progression | `leader_stage_service`: stage n+1 needs tree level n 100 % filled **and** 100 % attendance | **Violates** (recruitment + attendance gated) |
| No recruitment-linked land credit | `leader_ops` land holdings per Leader/Member (`/leader/ops/land`, `/member/land`) | Needs review — confirm it is record-only |
| Leader ₹50,000 joining fee | `LEADER_JOINING_FEE=50000`, `LEADER_FEE_REQUIRED=True` | Existing workflow; spec silent — needs owner/legal confirmation |

## Batch status

| Batch | Status |
|---|---|
| 0 — Baseline & reconciliation | **Done by this report** (pending owner answers below) |
| 1 — Critical safety & architecture | **Not done** — first unfinished batch |
| 2–12 | Partial work exists from phases 15–28; none meet the spec's acceptance criteria end-to-end |

## Decisions needed from the owner (spec §37 — must not be resolved silently)

1. Capacity: 128 members per Leader (current cap) or full 7-level binary tree (254)?
2. Should the 32-Leader limit be a hard cap?
3. Commission engine: set default off and remove attendance hold + attendance/tree-fill stage gating (as spec §4.2/4.3 requires)?
4. Leader ₹50,000 joining fee: keep as-is?
5. Brochure "Associate Director" vs app "Leader": same role or different?
6. Original company PDF: please add to the repo (only extracted text is present).
