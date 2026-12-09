# Phase 23 - Role Access Report (PART 1)

**Phase 23 was split in two. This archive is PART 1 (QA data harness + real data verification + baseline findings). PART 2 (the 18 behaviour checks, performance, DB constraints/backup-restore, frontend build, Chrome UI at 6 widths, screenshots) has NOT been run. Nothing below marked PASS was assumed.**

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Admin login and all authorized Admin routes | PARTIAL - smoke only; full test NOT TESTED | Single-account smoke only on small DB (login HTTP 200). Full route sweep not run. |
| 2 | Staff login and restricted permissions | PARTIAL - smoke only; full test NOT TESTED | Staff login HTTP 200 (small DB, smoke). Restriction matrix not run. |
| 3 | All 32 Leader logins + own 128-record portfolios | PARTIAL - smoke only; full test NOT TESTED | Leader 001 only (small DB): login 200, /leader/portfolio/me returned own profile. 32-leader run not done. |
| 4 | Member login + own-record-only access | PARTIAL - smoke only; full test NOT TESTED | Member 001 only (small DB): login 200, /member/portfolio/profile returned own ID. 4,096 logins not done. |
| 5 | Cross-Leader access denial | NOT TESTED | Not run in Part 1. |
| 6 | Member-to-member denial | NOT TESTED | Not run in Part 1. |
| 7 | Duplicate email/mobile prevention | NOT TESTED | Not run in Part 1. |
| 8 | OTP expiry, resend limits, invalid OTP | NOT TESTED | Not run in Part 1. |
| 9 | Activation token expiry and reuse | NOT TESTED | Not run in Part 1. |
| 10 | Password reset and session expiry | NOT TESTED | Not run in Part 1. |
| 11 | Payment pending/verified/rejected/refund lifecycle | NOT TESTED | Not run in Part 1. |
| 12 | Receipt only after verified payment | PARTIAL - smoke only; full test NOT TESTED | Not run in Part 1. |
| 13 | Notifications and duplicate-delivery protection | NOT TESTED | Not run in Part 1. |
| 14 | Audit history for sensitive actions | NOT TESTED | Not run in Part 1. |
| 15 | Concurrent ID generation / duplicate prevention | NOT TESTED | Not run in Part 1. |
| 16 | CSV/Excel/PDF export permissions | NOT TESTED | Not run in Part 1. |
| 17 | API performance with 4,096 Members | NOT TESTED | Not run in Part 1. |
| 18 | DB constraints and backup/restore | NOT TESTED | Only SQLite integrity_check=ok and foreign_key_check=0 rows on the seeded DBs (see data report). |

Smoke observations were made by hand-run requests against the SMALL QA database through FastAPI TestClient. They are not a pass for the item.
