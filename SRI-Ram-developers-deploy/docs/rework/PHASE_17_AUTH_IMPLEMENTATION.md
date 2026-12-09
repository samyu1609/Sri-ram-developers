# PHASE 17 — Four-Portal Authentication: Implementation

| | |
|---|---|
| Date | 2026-12-06 |
| Status | **PART 1 (backend) and PART 2 (frontend) code written. NOTHING from Phase 17 has been executed against the real stack yet** (no pytest, no npm install, no build, no browser). See §4 and the test report. |
| Basis | `SRI-Ram-developers-final-updated.zip` + `PHASE_16_*` audit files |
| Verification | See `PHASE_17_AUTH_TEST_REPORT.md` — most backend tests are **written but not yet executed** (sandbox had no FastAPI/SQLAlchemy/pytest and no network). |

The phase was split in two because it spans backend, database and a full frontend rebuild.
This file is extended when Part 2 lands.

---

## 1. What Part 1 implements (backend)

| Requirement | Implementation | Where |
|---|---|---|
| Four portals, canonical mapping | Pure resolver: ADMIN family = `ADMIN`, `SUPER_ADMIN`, `DIRECTOR` (viewer profile); STAFF = `STAFF`, `SALES_EXEC`, `ACCOUNTS` (finance profile); LEADER = `LEADER`, `RERA_AGENT`; MEMBER = `MEMBER`, `CUSTOMER`. Unknown/no role ⇒ **deny** (no default-to-member). | `app/core/portals.py` |
| Role validation on backend | `POST /auth/login` validates the selected portal **before any token exists**. Mismatch ⇒ `403 PORTAL_MISMATCH`, no token, no refresh token. | `services/auth_service.py::portal_login` |
| Admin never enters Leader/Member/Staff | Admin-family accounts are eligible for the ADMIN portal only, even if they also hold other roles. | `portals.resolve_portal` |
| Non-admin never reach Admin APIs | (a) existing DB-derived `require_roles`; (b) **new** per-session portal claim: a session opened on a non-admin portal has admin-family roles stripped in `get_user_roles`; (c) a token whose portal is no longer eligible (role changed, admin demoted) is rejected `401`. JWT claims are never trusted for authorization. | `api/deps.py` |
| Login ID **or** email | `users.login_id` (new, unique, upper-case canonical). Lookup order: email (contains `@`) → `users.login_id` → existing business codes (`channel_partners.partner_code`, `buyer_profiles.buyer_code`, `employees.employee_id_code`). | `auth_service.find_user_by_identifier` |
| Post-login redirect | Server returns `portal`, `dashboard_path`, `permissions`; `GET /auth/me` returns `portal`, `eligible_portals`, `profile`, `dashboard_path`, `permissions`. Frontend must consume these (Part 2). | `endpoints/auth.py` |
| Session expiry | Access token 30 min (was 24 h). Refresh token 7 days **absolute** (rotation does not extend it). | `core/config.py` |
| Token refresh / revocation | Opaque refresh tokens, stored as SHA-256, rotated on every use, one *family* per login. Replay of a rotated token revokes the whole family and writes `REFRESH_REUSE_DETECTED`. Logout revokes the access `jti` and the refresh family. | `AuthRefreshToken`, `RevokedToken` |
| Secure logout | `POST /auth/logout` — idempotent, always 200. | `endpoints/auth.py` |
| Forgot / reset password | `POST /auth/forgot-password` returns the same answer for known and unknown accounts; token = 48-byte random, SHA-256 stored, 30 min, single use, in the existing `registration_activation_tokens` (purpose `RESET`). `POST /auth/reset-password` enforces strength, sets a new hash, **invalidates every earlier session**. A reset token cannot be used on `/membership/activate` (that endpoint rejects unknown purposes). | `auth_service.request_password_reset/reset_password` |
| Brute-force protection | Lockout keyed on identifier hash (5 failures/15 min) and on IP (30/15 min). Returns the same `429` whether or not the account exists. Only real credential failures count — a correct password sent to the wrong portal does **not** lock anyone out. | `auth_service._enforce_throttle` |
| Clear error messages | `ACCOUNT_INACTIVE`, `ACCOUNT_PENDING_APPROVAL`, `PORTAL_MISMATCH` (lists the correct portal), `NO_PORTAL_ROLE`, `TOO_MANY_ATTEMPTS` (with retry seconds) are only disclosed **after the password is verified**; wrong password and unknown account share one generic message and do equal work (dummy hash). | `auth_service` |
| Passwords hashed only | Existing Argon2id (scrypt fallback) is kept; no password column other than `users.hashed_password`. Nothing stores or returns a plaintext password. | `core/security.py` |
| Never in logs | **Defect found and fixed:** FastAPI/Pydantic validation errors echo the submitted `input` (a password when a login body is malformed) and the old handler logged and returned it. Handler now drops `input`, `ctx`, `url`. Reset links are never logged; with no SMTP configured nothing is sent. | `core/exceptions.py`, `services/notification_delivery.py` |
| Audit | `LOGIN`, `LOGIN_FAILED` (reason + 16-char identifier-hash prefix, IP), `LOGOUT`, `REFRESH_REUSE_DETECTED`, `PASSWORD_RESET_REQUESTED/COMPLETED`. No password, token or raw identifier. | `audit_service` |
| Preserve existing accounts | Migration is additive; no hash, role or user row changes; existing tokens without `portal` claim keep working (unchanged behaviour). | below |

