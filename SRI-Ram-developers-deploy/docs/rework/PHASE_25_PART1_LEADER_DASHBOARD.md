# Phase 25 – Part 1: Leader analytics dashboard

## Why this part first
The backend already had real, role-scoped dashboard aggregates (`GET /api/v1/dashboard/leader`, Phase 22), but the
Leader portal page still rendered the older RERA-partner view and never called it. Part 1 connects the two and adds the
analytics a Leader needs. Nothing here uses mock numbers: every figure is a SQL aggregate scoped from the login token.

## Split plan
| Part | Scope | Status |
|---|---|---|
| 1 | Leader dashboard: identity band, reference ID copy, KPI cards, charts, tree-level fill, collections, meetings | **Done in this zip** |
| 2 | Member dashboard (same visual kit): own profile, my Leader, upline-only tree, payments + receipts, bookings | **Done in this zip (see Part 2 section)** |
| 3 | Leader drill-down: tree node click → member details, per-member payment/receipt table, overdue, downline activity (see `PHASE_25_PART3_LEADER_TEAM_DRILLDOWN.md`) | **Done in the Part 1-3 zip** |
| 4 | Admin extra direct-slot unlock, 32 Leaders x Rs 50,000 flow, weekly-meeting reminders, next-stage rule | Next |

## Changes
Backend
- `backend/app/services/dashboard_service.py`: new `_leader_network()` (members per tree level 1-7 with slot counts, left/right
  first-level slots) and `_leader_collections()` (verified payments of the Leader's OWN members, by status, total, paying
  members, daily series). `leader_dashboard()` now also returns `network`, `collections`, and
  `charts.registrations_by_day` / `charts.collections_by_day`. Scope comes only from the authenticated Leader account.
- `backend/tests/test_phase22_dashboards.py`: new test `test_leader_dashboard_network_levels_and_member_collections_are_own_data_only`
  (two Leaders, levels, direct slots, collections, no cross-Leader leakage, no sensitive keys).

Frontend
- `frontend/src/components/dashboard/DashKit.tsx`: dependency-free SVG kit – `Panel`, `Ring`, `LevelStack`, `StatusBars`,
  `TrendChart`, `RangeTabs`. Reused by the Member dashboard in Part 2.
- `frontend/src/pages/leader/LeaderDashboardPage.tsx`: rebuilt. Existing member-review queue, network tree and
  direct-booking table are kept. New: identity band with copyable Reference ID and tree-capacity ring, 6 KPI cards,
  7/30/90-day selector, payments trend, binary-tree fill by level, registrations trend and status, payment status,
  weekly meetings with attendance counts, customer-interest bars.
- `frontend/src/i18n/portalMessages.ts`: 68 English/Tamil/Hindi rows (`portal.dash.ldr2.*`).

## Business rules reflected (and where they are enforced)
- 128-member cap per Leader and the binary 1:2 placement (LEFT/RIGHT, levels 1-7) already exist in Phase 19; the dashboard only displays them.
- The first level has exactly two slots by design (`uq_member_tree_root_side`), so "2 direct members" is structural today.
  Admin ability to open extra direct slots is NOT built yet (Part 3).
- Meeting attendance is marked by Admin (Phase 22). Linking attendance to commission is NOT built (see below).

## Verification actually performed
| Check | Result |
|---|---|
| `python -m py_compile backend/app/services/dashboard_service.py` and the test file | PASS |
| esbuild TSX/TS syntax parse of the 3 changed frontend files | PASS |
| `npm run test:i18n` (parity script, run with a temporary typescript symlink) | PASS – 652 keys |
| `pytest` (backend) | NOT RUN – FastAPI/SQLAlchemy not installable in this environment (no network) |
| `tsc` / `npm run build` | NOT RUN – project dependencies not installed here |
| Browser rendering / responsive widths | NOT RUN |

Run before deploying: `pytest backend/tests/test_phase22_dashboards.py`, then `cd frontend && npm ci && npm run build && npm run test:i18n`.

## Commission and land investment – open item
The repository's own `docs/LEGAL_AND_BUSINESS_CLARIFICATIONS.md` says multi-level/binary commissions and joining-fee wallets
were removed for legal exposure, and Phase 24 lists commission/land-investment approval as missing. The dashboard therefore
shows only data that really exists (RERA brokerage ledger and direct bookings) and a clear note for team commission and land
investment. Do not turn on recruitment-linked or attendance-linked commission before written legal sign-off
(e.g. under the Prize Chits and Money Circulation Schemes (Banning) Act, 1978 and BUDS Act, 2019).

## Extra module ideas for Parts 2-3 (not built yet)
Payment-due and overdue tracker with reminders; member health score (paying on time vs late); share-my-reference-ID QR/WhatsApp
card (QrCode component already exists); announcements from the office; site-visit scheduling by Leader; statement PDF export;
support tickets; document-expiry reminders; stage/milestone tracker for Leaders.

---

# Part 2: Member dashboard

## Changes
- `frontend/src/pages/member/MemberDashboard.tsx`: rebuilt on `GET /dashboard/member` (was four separate list calls).
  Identity band (name, Member ID, my Leader + reference ID, registration/KYC status, unread notifications) with a
  paid-of-agreed ring; 6 KPI cards (paid, balance, active bookings, receipts, awaiting verification, documents pending);
  7/30/90-day selector; payments-over-time chart; payment-status bars; per-booking payment progress bars with balance;
  documents and service-request status; receipts/payment history table (receipt number only for verified payments);
  upcoming site visits; existing upline-only tree card (`MemberTreeSummaryCard`) kept; quick links.
- `backend/app/services/dashboard_service.py`: `member_dashboard()` now returns `charts.payments_by_day` (the member's OWN verified payments).
- `backend/tests/test_phase22_dashboards.py`: member test extended (series holds only own verified payment, 1 row, 25000).
- `frontend/src/i18n/portalMessages.ts`: 50 more English/Tamil/Hindi rows (`portal.dash.mem2.*`).

## Member join flow – code review result (not browser-tested)
Read from `member_onboarding_service.py`: Leader reference ID lookup -> `start_registration` -> mobile OTP and e-mail verification ->
`set_password` (strength rules, forbids name/mobile parts) -> consent + `submit` (blocked until mobile, e-mail and password are done) ->
Leader/Admin approval -> `member_login_id` generated -> later login with Member ID + password. This matches the requested flow.
Still unverified: real SMS/e-mail delivery (no provider configured) and a live browser walk-through.

## Part 2 verification
| Check | Result |
|---|---|
| `py_compile` (service + test) | PASS |
| esbuild syntax parse of MemberDashboard.tsx and portalMessages.ts | PASS |
| `npm run test:i18n` | PASS – 692 keys |
| backend `pytest`, `tsc`/`npm run build`, browser/responsive check | NOT RUN (dependencies unavailable here) |
