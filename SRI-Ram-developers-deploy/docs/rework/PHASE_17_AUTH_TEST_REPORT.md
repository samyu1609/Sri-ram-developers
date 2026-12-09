# PHASE 17 — Four-Portal Authentication: Test Report

| | |
|---|---|
| Date | 2026-12-06 |
| Scope of this report | **Part 1 (backend).** Part 2 (frontend) not started, so no frontend or browser results exist. |
| **Browser / visual testing** | **NOT PERFORMED.** No browser was run and no screenshot was taken. Nothing here claims visual verification. |

## 1. Environment limits (read first)

The sandbox used for this work has Python 3.12 and PyJWT only. **FastAPI, SQLAlchemy, Pydantic, Alembic, pytest, argon2 and httpx are not installed and the sandbox has no network**, so they could not be installed. Consequently:

* The backend **was never started** and no HTTP request was sent to it.
* The API and migration test files below were **written but not executed**.
* The existing suite (`test_security_rules.py` etc.) was **not re-run** after my changes.

So the request "test all four roles through actual backend authentication APIs" is **not yet satisfied**. The tests exist and are ready; they must be run in your environment:

```
pip install -r backend/requirements.txt pytest
python -m pytest backend/tests/test_phase17_portals.py backend/tests/test_phase17_auth_api.py backend/tests/test_phase17_migration.py -v
python -m pytest backend/tests -v          # confirm the existing suite still passes
```

## 2. What was actually executed

| Check | Method | Result |
|---|---|---|
| Portal resolver — 25 cases (every role → one of four portals; unknown/empty roles denied; admin-family confined to ADMIN; each portal rejects the others; multi-role; invalid portal value; DIRECTOR viewer profile; admin authority stripped on non-admin session) | `backend/tests/test_phase17_portals.py` run with a minimal stand-in for `pytest.mark.parametrize` (pytest itself not installed) | **25 / 25 passed** |
| Syntax of every new/changed Python file (incl. migration and all test files) | `python -m py_compile` | **OK** |

That is the full extent of executed verification. The resolver is pure logic and does not exercise HTTP, the database, hashing or JWT.

## 3. Tests written, NOT executed

`test_phase17_auth_api.py` (33 test functions, ~70 parametrized cases through `TestClient` + isolated SQLite) and `test_phase17_migration.py` (2 tests).

| Requested scenario | Test(s) | Status |
|---|---|---|
| Four roles log in through the real API; correct dashboard | `test_each_portal_login_by_email_…` (×4), `test_login_with_assigned_login_id_…` (×4) | not run |
| Login ID (incl. case-insensitive) and legacy business-code fallback | same + `test_login_id_falls_back_…` (self-skips if `ChannelPartner` required columns differ) | not run |
| Legacy `{email,password}` callers still work | `test_legacy_email_field_and_missing_portal_…` | not run |
| Wrong password; unknown user gives identical message | `test_wrong_password_and_unknown_user_…` | not run |
| Inactive user | `test_inactive_user_is_rejected_…` | not run |
| Pending member | `test_pending_member_cannot_sign_in` | not run |
| **Role mismatch**, all 16 own×target combos, no token issued | `test_role_mismatch_matrix_issues_no_token` | not run |
| Admin with extra roles cannot enter other portals | `test_admin_with_extra_roles_…` | not run |
| No portal role / invalid portal | `test_account_without_portal_role_…`, `test_invalid_portal_value_…` | not run |
| Lockout and non-enumeration; wrong-portal attempts don't lock out | `test_lockout_…`, `test_wrong_portal_attempts_…` | not run |
| **Unauthorized API access**: Leader/Member/Staff → 4 admin endpoints (12 cases); role/verification changes; no/garbage token | `test_non_admin_tokens_…`, `test_non_admin_cannot_change_roles_…`, `test_no_token_or_garbage_token_…` | not run |
| Forged / claim-edited tokens; role change or deactivation after login | `test_token_cannot_be_upgraded_…`, `test_validly_signed_token_…`, `test_role_change_after_login_…`, `test_deactivated_user_…` | not run |
| **Expired session** (access and refresh) | `test_expired_access_token_…`, `test_expired_refresh_token_…` | not run |
| Refresh rotation, replay ⇒ family revoked, audit | `test_refresh_rotates_and_replay_…` | not run |
| Logout revokes access + refresh; idempotent | `test_logout_revokes_…` | not run |
| Forgot/reset: same response for unknown; single use; expiry; weak password; old sessions die; reset token unusable as activation token | `test_forgot_password_…`, `test_reset_flow_…`, `test_reset_token_is_single_use_…`, `test_reset_token_is_not_usable_…` | not run |
| Passwords stored only hashed; tokens only as digests; no secrets in audit | `test_passwords_are_stored_only_as_hashes_…` | not run |
| Password never in logs / error body | `test_failed_logins_and_validation_errors_…` | not run |
| Migration: preserves users & hashes, backfills `login_id`, skips collisions, repeatable, reversible | `test_upgrade_preserves_…`, `test_downgrade_removes_…` | not run |

