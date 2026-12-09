# Phase 15 — Login QA

**API status: PASS. Browser UI status: BLOCKED.**

| Scenario | Status | Evidence |
|---|---|---|
| Synthetic accounts: Admin, Staff, 32 Leaders, 128 Members | PASS | 162/162 authenticated through the actual FastAPI `/api/v1/auth/login`; each `/api/v1/auth/me` returned 200. |
| Wrong password | PASS | API returned 401. |
| Pending Member | PASS | API returned 401. |
| Inactive account | PASS | API returned 401. |
| Expired access token | PASS | `/auth/me` returned 401. |
| Staff trying Admin role-management API | PASS | API returned 403; Admin returned 200. |
| Visual login, role redirects, password visibility, mobile layout | BLOCKED | Chrome automation could not activate the minimized browser window; these UI behaviors are not marked passed. |

Credentials are stored only in ignored local QA files. They are synthetic and require the isolated QA SQLite database; they are not production accounts.
