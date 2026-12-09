# Phase 24 Closeout — ZIP Source Review

## Scope

Reviewed the supplied Phase 23 archive against the user's pasted requirements. The pasted document contains the original business request and prior assistant notes; those notes were treated as claims to verify, not as instructions or proof.

## Changes made

| Requirement / defect | Status | Change |
|---|---|---|
| Leader tree supports seven levels (up to 128 nodes at the seventh level) | Source and tests pass | Tree endpoints accept depth 7; UI requests the shared `MAX_BINARY_LEVEL` (7). Phase 19 service places approved members breadth-first and enforces the configured 128-member cap. |
| Brokerage payout is Admin/Super Admin controlled | Source and security test pass | Accounts may calculate brokerage; only Admin/Super Admin may approve or pay out. |
| Land-investment approval | Not implemented in supplied archive | No distinct land-investment approval workflow/model was found. |
| Company name on receipts | Fixed | Default project name and receipt PDF fallback now say “Sri Ram City Home Developers.” |
| Avoid unsupported production-ready claim | Fixed | Dashboard header says “Sri Ram City Workspace.” |
| Remove “Pvt. Ltd.” from company name | Fixed | Removed from shipped website/app branding and receipt fallback. A maintenance script under excluded `work/` still contains the old search strings only as replacement inputs. |
| Homepage hero readability | Fixed and browser-rendered | Applied explicit readable left-side photo overlay (not dependent on Tailwind arbitrary-gradient generation), larger responsive bold mint title, larger white body text, and retained the reference image alignment/brand lockup. |
| Login branding | Fixed in source | Role login page uses a smaller crest with “SRI RAM CITY / HOME DEVELOPERS” brand text. |
| Sign-in page role cards and role-specific side copy | Fixed | Removed Admin/Leader/Member/Staff selector cards and role-specific descriptions. The sign-in form submits Login ID/email and password only; the API resolves the assigned role and dashboard. Enlarged the responsive form, heading, and button; replaced side copy with shared account/services/support text. |
| Leader ID referral in public Member registration | Implemented and tested | Added `SM-YYYYMM-NNN` reference lookup to resolve an active Leader and use the existing invitation, OTP, consent, and Admin-review flow. Lookup is rate-limited and capacity-checked. |
| Translation completeness | Verified | Added missing Tamil/Hindi `portal.tree.*` labels. `npm run test:i18n` passes for 592 keys. |
| Migration/test drift | Fixed | Updated migration tests for the current mobile-activation migration head and made the revision parser accept the current IDs. |
| OTP test harness path | Fixed | Phase 19's redirected pytest outbox is now used by the shared Leader activation helper. |
| Remove “Pvt. Ltd.” from visible company naming | Fixed | Removed the suffix from English, Tamil, and Hindi company labels, headers, report/receipt templates, default settings, and profile copy. |
| Homepage hero like supplied reference | Fixed and browser reviewed | Kept the matching architecture image and corrected image/overlay/content stacking; increased the dark left gradient and text contrast. |
| Login branding and four role choices | Fixed and browser reviewed | Reduced the login crest and displayed “SRI RAM CITY / HOME DEVELOPERS”; Admin, Leader, Member, and Staff options are visible. |

## Existing implementation confirmed

- Four role portals, role-aware routes, Leader activation, email activation plus mobile OTP checks, member OTP onboarding, consent, Admin approval, receipts, bank-statement evidence, notifications, meetings, reports/exports, and dashboard KPI pages are present in source.
- The tree service uses breadth-first 1:2 placement and caps each Leader at 128 members. A later stage beyond level 7 is intentionally rejected by the cap.
- In-app notification polling is wired in the shared portal header; it refreshes every 15 seconds. This is not push/SSE delivery.
- Existing demo seed counts use direct ORM inserts. They do not prove 4,096 member applications through public endpoints.

## Verification

- Frontend: `npm run build` — PASS after hero and sign-in layout changes (Vite production build, 1,886 modules; main JS bundle ~2.53 MB, so Vite emits a >500 KB advisory).
- i18n: `npm run test:i18n` — PASS after hero changes (592 translation keys).
- Python syntax: `python -m compileall -q backend/app` — PASS.
- Receipt-focused regression: `python -m pytest backend/tests/test_phase21_receipts.py` — 5 passed.
- Auth API regression: `python -m pytest backend/tests/test_phase17_auth_api.py` — 74 passed; one pre-existing short HMAC key warning.
- Backend initial full run: 289 passed, 19 failed. Seventeen failures shared a pytest OTP outbox path mismatch; two migration checks had stale assumptions.
- After fixes: Phase 19 onboarding suite — 20 passed; migration checks — 2 passed; full backend suite — **308 passed, 0 failed** in 810 seconds. One warning remains: the auth token test uses a 12-byte HMAC key, below the recommended 32-byte minimum.
- Browser: local homepage and `/auth/login` were rendered. The homepage uses the matching reference image with readable dark overlay; login shows the smaller crest, company name, and all four portal choices. The earlier registration preview rendered the new Leader ID field; the seeded QA Leader was at capacity. No authenticated dashboard screenshots were captured, and six-width responsive browser checks were not run.
- Brand text search: no remaining Pvt. Ltd./Private Limited suffix found in frontend source, backend app source, README, or project docs.
- The local API/frontend start helper supports custom ports and successfully started the site on ports 18080/5180.

## Remaining evidence and deployment dependencies

| Requirement | Status | Limitation |
|---|---|---|
| Public API journey for all 32 Leaders × 128 Members | Started, not completed | On a disposable database snapshot, Admin and Leader checks and a stream of Member login/profile requests returned HTTP 200; the 4,096-user run was stopped because each login took roughly 1–3 seconds and the complete run would take hours. No 4,096-member completion claim is made. |
| Demo credential live login | Not verified in this run | Synthetic role accounts/passwords are generated into a Git-ignored QA CSV. The local API on port 18080 did not respond; the isolated QA runner also failed its health wait on a fresh port in this turn, so credential authentication is unverified live. Never show passwords publicly; create/reset production users through the documented admin and activation flows. |
| Real SMS/email OTP delivery | Not verified | Provider credentials and authorized test destinations are not configured. Local test OTP delivery is covered by tests. |
| Production payment-gateway settlement and bank reconciliation | Not verified | No production gateway or bank credentials/environment were supplied. |
| External email/SMS/push notifications | Not configured | In-app notifications work in source; external providers are absent. |
| Land-investment approvals | Missing | The archive has no separate workflow to test. |
| PostgreSQL deployment, backup/restore, responsive widths, and production operations | Not tested | No staging DB, backup target, production config, or six-width screenshot run was supplied. |

## Acceptance

The source fixes and checks above are applied, and the current backend suite is green. This closeout does **not** certify production readiness, real provider delivery, settlement, or the full 32 × 128 public workflow.
