# Phase 19 — Leader-owned Member Registration

**Status: PART 1 (backend) and PART 2 (frontend) written. Neither has been run end to end.** The build sandbox had no
network, so `fastapi`, `sqlalchemy`, `pytest` and the frontend `node_modules` could not be installed. Python files were
syntax-checked (`py_compile`); TS/TSX files were syntax-checked only (no `tsc`, no `vite build`, no browser). Pure-logic
pieces were run in isolation: field encryption/key rotation/Aadhaar checksum (Part 1) and the QR encoder (Part 2, decoded
back with OpenCV). **No API call, migration, UI screen or pytest in this phase has been run yet.** Run §9 before trusting any of it.

## 1. Delivery split
| Part | Scope | State |
|---|---|---|
| 1 | config, field encryption, models, migration, OTP providers + service, onboarding service, public/Leader/Admin APIs, tests, delivery-test script, docs | written, unexecuted |
| 2 | Leader portal UI (IDs, link, **QR**, counters, own-customers table), public registration wizard, Admin approval screen, i18n (EN/TA/HI), frontend types/services, route + sidebar wiring | written, **unexecuted** (no `tsc`/build/browser run) |
| 3 (you) | `npm ci && npm run build`, `npm run test:i18n`, pytest, PostgreSQL migration, real SMS/e-mail delivery test, browser walk-through | **not done** |

## 2. Registration flow (as implemented in the API)
1. `POST /member-registration/invitation/inspect` — server validates the invitation token (hash lookup, not revoked, not expired) **and** that the Leader is `ACTIVE`; returns Leader name/reference and whether capacity remains. Any failure → one generic error; per-IP failure throttle.
2. `POST /member-registration/start` — personal + contact (+ optional sensitive) details. Takes a row lock on the Leader, re-checks the 128 cap, checks duplicates, creates a `DRAFT`, and returns a **per-applicant registration token once** (stored hashed).
3. `POST /{id}/otp/send` + `/otp/verify` for `MOBILE` then `EMAIL` (header `X-Registration-Token`).
4. `POST /{id}/password` — applicant's own password (strength rules + not derived from e-mail/mobile/name); only after both verifications; stored as an Argon2/scrypt hash.
5. `POST /{id}/submit` — requires both consents with the **current notice/terms version**; records version, timestamp, IP; status → `PENDING_APPROVAL`; Admins notified.
6. `POST /admin/member-registrations/{id}/approve | reject` — reject needs a reason (≥5 chars). Approve creates the `MEMBER` user (active, verified, password hash moved from the application), allocates **`MB-YYYYMM-NNNN`** with an atomic per-month counter, notifies the Leader, writes audit + approval history.

### Invitation token "reuse" — design decision (please confirm)
A Leader shares **one** link with up to 128 people, so the link itself must open many drafts. "No token reuse" is therefore implemented as:
* the shared **invitation token** can only *start new drafts*; it can never read, resume or alter an existing registration;
* each draft is controlled by its **own registration token**, shown once, hashed at rest, unusable for any other draft;
* the Leader can **rotate** the link at any time; the old one dies immediately; links expire after `INVITATION_TOKEN_EXPIRE_DAYS` (30).
If you instead want strictly one-link-per-applicant, that is a small change (issue single-use invitations); say so before Part 2.

## 3. Leader rules
| Requirement | Enforcement |
|---|---|
| Login ID + Reference ID shown | `GET /leader/members/dashboard` returns `login_id`, `reference_id` (UI in Part 2) |
| Shareable link + QR | link returned by the API; QR rendered **in the browser** by `utils/qrcode.ts` (no third-party service ever sees the token) |
| Assigned / verified / pending / available | `leader_stats()`; assigned = DRAFT+PENDING_APPROVAL+APPROVED; verified = APPROVED; pending = DRAFT+PENDING_APPROVAL; available = 128 − assigned |
| Only own customers | query is always filtered by the caller's `LeaderAccount.id`; no ID from the client is used |
| Max 128 | checked under a Leader-row lock in `start_registration` (`MEMBER_MAX_PER_LEADER`). Rejected/withdrawn free a slot |
| Member cannot create Leader / tree | no sponsor/upline column on `member_registrations`; approval grants role `MEMBER` only; Leader/Admin endpoints reject `MEMBER` (403); test asserts no sponsor/commission-style columns |
| No commission/reward for invitations | no such code or column exists in Phase 19. The older `referral_commission` code from earlier phases is untouched and must be reviewed separately — **flagged, not changed** |

