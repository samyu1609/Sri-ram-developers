# Phase 18 — Admin Leader Management

Status: **implemented (backend + frontend), not yet run on PostgreSQL or in a real browser.** See §9.

## 1. What an Admin can do

| Capability | Where |
|---|---|
| Create a Leader (name, mobile, email, address, business name/type, PAN, optional GSTIN) | `POST /api/v1/admin/leaders` · UI: *Leader Management → Create Leader* |
| Auto-generate **Login ID** `SL-YYYYMM-NNN` and **Reference ID** `SM-YYYYMM-NNN` | on create (see `PHASE_18_ID_GENERATION_TESTS.md`) |
| Statuses: Draft, Pending Verification, Active, Suspended, Rejected | `status` on the account |
| Edit permitted profile fields | `PATCH /{id}` (optimistic `expected_version`) |
| Verify / reject KYC (with note) | `POST /{id}/kyc` |
| Send / resend activation instructions | `POST /{id}/send-activation`, `/resend-activation` |
| Suspend / reactivate (reason required to suspend) | `POST /{id}/suspend`, `/reactivate` |
| View audit history | `GET /{id}/audit` · UI: detail dialog → *Audit history* |
| Search, filter, sort, paginate | `GET /admin/leaders` |
| Export register (CSV, filter-aware) | `GET /admin/leaders/export` |
| Create 32 synthetic demo Leaders (QA only) | `POST /admin/leaders/demo-seed`, `backend/scripts/seed_phase18_demo_leaders.py` |

Access: `ADMIN` and `SUPER_ADMIN` only (`ADMIN_ROLES`). Director, Staff, Leader and Member get 403; the route also sits inside the Admin portal guard in the frontend.

## 2. Account lifecycle

```
DRAFT ──(KYC verified + required fields + Admin sends link)──▶ PENDING_VERIFICATION
PENDING_VERIFICATION ──(Leader opens e-mailed link, sets own password)──▶ ACTIVE
ACTIVE ⇄ SUSPENDED          (Admin; reason required to suspend; sessions revoked)
DRAFT / PENDING_VERIFICATION ──▶ REJECTED (reason required) ──▶ DRAFT
PENDING_VERIFICATION ──▶ DRAFT (voids the outstanding link)
```

Deliberate decision: **an Admin cannot set Active directly.** Active is reached only when the Leader proves control of their e-mail and chooses their own password. An Admin may reactivate a *Suspended* account that was previously activated.

Side effects that void a pending link: rejecting, un-verifying KYC, or changing contact/identity fields after a link was sent (account returns to Draft). Synthetic demo Leaders can never be sent a link.

## 3. Activation flow (secure by construction)

1. Admin creates the account (Draft). The server creates a `users` row with a random, never-disclosed credential and `is_active=false`. Nobody can sign in with it.
2. Admin verifies KYC, then clicks *Send activation link*.
3. The server generates a 384-bit random token (`secrets.token_urlsafe(48)`), stores **only its hash**, sets a **24 h** expiry (`LEADER_ACTIVATION_EXPIRE_HOURS`) and e-mails the link `…/auth/leader-activate?token=…` to the registered address. The API response never contains the token or link.
4. The Leader opens the link. The page reads the token, **removes it from the address bar/history**, and calls `POST /leader-activation/inspect` (token in the body, not the URL) to show name, Login ID and a masked e-mail without consuming it.
5. The Leader chooses a password (min 12 chars, letter + digit, must not contain Login ID/e-mail; confirmed twice) → `POST /leader-activation/complete`. This marks the e-mail verified, stores the password hash, sets status Active, **consumes the token** and audits the event. A double submit activates exactly once.
6. Expired, used, unknown or superseded links all return the same generic error; repeated bad attempts per IP are throttled. Resend has a cooldown (60 s) and a daily cap (5); each resend invalidates the earlier link.

No plaintext password exists anywhere Admin can see, and there is no shared default password. Passwords and links are kept out of logs and audit rows (tested).

## 4. Data model (migration `a1b2c3d4e5f6`, additive, after `f0a1b2c3d4e5`)

* `leader_id_counters(period PK, last_value)` — per-month counter.
* `leader_accounts` — one row per Leader: `user_id` (FK, RESTRICT), `login_id`, `reference_id`, `id_period`, `id_seq`, status/KYC fields, address, business fields, PAN, GSTIN, activation bookkeeping, `is_synthetic`, `version`. Unique constraints on `login_id`, `reference_id`, `(id_period,id_seq)`, `user_id`.
* DB triggers: no DELETE on accounts or counters; generated IDs and `user_id` immutable; counter can only increase. (SQLite triggers are tested; PostgreSQL versions are written but **not executed here**.)
* Downgrade drops both tables and discards counters — use only where no production Leaders exist.