## 4. Static findings (reading code, no execution)

| # | Finding | Evidence |
|---|---|---|
| 1 | The old validation-error handler logged **and returned** Pydantic's `input`, which includes the submitted password when a login body fails validation. Fixed. | `core/exceptions.py` (before/after) |
| 2 | Before this phase the portal check happened only in the browser after a token had already been issued. Now enforced server-side before issuance. | Phase 16 audit; `portal_login` |
| 3 | Default access-token lifetime was 24 h in `config.py` (the `.env.example` said 30 min). Default is now 30 min — **the current frontend has no refresh logic, so until Part 2 ships, sessions end after 30 minutes.** | `core/config.py` |
| 4 | Risk of regressions in the existing suite: tests that log in users with **no portal role** would now get `403 NO_PORTAL_ROLE`; tests relying on a 24 h token lifetime are unaffected. Not verified. | — |

## 4b. Part 2 additions

* **Written, NOT executed:** 5 more API tests in `test_phase17_auth_api.py` (`test_cookie_*`) for the HttpOnly cookie transport.
* **Executed:** `python -m compileall` over backend (passes); a TypeScript *syntax-only* diagnostic over the new/changed auth files (no TS1xxx errors); a grep scan showing no `localStorage`/`sessionStorage` write of password, token or refresh token, and no remaining `sriram_token` reads.
* **NOT executed:** `tsc` type-check and `npm run build` (no `node_modules`, no network, so React/axios types are missing, meaning real type errors may exist); `npm run test:i18n` (also fails here for missing modules); any browser run. **No visual or interaction testing was done**, so the login page, role-card behaviour, redirects and the reset flow are unverified.
* The 17 frontend files that had their token read swapped to `getAccessToken()` were patched by script, not by hand-review of every call site.

* Item-closing pass (role fallback, route collapse, Director/Accounts scope): syntax-only TS diagnostic clean; grep shows no `mapBackendRoles`, `/director`, `/accounts` strings left outside the redirect routes. **No type-check, build, or browser run.** Redirect behaviour, `ScopeGate`, and the dashboard-by-role wrappers are untested.

## 5. Not covered at all

Frontend behaviour (login page, role cards, guards, redirects, password visibility, loading/error states), localStorage/sessionStorage password scan, `npm run build`, SMTP delivery, PostgreSQL migration rehearsal, load/concurrency, browser rendering.

## 6. Verdict

Part 1 and Part 2 code are written and the portal-resolution logic is verified. **Backend authentication end-to-end is unverified until the commands in §1 are run.** Please send me the pytest output (or a failing trace) and I will fix whatever it shows before Part 2.

For Part 2 please also run in `frontend/`: `npm ci && npx tsc --noEmit && npm run build`, then send the output, and try one login per portal in a browser.