Known limitation: the 128 cap is enforced in application code with a row lock. SQLite ignores `FOR UPDATE`, so the race is only closed on PostgreSQL; there is no DB trigger for the cap yet.

## 4. Statuses
`DRAFT → PENDING_APPROVAL → APPROVED | REJECTED`; `WITHDRAWN` exists in the schema but **has no API yet**. A rejected application releases its mobile/e-mail/ID numbers (partial unique indexes).

## 5. Files added/changed (Part 1)
Added: `core/field_crypto.py`, `models/member_onboarding.py`, `schemas/member_onboarding.py`, `services/{otp_providers,otp_service,member_onboarding_service}.py`, `api/v1/endpoints/member_onboarding.py`, `alembic/versions/b2c3d4e5f6a7_phase19_member_onboarding.py`, `scripts/test_otp_delivery.py`, `tests/test_phase19_member_onboarding.py`.
Changed: `core/config.py`, `models/__init__.py`, `api/v1/api.py`, `requirements.txt` (+`cryptography`), `.env.example`.

## 6. Endpoints
Public `/api/v1/member-registration`: `GET provider-status`, `POST invitation/inspect`, `POST start`, `GET /{id}/status`, `POST /{id}/otp/send`, `POST /{id}/otp/verify`, `POST /{id}/password`, `POST /{id}/submit`.
Leader `/api/v1/leader/members`: `GET /dashboard`, `POST /invitation/rotate`, `GET ""` (own list, masked, paginated ≤100).
Admin `/api/v1/admin/member-registrations`: `GET`, `POST /{id}/approve`, `POST /{id}/reject`, `POST /{id}/reveal-sensitive` (SUPER_ADMIN only).

## 7. Not done / open items
* UI is written but never rendered in a browser; expect layout/type fixes on the first `npm run build`.
* `WITHDRAWN` endpoint; Leader-reassignment on Leader suspension; Admin approval queue filters/search.
* Notification e-mail/SMS on approval/rejection to the applicant (only in-app notification rows exist).
* Public registration endpoints are IP-throttled for bad tokens and OTP sends, but there is **no CAPTCHA**; recommended before public launch.
* A reverse proxy must pass the real client IP (`X-Forwarded-For` handling is not configured here) or per-IP limits will see only the proxy.
* Legal review of the privacy notice / terms text and of whether Aadhaar/bank data may be collected at all. Versions are placeholders (`2026-12-v1`); **no legal text was written**.

## 8. Configuration
See `backend/.env.example` (Phase 19 block). Both `COLLECT_*` flags default **false**: with them off the API refuses Aadhaar/PAN/bank input.

## 9. Verification checklist (run on a machine with network)
```
pip install -r backend/requirements.txt pytest
python -m pytest backend/tests -q                       # baseline + new Phase 19 tests
alembic -c backend/alembic.ini upgrade head             # on a COPY of the DB first; then on PostgreSQL
python -m backend.scripts.test_otp_delivery sms +91…    # real MSG91, real handset
python -m backend.scripts.test_otp_delivery email you@… # real SMTP, real mailbox
```
Expect to fix small defects the first run reveals; none of this code has been executed.

## 10. Part 2 - frontend (what was added)
| Route | Screen | File |
|---|---|---|
| `/register/member?invite=...` (public) | 5-step wizard: details -> mobile OTP -> e-mail OTP -> password -> consent/submit; resumes after reload; shows approved Member Login ID / rejection reason | `pages/auth/MemberRegistrationPage.tsx` |
| `/leader/members` | Leader Login ID + Reference ID, link + **QR**, counters (assigned / verified / pending / available of 128), rotate link, own customers (masked, paginated, status filter) | `pages/leader/LeaderMembersPage.tsx` |
| `/admin/member-registrations` | Approval queue by status; review modal; approve (optional note) / reject (reason >= 5 chars); SUPER_ADMIN-only audited reveal (held in state only, cleared on hide/close) | `pages/admin/MemberRegistrationsPage.tsx` |