PAN is returned to the UI masked (`AB******4F`); the edit form treats PAN as write-only (blank = keep).

## 5. Register, filters, export

Search covers name, Login ID, Reference ID, e-mail, mobile, business name (wildcards escaped). Filters: status, KYC status, real/synthetic, ID month (`YYYYMM`), created-from/to. Sort: created, Login ID, Reference ID, status, KYC, business, name, city. Page size 10–100 (server max 100). The CSV export applies the same filters, is capped at `LEADER_EXPORT_MAX_ROWS` (10 000), masks PAN, neutralises spreadsheet formula injection (`= + - @ TAB CR` prefixed with `'`), sends `Cache-Control: no-store`, and writes a `LEADER_REGISTER_EXPORTED` audit entry.

## 6. Synthetic demo data

32 Leaders: 8 Draft, 8 Pending Verification, 8 Active, 4 Suspended, 4 Rejected. Names start with `[SYNTHETIC DEMO]`, e-mails are `…@synthetic.invalid`, cities are `Demo City A–D`, PAN/mobile values are non-real, `is_synthetic=true`, and they cannot log in. Seeding is refused unless `LEADER_DEMO_SEED_ENABLED=true` **and** `ENVIRONMENT` ∈ {development, dev, local, test}; settings validation refuses the flag in any other environment. The script additionally requires a brand-new SQLite file under `backend/qa/` and never reads the live `DATABASE_URL`. The Admin UI shows the *Create 32 demo Leaders* banner only when the server reports it is allowed and no synthetic Leaders exist.

## 7. Frontend

| File | Purpose |
|---|---|
| `src/services/leaderService.ts` | typed API client (admin + public activation) |
| `src/pages/admin/leaders/LeadersPage.tsx` | register: summary tiles, filters, sortable table, pagination, CSV export, demo-seed banner |
| `…/LeaderFormModal.tsx` | create / edit (locks fields the server locks after activation; PAN write-only) |
| `…/LeaderDetailModal.tsx` | profile, KYC review, send/resend, suspend/reactivate/reject, audit history |
| `src/pages/auth/LeaderActivationPage.tsx` | public activation page at `/auth/leader-activate` |
| `router.tsx`, `config/modules.ts` | routes `/admin/leaders`, `/auth/leader-activate`; sidebar entry for Admin |
| `i18n/adminMessages.ts`, `portalMessages.ts` | Tamil and Hindi strings for the new UI |

The existing `/auth/activate` page (registration-approval flow) is unchanged.

## 8. Configuration

`LEADER_ID_TIMEZONE=Asia/Kolkata`, `LEADER_ACTIVATION_EXPIRE_HOURS=24`, `LEADER_RESEND_COOLDOWN_SECONDS=60`, `LEADER_RESEND_MAX_PER_DAY=5`, `LEADER_EXPORT_MAX_ROWS=10000`, `LEADER_DEMO_SEED_ENABLED=false`, `LEADER_QA_OUTBOX_DIR=""` (QA only; must be empty outside dev/test), plus existing `FRONTEND_BASE_URL` and SMTP settings. Without SMTP, links are not delivered and the Admin sees "email delivery is not configured".

## 9. Known gaps and decisions — read before release

1. **PostgreSQL not exercised.** No PG server was available. PG triggers and the true multi-connection concurrency test have only been run on SQLite. Run `PHASE_18_ID_GENERATION_TESTS.md` §6 on staging.
2. **Mobile is not verified.** There is no SMS OTP infrastructure; verification is by e-mail link only. The UI says so. Add a provider later.
3. **No `ChannelPartner` row is created on activation.** An activated Leader user has the LEADER role but no ChannelPartner record. Existing Leader dashboard code that expects that row may fail; not verified.
4. **Admin cannot set Active** (see §2) — intentional.
5. **`audit_service.py` changed**: audit timestamps now carry microseconds so same-second events order correctly (SQLite ordering bug). This touches a shared service.
6. **Failures believed pre-existing, not caused by Phase 18:** 6 backend tests (reported as the `/me` endpoint profile-validation bug) were already failing in the Phase 17 zip (not re-checked against a clean Phase 17 checkout), and `npm run test:i18n` already reports 111 missing `portal.*` keys (identical count before and after this phase). Neither was fixed.
7. **Frontend is type-checked and builds, but was not click-tested in a browser** and has no automated UI tests. Do a manual pass (checklist in `PHASE_18_ID_GENERATION_TESTS.md` §7).
8. Demo-seed button and script are for the isolated QA environment only.
