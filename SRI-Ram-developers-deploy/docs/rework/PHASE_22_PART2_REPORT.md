# Phase 22 part 2 - status report (honest)

## Verification level
| Piece | Verified how |
|---|---|
| `report_render.py` (masking, formula safety, Indian money, IST, filenames, CSV/Excel/PDF/print) | **Run: 9 tests passed** (`test_phase22_report_render.py`, includes the pure meeting-schedule rules) |
| Everything else (models, migration, services, endpoints, permissions, tests) | **Only `py_compile`.** The sandbox had no fastapi / sqlalchemy / pytest and no network, so no backend test was run |
| Frontend `meetingsApi` / `reportsApi` | **Not compiled** (no node_modules) |

Expect small fixture fixes when you first run `pytest backend/tests`. The full suite must be re-run: Part 1's 277 passing tests are
no longer a guarantee because role permissions, the Alembic head and one dashboard assertion changed.

## Built
* Tables `meetings`, `meeting_invitees`, `meeting_sessions`, `meeting_attendance` - migration `c4d5e6f7a8b9` (head). The two tests that hard-code the head were updated.
* `/admin/meetings` (create one-off / weekly, list, get, cancel meeting / session, mark attendance, follow-up queue + update), `/leader/meetings` (own only).
* `/reports`, `/reports/{name}/export?format=csv|xlsx|pdf|html` for `collections`, `member-ledger`, `meeting-attendance`.
* Permissions added: `meetings:manage`, `meetings:read_own`, `reports:export_collections`, `reports:export_member_ledger`, `reports:export_meetings`.
* Leader dashboard: `meetings` and `reports` are now real (Part 1 test assertion updated).
* Notifications with dedupe keys: meeting invited / cancelled / session cancelled / absent.
* Decisions for the two open questions: `PHASE_22_PART2_DECISIONS.md`.

## Not built (still open)
* Dashboard screens (KPI cards, charts, date filters), moving the header bell to `notificationsApi`, meeting and report UI pages, export buttons.
* E-mail / SMS / push (no provider configured).
* Leader own-attendance export, DIRECTOR summaries export, unmasked export (deliberately none).
* `/notifications` `date_to` still uses UTC days (dashboards use IST).

## Known limits
* Aligned to the model as read, but PostgreSQL migration path is not executed, like earlier phases.
* ALL_ACTIVE audience is evaluated when attendance is marked, so a Leader activated after the meeting was created is expected too.
