# Phase 23 - Final Report (PART 1 + Part 2 attempt + Part 3 attempt)

> **Part 3 (verify-only) attempt: BLOCKED, no network, nothing executed beyond py_compile. Code-read verdicts and bugs B1-B7: `PHASE_23_REQUIREMENT_VERIFICATION.md`. No PASS is claimed.**

> **Update:** see `PHASE_23_PART2_STATUS.md`. Part 2 could NOT be executed (no network, dependencies missing). The 3 failing tests were addressed by code/test changes that are UNVERIFIED until pytest is re-run. Status table below is unchanged except where that file says otherwise.

**Phase 23 was split in two. This archive is PART 1 (QA data harness + real data verification + baseline findings). PART 2 (the 18 behaviour checks, performance, DB constraints/backup-restore, frontend build, Chrome UI at 6 widths, screenshots) has NOT been run. Nothing below marked PASS was assumed.**

## Done in Part 1
- QA harness: `backend/scripts/phase23_qa/{common,seed}.py` with fail-closed isolation guard; `.gitignore` entries for QA DBs, credentials, outbox, backups.
- Seeded and verified two isolated datasets: 4,130 accounts (32 x 128) and 162 accounts (32 x 4) - see QA Data Report.

## Baseline backend test run (real, incomplete, run on the delivered code)
Environment: Python 3.12, fastapi 0.165, SQLAlchemy 2.1, pytest 9.2; SQLite only (no PostgreSQL).
- Run 1 (`pytest backend/tests -x`): 246 passed, then stopped at the first failure. Files before it, including migration-safety and Phase 17/18 migration tests, had no failures.
- Run 2 (meetings/reports, notifications, report render, security rules): 55 passed, 3 failed.
- A single uninterrupted full run was NOT completed, so there is no total pass count.

### FAIL - 3 tests in `backend/tests/test_phase22_meetings_reports.py`
1. `test_weekly_meeting_creates_dated_sessions_and_rejects_bad_schedules`: expected 4 sessions, got 3.
2. `test_cancelled_meeting_and_session`: expected 2 items, got 1.
3. `test_meeting_attendance_report`: HTTP DATABASE_ERROR. Root cause seen in the log: `report_service.py` uses `.yield_per(500)` (lines 83, 109, 137; also `portfolio_export.py` line 42) on queries that carry joinedload on collections; SQLAlchemy raises `InvalidRequestError`. This is a likely real defect in report/export paths (confirmed for the attendance report; not checked for the others).
Causes of 1 and 2 are NOT confirmed. They may depend on the wall-clock time of the run (run at about 10:56-11:00 UTC on 2026-12-06). Nothing in the source was modified.

## Status of the 18 requested checks
All NOT TESTED except the data-level facts in the QA Data Report and the hand-run smoke observations in the Role Access Report.

| Area | Status |
|---|---|
| QA data generation and verification | PASS |
| 18 behaviour checks | NOT TESTED (smoke only for 1-4) |
| Backend tests | FAIL (3 failures, run incomplete) |
| Migration tests | PASS for existing SQLite-based migration tests seen in run 1; PostgreSQL migration path NOT TESTED; backup/restore NOT TESTED |
| Frontend build (`tsc && vite build`) | NOT TESTED |
| Chrome UI tests, screenshots | NOT TESTED |
| Payment sandbox, OTP real delivery | NOT TESTED / BLOCKED (no provider configured; local_dev outbox only) |

## Part 2 plan
1. Run checks 1-6 and 16 on the full DB; sweep every parameterless GET route per role.
2. Checks 7-15 on a mutable copy of the small DB (every Leader in the full DB is at the 128 cap, so onboarding cannot start there; capacity refusal itself should be tested on full).
3. Performance on full; constraints and backup/restore on a copy.
4. npm install, `tsc && vite build`, full pytest in two chunks.
5. Playwright Chromium at the 6 widths with screenshots, console and network capture.
6. Decide with the owner whether to fix or only report the 3 failures.
