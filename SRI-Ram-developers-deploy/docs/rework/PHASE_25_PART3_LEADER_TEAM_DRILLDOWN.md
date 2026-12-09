# Phase 25 – Part 3: Leader team drill-down

## What the Leader gets (new page: `/leader/team`, menu "Network")
| Need | Where |
|---|---|
| Full binary tree of the Leader's APPROVED members (levels 1-7, LEFT leg first) | Tab "Tree" – collapsible, search highlights a member, Open all / Close all |
| Click a member → details | Drawer: masked mobile/e-mail, city, status, KYC, onboarding %, last login, **upline chain**, direct children, number of people below, click any name to jump to it |
| Per-member payment position | Drawer: paid-of-agreed ring, per-booking progress bars, payment schedule (milestones, overdue highlighted), payments list with **receipt numbers** (verified payments only) |
| "Are they paying correctly?" | Tab "Member payments": one row per member, health badge, agreed / paid / balance / overdue amount, last payment, next due date; filter by health, search, paging; worst first |
| What the people below are doing | Tab "Downline activity": active in last 30 days / inactive / never logged in, bookings, site visits, payments awaiting verification |
| Overview | KPI cards (members, collected, still to be paid, overdue members, waiting for approval) + payment-status bars. The "Overdue members" card jumps to the filtered table |

The Leader dashboard keeps its analytics and now links to this page instead of showing the old buyer/partner tree.

## The unification problem from the audit – resolved for the Leader side
The Leader used to see `/referrals/tree` (buyer / RERA-partner model). Part 3 reads ONLY the Phase 19 tree
(`member_registrations`, `parent_registration_id`, `placement_side`, `tree_level`). `/leader/network` now redirects to `/leader/team`.
**Not changed:** the Admin "Team" page still uses the old `/referrals/admin/tree`; Admin already has the Phase 19 tree at
`/admin/member-registrations/tree`. Switching the Admin page over is listed under Part 4.

## Payment-health rule (single place: `leader_team_service.classify_health`)
- `NO_BOOKING` – no live (non-cancelled) booking, or no login yet
- `OVERDUE` – a milestone `due_date` is before today (IST) and its pending amount > 0 and it is not PAID/COMPLETED
- `COMPLETED` – live bookings and total balance = 0
- `ON_TRACK` – otherwise

"Correct payment" is judged from the booking schedule (`booking_milestones.due_date`). If a booking has no milestone rows or no due dates,
it can never become OVERDUE – the office must create the schedule for that to work.

## Backend
- `backend/app/services/leader_team_service.py` – `team_tree`, `member_detail`, `payment_table`, `downline_activity`, `member_money` (3 grouped queries for the whole team, not one per member).
- `backend/app/api/v1/endpoints/leader_team.py` + router in `api.py`:
  `GET /api/v1/leader/team/tree | /members/{id} | /payments?health=&q=&page=&page_size= | /activity`.
  LEADER role + `portfolio:read_own`. Scope is the caller's own Leader account from the token; no Leader id is accepted.
  Another Leader's member id answers **404, byte-identical to an unknown id**.
- `backend/app/core/config.py`: `LEADER_CAN_SEE_MEMBER_PAYMENTS` (default `true`). Set `false` and the API stops sending every amount and receipt number
  (health labels stay). The UI shows an explanation instead.
- `backend/tests/test_phase25_leader_team.py` – 11 tests: role closure (401/403), health rule, tree + summary numbers, no cross-Leader leakage,
  applicants counted but not placed, detail (upline/children/bookings/milestones/receipts, pending payment has no receipt, KYC file path never leaks),
  404 equivalence, applicant without account, table order/filter/search/paging/validation, COMPLETED, money-hidden flag, activity.

## Frontend
- `frontend/src/services/leaderTeamService.ts`, `components/leader/TeamParts.tsx`, `pages/leader/LeaderTeamPage.tsx`; route in `router.tsx`; nav in `config/modules.ts`;
  74 new English/Tamil/Hindi rows (`portal.team.*`, `portal.dash.ldr2.team.*`).

## Privacy decisions to confirm with the business
1. A Leader now sees payment **amounts and receipt numbers** of their own members. This follows your requirement, and Part 1 already showed totals.
   Phase 20 had hidden booking amounts from Leaders; the config flag above lets you switch it back without a deploy of code.
2. Contact data stays masked. Aadhaar / PAN / bank / password / tokens / KYC file paths are never read by this code.
3. There is no Leader-side receipt PDF download (a receipt number is shown). Say if you want the PDF too.

## Verification actually performed
| Check | Result |
|---|---|
| `py_compile` of the new service, endpoint, router, config and test file | PASS |
| TypeScript syntax parse of all changed/new frontend files | PASS |
| `npm run test:i18n` | PASS – 764 keys |
| `pytest backend/tests/test_phase25_leader_team.py` | **NOT RUN** – FastAPI / SQLAlchemy are not installable in this environment |
| `tsc` / `npm run build` | **NOT RUN** – React / project dependencies not installable here |
| Browser check (tree, drawer, tablet/phone widths) | **NOT RUN** |

Run before deploying:
```
pytest backend/tests/test_phase25_leader_team.py backend/tests/test_phase22_dashboards.py
cd frontend && npm ci && npm run build && npm run test:i18n
```
The tests were written without being executed; expect to fix small fixture details (for example a milestone/payment constraint) on the first run.