Also: `utils/qrcode.ts` (dependency-free QR encoder, byte mode, level M, v1-20), `components/common/QrCode.tsx`, `services/memberOnboardingService.ts`, sidebar module `memberOnboarding` ("My Customers" for Leader, "Member Approvals" for Admin; Director is scope-gated out), 90 EN/TA/HI rows in `i18n/portalMessages.ts` (public wizard carries its own EN/TA/HI table like the other auth pages).
Backend change in Part 2: `status_out` now also returns `privacy_notice_version` / `terms_version`, so a reloaded draft (invitation token already removed from the URL) can still submit consent. Additive only.

**Design decisions made (change if you disagree)**
* Invitation token is removed from the address bar immediately (`history.replaceState`).
* The per-applicant registration token is kept in `sessionStorage` (this tab only; no login power; works for one draft) so a reload does not strand a half-finished draft that already holds one of the Leader's 128 slots. There is still **no server-side "resume by e-mail/mobile"** - if the tab is closed the applicant must ask the Leader/Admin; `WITHDRAWN` has no API yet.
* OTP codes and passwords are never stored client-side. Sensitive inputs are shown only when `/invitation/inspect` says the server collects them (both flags default off).
* If `LOCAL_DEV` verification is active the wizard shows an amber "DEVELOPMENT MODE - no real message was sent" notice; if a channel is `NOT_CONFIGURED` it says so and offers no send button. The UI never says a real SMS/e-mail was delivered.
* No legal text was written. The consent step shows a plain-language data-use summary and the **version** being accepted; the actual Privacy Notice / Terms documents still need to be supplied and linked.

**QR verification actually performed:** the encoder was compiled and 13 of 14 generated codes (links of ~47-600 bytes, plus a UTF-8 string) decoded back to the exact input with OpenCV; one 479-byte test at version 18 did not decode in OpenCV's detector (neighbouring sizes did). Real invitation links are ~100 bytes (version 6), well inside the verified range. Scan one with a real phone before launch.

## 11. Legacy code vs the "no commission, no tree" rule (review result - **nothing was changed**)
| Finding | Where | Risk |
|---|---|---|
| **Public, unauthenticated `POST /membership/apply`** still creates a `BuyerProfile` with `sponsor_buyer_id`, `placement_side` (LEFT/RIGHT, max 2 per sponsor = binary tree) and **plain-text `aadhaar_number`** (column is `nullable=False`). It bypasses OTP, the 128 cap, encryption and the COLLECT_* flags. `test_security_rules.py` exercises it. | `api/v1/endpoints/membership.py`, `models/membership.py`, FE `services/api.ts:343` | **High** - a second registration path that contradicts Phase 19 and the tree rule. |
| `POST /membership/buyers` also writes sponsor/placement + Aadhaar (authenticated). | same | Medium |
| Tree/network endpoints `/referrals/*`, `/network/*` (sponsor-check, tree, history) and `customer_hierarchy_service` | `referrals_tree.py` | Medium - read-only views of the legacy tree. |
| Client-side commission calculator: joining fee Rs 10,000, 7 levels, Rs 750/500 per member, 35% land reserve. **No backend code pays commission** (no commission ledger/endpoint found); the pages using it (`CustomerLevelPage`, `CommissionPage`, `CustomerCommissionPage`) are imported by the router but not routed (`/admin/commission` redirects to reports). `BinaryTeamTree` still imports `JOINING_FEE`. | `services/referralCommission.ts`, `components/commission/*`, `components/tree/BinaryTeamTree.tsx` | Low (dead UI) but misleading code that should be deleted. |
| RERA-partner brokerage ledger (`brokerage.net_payable`) is single-level, tied to bookings, not to invitations/registrations. | `customer_hierarchy_service.py` | Out of scope here; confirm with the client that this is intended. |

Recommended next step (needs your decision, because earlier-phase tests depend on it): disable `/membership/apply` and `/membership/buyers` sponsor/placement behind a setting (default off), migrate or drop plain-text Aadhaar, and delete the dead commission UI. I did not do this without being able to run the existing test-suite.
