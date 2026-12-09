# Phase 23 - Part 3 verification attempt (latest, supersedes the "NOT TESTED" notes below only where stated)

Result: **BLOCKED**. No network again: `pip install` -> `ERROR: No matching distribution found for pytest`; `npm ci` unavailable; `frontend/node_modules` in the zip is incomplete. Nothing was executed except `py_compile`/`compileall` (OK) and code reading. The 3 fixes are present in the code (no `yield_per` left in `backend/app`; test dates derived from one `first`) but are **still NOT TESTED**. Full table, bug list (B1-B7, file:line) and compliance flag: `PHASE_23_REQUIREMENT_VERIFICATION.md`.

---
# Phase 23 - Part 2 Status

**Nothing in this document was executed.** The sandbox used for Part 2 had no network: `pip install` and `npm install` both failed (DNS), so `fastapi`, `sqlalchemy`, `pytest` and `node_modules` were not available. Only `python -m py_compile` (syntax) was run on the changed/new Python files.

## Source / test changes made (UNVERIFIED - not executed)
| File | Change | Why |
|---|---|---|
| `backend/app/services/report_service.py` (3 places), `backend/app/services/portfolio_export.py` (1 place) | `.yield_per(500)` -> `.all()` | `LeaderAccount.user` is `lazy="joined"` and `User.roles` is `lazy="joined"` (a collection). SQLAlchemy refuses `yield_per` with joined eager loading of collections -> `InvalidRequestError` -> HTTP DATABASE_ERROR. Confirmed by reading the models; the attendance report is the one that failed. The other three call sites were changed for the same latent risk. Row counts are already capped (`PORTFOLIO_EXPORT_MAX_ROWS`, PDF cap), so memory use is bounded. |
| `backend/tests/test_phase22_meetings_reports.py` (2 tests) | `first_starts_at` and `repeat_until` now derived from ONE `datetime`, `repeat_until = first + N days + 1 h` | The tests computed `repeat_until` BEFORE `first_starts_at` (argument evaluation order), so `repeat_until` was a few microseconds earlier than first+21d / first+14d and the last weekly session was dropped (3 instead of 4, 2 instead of 3). This is a test bug, not an application bug, and depends on clock resolution (Windows' coarse clock can hide it). Application code for meetings was NOT changed. |

Expected effect, still to be CONFIRMED by running `pytest backend/tests/test_phase22_meetings_reports.py`: the 3 failures disappear. If any remains, that is a new finding.

## New scripts (written, NOT RUN)
`backend/scripts/phase23_qa/`: `run_checks.py` (items 1-6, 16), `perf.py` (item 17), `db_checks.py` (item 18, SQLite constraints + online backup/restore on a copy), `chrome_tests.py` (6 widths, screenshots, console/network/overflow), `serve_qa.py` (uvicorn bound to the QA DB only). They reuse the Part 1 isolation guard.

## Item status
| Area | Status |
|---|---|
| Checks 1-6, 16 | NOT TESTED (script written) |
| Checks 7-15 (duplicates, OTP, activation, reset, payments, receipts, notifications, audit, concurrency) | NOT TESTED (no script; needs small-DB copy and per-flow code) |
| Performance (17) | NOT TESTED (script written; payments table empty in seed data) |
| DB constraints, backup/restore (18) | NOT TESTED (script written, SQLite only; PostgreSQL NOT TESTED) |
| Backend tests, incl. the 3 fixes | NOT TESTED after the change |
| `tsc && vite build` | NOT TESTED |
| Chrome UI, 6 widths, screenshots | NOT TESTED (script written) |

## How to run (network required for the first two lines)
```
pip install -r backend/requirements.txt pytest && (cd frontend && npm ci)
pytest backend/tests -q                                   # run in two chunks if it exceeds the tool time limit
python -m backend.scripts.phase23_qa.seed --scenario full  &&  python -m backend.scripts.phase23_qa.seed --scenario small
python -m backend.scripts.phase23_qa.run_checks --scenario full
python -m backend.scripts.phase23_qa.perf --scenario full
python -m backend.scripts.phase23_qa.db_checks --scenario small
(cd frontend && npx tsc && npx vite build && npx vite preview --port 4173) &   # /api must reach serve_qa.py (see vite.config.ts proxy, port 8000)
python -m backend.scripts.phase23_qa.serve_qa --scenario small --port 8000 &
python -m backend.scripts.phase23_qa.chrome_tests --scenario small --base http://localhost:4173
```
Fix any script bug you hit (they were never executed); results land in `backend/qa/phase23/results/*.json`.
