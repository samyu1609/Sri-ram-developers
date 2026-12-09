# Phase 15 — Isolated QA Data

**Status: PASS for isolated synthetic login dataset.**

- Database: `backend/qa/phase15_isolated_v2.sqlite3` (SQLite, isolated QA path).
- Synthetic counts: 1 Admin, 1 Staff, 32 Leaders, 128 Members; each Leader has four linked QA members.
- QA-only records use generated identities, generated passwords, generated references, and explicit QA markers. Member logins are enabled for login testing while KYC remains pending. Leader RERA/PAN fields are QA placeholders, not real credentials or verified real leaders.
- `backend/scripts/verify_phase15_qa_logins.py` passed 162 account login/profile checks and the listed negative authorization cases against FastAPI `TestClient`.
- The database and credential files are excluded from Git. No production database or records were used.
- The 4,096-member scale scenario, database backup/restore, and broad data-integrity verification were not run as part of this Phase 15 report.
