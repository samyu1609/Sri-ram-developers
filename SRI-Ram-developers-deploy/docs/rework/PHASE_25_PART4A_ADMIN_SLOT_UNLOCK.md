# Phase 25 – Part 4A: Admin direct-slot unlock

## Rule
Every Leader has 2 direct (first-level) slots (`LEADER_BASE_DIRECT_SLOTS`). Only an Admin can open more, one grant at a time,
with a reason of at least 10 characters. Total extra slots per Leader are capped by `LEADER_MAX_EXTRA_DIRECT_SLOTS` (default 6 – confirm with business).
Revoking a grant also needs a reason, and is refused while the slots it opened are occupied. Grants are never edited or deleted.

## Behaviour
- Member approval fills first-level slots 1..allowed first; after that the member goes under an existing member (breadth-first, unchanged).
- Members who already spilled under someone before a grant stay where they are. Only members approved AFTER the grant use the new slot.
- The 128-member total per Leader is unchanged.
- Admin: Leaders → open a Leader → tab **Direct slots** (allowed / used / free, open slots, grant history, revoke).
- Leader cannot grant or see the grant API (403). Slots can be opened only for an ACTIVE Leader.
- Audit log: `LEADER_SLOTS_GRANTED`, `LEADER_SLOTS_REVOKED` (entity `leader_slot_grants`, entity id = Leader id). These are shown in the
  grant history, not in the Leader "Audit history" tab (that tab reads `leader_accounts` entries only).

## Backend
- Migration `i5j6k7l8m9n0`: `member_registrations.root_slot_no` (backfilled LEFT=1, RIGHT=2), index `uq_member_tree_root_side` replaced by
  `uq_member_tree_root_slot (leader, root_slot_no)`, new table `leader_slot_grants`. Downgrade refuses if members sit in slot 3+.
- `services/leader_slot_service.py`, endpoints `GET /admin/leaders/{id}/slots`, `POST .../slots/grant`, `POST .../slots/{grant_id}/revoke`.
- `_next_tree_slot` now returns `root_slot_no`; `approve` stores it.
- `tests/test_phase25_leader_slots.py`: 8 tests (default 2 + spillover, grant fills slot 3, validation/cap/404, role closure, DRAFT Leader refused,
  revoke rules, audit rows, Leader team tree shows 3 first-level members).

## Frontend
`LeaderSlotsPanel.tsx`, new tab in `LeaderDetailModal.tsx`, 3 service calls, 19 English/Tamil/Hindi rows in `adminMessages.ts`.

## Audit finding – NOT built, needs decisions
**There is no Leader ₹50,000 fee flow in the code.** No fee amount, payment record or receipt exists for Leaders (`joining_fee` appears only in old
buyer-plan data). Phase 18 only generates the Leader ID. Before building it, decide:
1. Is the fee collected online, by bank transfer/cash recorded by the office, or both?
2. Must the fee be received before the Leader can be activated, or is it recorded afterwards?
3. Refund/void rule, and which receipt number series.
Also get the legal sign-off already pending for Part 5 – a fee tied to recruiting is in the same Banning Act 1978 / BUDS Act 2019 risk area.

## Not done in Part 4A
Meeting reminders, "next stage" rule (rule not defined), Admin Team page switch to the Phase 19 tree.

## Verification
| Check | Result |
|---|---|
| `py_compile` of all changed/new Python files | PASS |
| TypeScript syntax parse of changed/new frontend files | PASS |
| `pytest`, alembic upgrade/downgrade on SQLite and PostgreSQL, `tsc`/`npm run build`, browser | **NOT RUN** (dependencies not installable here) |
Run before deploy:
`alembic upgrade head` on a COPY of the database, then
`pytest backend/tests/test_phase25_leader_slots.py backend/tests/test_phase19_member_onboarding.py backend/tests/test_phase25_leader_team.py`,
`cd frontend && npm ci && npm run build && npm run test:i18n`.