### 1.1 Compatibility decisions

* `portal` is **optional** on `/auth/login`. The public login page always sends it. Older callers (scripts, existing tests) that send only `email`/`password` get the portal the account is entitled to; omission can never widen access. `email` remains accepted as an alias of `identifier`.
* Inactive-user login still returns **401** with the word "inactive" (an existing test depends on it).
* Pre-Phase-17 JWTs (no `portal`, no `jti`) remain valid until their own expiry; they are subject to `tokens_valid_after` and the existing DB role checks.
* `UserService.authenticate` (old, portal-less) is no longer used by `/auth/login`; it remains only for scripts.

### 1.2 Database migration `f0a1b2c3d4e5` (after `e9f0a1b2c3d4`)

Additive and idempotent (every step checks for existing columns/tables).

| Change | Notes |
|---|---|
| `users.login_id`, `last_login_at`, `password_changed_at`, `tokens_valid_after` | all nullable; unique index on `login_id` |
| `auth_refresh_tokens`, `auth_revoked_tokens`, `auth_login_attempts` | new tables, hashes only |
| Backfill `users.login_id` | from `partner_code` → `buyer_code` → `employee_id_code`; never overwrites; skips a code that would collide |
| Downgrade | drops the 3 tables and 4 columns; `login_id` values are derived and are recreated on re-upgrade |

**Not rehearsed.** It must be run first on a restored copy of a production backup (Phase 16 DB plan §1.3). A SQLite migration test is provided but has not been executed.

### 1.3 Files

New: `backend/app/core/portals.py`, `models/auth_security.py`, `services/auth_service.py`, `services/notification_delivery.py`, `alembic/versions/f0a1b2c3d4e5_phase17_auth_portals.py`, `tests/test_phase17_{portals,auth_api,migration}.py`.
Changed: `core/config.py`, `core/security.py`, `core/exceptions.py`, `api/deps.py`, `api/v1/endpoints/auth.py`, `models/auth.py`, `models/__init__.py`, `schemas/user.py`, `.env.example`.

### 1.4 New API surface

