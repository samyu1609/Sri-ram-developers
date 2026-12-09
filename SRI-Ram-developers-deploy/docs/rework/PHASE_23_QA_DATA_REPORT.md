# Phase 23 - QA Data Report (PART 1)

**Phase 23 was split in two. This archive is PART 1 (QA data harness + real data verification + baseline findings). PART 2 (the 18 behaviour checks, performance, DB constraints/backup-restore, frontend build, Chrome UI at 6 widths, screenshots) has NOT been run. Nothing below marked PASS was assumed.**

## Safety
- Database: local SQLite files under `backend/qa/phase23/` only. The harness (`backend/scripts/phase23_qa/common.py`) refuses any other path, refuses to overwrite an existing DB, ignores `DATABASE_URL`, and requires a `QA_ONLY` marker table for reuse. No production or staging DB was touched.
- Seeding used the application's own Leader/Member ID allocators and password hasher, written directly through the ORM (not through the public onboarding API).
- Every record is marked `QA_ONLY`: full name prefix `QA_ONLY`, e-mail domain `qa-only.example.com`, `leader_accounts.is_synthetic=1`, and a `qa_only_manifest` table row per user/Leader/invitation/registration. Mobiles use +9198/+9199/+9197 ranges. No SMS/e-mail was ever sent.

## Results (verified by direct SQL on the seeded DBs)
| Check | Full (4,130) | Small (162) | Status |
|---|---|---|---|
| Admin / Staff / Leaders / Members | 1 / 1 / 32 / 4,096 | 1 / 1 / 32 / 128 | PASS |
| Total accounts | 4,130 | 162 | PASS |
| Members per Leader (min/max over 32) | 128 / 128 | 4 / 4 | PASS |
| Unique login IDs / e-mails / mobiles | 4,130 / 4,130 / 4,130 | 162 each | PASS |
| QA_ONLY marker coverage (name, e-mail domain, manifest) | 4,130 of 4,130 | 162 of 162 | PASS |
| Leader IDs SL-YYYYMM-NNN and Member IDs MB-YYYYMM-NNNN contiguous | yes | yes | PASS |
| SQLite integrity_check / foreign_key_check | ok / 0 | ok / 0 | PASS |
| Credentials file rows / unique passwords | 4,130 / 4,130 | 162 / 162 | PASS |
| Credentials file mode | 0600 | 0600 | PASS |
| Credentials file Git-ignored (pattern added to `.gitignore`) | - | - | PASS for pattern; `git check-ignore` NOT TESTED (sandbox is not a git repo) |
| Seeded via public onboarding API | no | no | NOT TESTED |

Small scenario = the Phase 15 shape (1 Admin, 1 Staff, 32 Leaders, 128 Members total, 4 per Leader) rebuilt on the Phase 17-22 model. The legacy Phase 15 scripts (`create_phase15_qa_accounts.py`, `verify_phase15_qa_logins.py`) were NOT run; the verifier posts the pre-Phase 17 login payload, so it is likely stale (unconfirmed).

## Credentials (no passwords appear in any report)
Temporary passwords exist only in `backend/qa/phase23/QA_CREDENTIALS_full.csv` and `..._small.csv` (Git-ignored, mode 0600; columns role, login_id, email, mobile, password, portal). An authorized developer regenerates them locally: `python -m backend.scripts.phase23_qa.seed --scenario full` (and `small`) on a checkout with no existing `backend/qa/phase23/phase23_<scenario>.sqlite3`. Passwords are random per run; the CSV is the only place they are stored. The databases and CSVs are NOT included in the delivered zip.

Seeding time: full 94 s, small 5 s.