`POST /auth/login` (portal-aware) · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/forgot-password` · `POST /auth/reset-password` · `GET /auth/me` (extended; still a superset of the old payload).

---

## 2. Known gaps / decisions NOT taken in Part 1

| # | Item | Status |
|---|---|---|
| 1 | **Email "verified" flag.** No `email_verified` column exists, so "verified email" currently means the email on the account record. A real flag needs a product decision. | NEEDS_CONFIRMATION |
| 2 | `employees.py::register_employee` still mints legacy `ACCOUNTS`/`SALES_EXEC`; `update_user_role` still accepts all 10 role names (Phase 16 findings). Both resolve to the STAFF portal correctly, but stopping creation of legacy roles changes finance privileges and needs sign-off (D-2/D-3). | NOT CHANGED |
| 3 | No outbound mail is verified. SMTP delivery is implemented but untested; without `SMTP_HOST` forgot-password creates a token but sends nothing. | UNTESTED |
| 4 | No CAPTCHA / MFA. | NOT IN SCOPE |
| 5 | Lockout window is per-identifier, so an attacker can temporarily lock a known account (15 min). Accepted trade-off; documented. | KNOWN |
| 6 | Access tokens issued in the same wall-clock second *before* a password reset are not invalidated (JWT `iat` has 1 s resolution); refresh tokens are always revoked. | KNOWN, minor |
| 8 | **Refresh-token storage in the browser.** Implemented as an `HttpOnly` `SameSite=Strict` cookie scoped to `/api/v1/auth` (see §4). **This was chosen by me, not confirmed by you** — say so if you want in-memory-only instead. | DECIDED BY ME, confirm |
| 7 | `/director`, `/accounts`, `/customer` trees removed; they now redirect into `/admin`, `/staff`, `/member` (see §5). | DONE (unverified in a browser) |

---

## 3. Part 2 plan — what was and was not done

| Plan item | Result |
|---|---|
| Login page with four role cards | Existing page adapted (not rebuilt): Login ID **or** email, server-validated portal, localized error mapping, no "Remember me" (the cookie is always 7 days, so the checkbox would have been false). |
| Forgot / reset pages | New `/auth/forgot-password`, `/auth/reset-password`. The old "contact your administrator" modal was deleted. |
| In-memory access token, no token/password in storage | Done by code; static grep finds no storage write of password/token/refresh. |
| Remove client-side role guessing | Done. Login does no browser role check. `normalizeRole` maps unknown/empty to `UNASSIGNED` (no permissions, no dashboard). `mapBackendRoles` deleted; `userService` uses `primaryRoleOf` (same precedence as the backend) and shows `UNASSIGNED` instead of guessing Member. |
| Guards from server portal | Done: `RoleGuard` now needs the session portal **and** an allowed role. `ADMIN` removed from non-admin guards. |
| Collapse `/director`, `/accounts`, `/customer` | Done, see §5. |
| Static scan, build, browser check | Scan done. **Build and browser check NOT done.** |

---

## 4. Part 2 implementation notes

**Refresh token in an HttpOnly cookie.** `/auth/login` and `/auth/refresh` set `sr_refresh` (`HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`, 7 days; `Secure` via `REFRESH_COOKIE_SECURE`, startup refuses `False` outside development). The cookie is used only when the request carries `X-Auth-Transport: cookie`; then the body's `refresh_token` is `null`. Without that header behaviour is unchanged (body token), so scripts and the Part 1 tests are unaffected. A custom header cannot be sent cross-site without a CORS preflight, which is the CSRF guard for `/refresh`. A failed cookie refresh clears the cookie.

**Browser client.** `services/session.ts` holds the access token in memory only. A non-secret flag `sr_session_hint` in `localStorage` only says "worth trying /auth/refresh on load". `services/api.ts`: attaches the in-memory token, on a 401 does one silent refresh then retries, schedules a refresh 60 s before expiry. Refresh is single-flight in a tab and serialised across tabs with Web Locks, because the server treats a replayed rotated token as theft and kills the session.

**Reset link.** The reset page strips `?token=` from the address bar immediately and sets `referrer: no-referrer`.

**Behaviour changes to be aware of**
* An `ADMIN` account can no longer open `/leader`, `/staff`, `/member` etc. in the browser (previously "view-as"). Backend already denied it.
* Two-tab race: handled by Web Locks only where the browser supports it (all current evergreen browsers). Without it, two tabs refreshing in the same instant could sign the user out.
* Production needs HTTPS, `REFRESH_COOKIE_SECURE=True`, and the API served same-origin (or a CORS origin list without `*`, which `allow_credentials=True` already requires).

---

## 5. Legacy trees collapsed into the four portals

* `/director/*` -> `/admin/*`, `/accounts/*` -> `/staff/*`, `/customer/*` -> `/member/*` (`/customer/team` -> `/member/network`), preserving sub-path, query and hash. Route guards still apply after the redirect.
* **Director** signs in on the ADMIN portal and lands on `/admin/dashboard` (matches the server `dashboard_path`), which renders the Director dashboard for that role. `ScopeGate` limits a Director session to `dashboard, customers, land, reports, profile`; other `/admin/*` URLs show Access Denied.
* **Accounts** signs in on the STAFF portal and lands on `/staff/dashboard` (finance/reports view). `ScopeGate` limits it to `dashboard, payments, reports, profile`; `/staff/reports` is Accounts-only.
* `ScopeGate` is a UX guard only. Read-only behaviour for Director and finance-only behaviour for Accounts must be enforced by the API; I did not re-audit every admin endpoint for that here.
* Admin-only buttons inside shared pages (`/admin/customers`, `/admin/land`, `/admin/reports`) are not hidden for Director; a write attempt should be refused by the server (403). Hiding them is a UI follow-up.
* `UNASSIGNED` was added to `UserRole`. Display-only code that previously showed unknown roles as Customer now shows `UNASSIGNED`.
