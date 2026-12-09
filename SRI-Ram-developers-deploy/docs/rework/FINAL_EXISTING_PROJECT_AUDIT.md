# Final Existing Project Audit (working audit)

**Audit date:** 2026-12-04  
**Source:** supplied `SRI-Ram-developers-phase2 (2).zip`, extracted to the workspace. The ZIP included an existing Git worktree with numerous pre-existing modifications. The audit uses that supplied snapshot, not the unrelated Handloom checkout.

This is an evidence-based gap audit, not a completion certificate. The source archive does not contain the original company PDF, only `docs/pdf_extracted_text.txt`; the source text and company claims therefore remain unverified against the original artifact.

## Requirements and findings

| Requirement | Status | Evidence |
|---|---|---|
| Preserve current green and white tokens | IMPLEMENTED BUT NOT VERIFIED | `frontend/src/index.css` defines `--brand-50` through `--brand-950`, page and card backgrounds. Build succeeds. CSS also contains legacy blue/red action colors and `gold` utility names; full page visual audit is outstanding. |
| Planet intro and skip/fallback behavior | IMPLEMENTED BUT NOT VERIFIED | `frontend/src/components/3d/PlanetIntro.tsx`; no browser, reduced-motion, audio, WebGL failure, or mobile fallback checks run in this audit. |
| Public routes and property content | PARTIALLY IMPLEMENTED | `frontend/src/router.tsx` has home, properties, about, contact, soil, construction, land guide and approvals. Gallery, dedicated property detail, privacy, terms and other listed routes are not present in the route table. |
| Public joining-fee scheme restriction | PARTIALLY IMPLEMENTED; exposure reduced | `/schemes` now redirects to `/properties`; `backend/app/api/v1/endpoints/membership.py` now restricts `/membership/schemes` to `ADMIN_ROLES`. Added test proves anonymous=401, CUSTOMER=403, ADMIN=200. Active public page/home component/data scan has no matches for legacy tier amounts, but the monolithic SPA bundle still includes legacy strings from portal modules. |
| Four distinct Admin, Leader, Member and Staff roles | IMPLEMENTED, NOT FULLY VERIFIED | Roles are seeded in `backend/app/core/roles.py` and `backend/scripts/seed_initial_roles.py`; `/leader/*` is verified-partner scoped, `/member/*` has separate guarded routes, and staff routes use seeded STAFF. Browser role journeys and full endpoint matrix remain pending. |
| Role permissions and backend isolation | PARTIALLY IMPLEMENTED | `backend/app/core/roles.py`, `backend/app/api/deps.py`, and endpoint-specific `require_roles` checks implement RBAC. The supplied tests pass but do not cover every route/role/action. |
| Leader/member IDs and 32×128 fixture | IMPLEMENTED (DIRECT ASSIGNMENT ONLY) | `backend/tests/test_security_rules.py` passes an isolated fixture with 32 verified channel partners and 4,096 directly assigned buyers; numeric IDs and empty sponsor fields are asserted. Binary enrollment/payout rules remain disabled. |
| Legacy sponsor/network hierarchy removed | MISSING / BLOCKED BY LEGAL / BUSINESS APPROVAL | `backend/app/models/membership.py` retains sponsor fields; `backend/app/api/v1/endpoints/referrals_tree.py` still exposes tree/detail endpoints and existing tests assert left/right branches. The source documents call for a compliant visual tree, but the requested binary enrollment and old scheme rules are legally gated. No commission activation was enabled. |
| Financial, stage, land and construction workflows | IMPLEMENTED BUT NOT VERIFIED | Endpoints exist under `backend/app/api/v1/endpoints/{financial,stages,land,land_allocation,construction}.py`; `backend/tests/test_construction_workflow.py` and `test_security_rules.py` exercise selected flows. Full lifecycle, concurrency, rollback, migration and live PostgreSQL checks not run here. |
| English, Tamil and Hindi | PARTIALLY IMPLEMENTED | Public pages have language branches; portal message catalog exists. No complete translation key audit, Tamil/Hindi visual rendering or form-state retention checks were run. |
| Responsive/accessibility | IMPLEMENTED BUT NOT VERIFIED | Responsive classes and global CSS exist. No viewport, keyboard, contrast, screen-reader or mobile tests were run. |
| Visual reference review | IMPLEMENTED BUT NOT VERIFIED | URLs are recorded in `PAGE_REFERENCE_MATRIX.md`; accessible reference pages were opened for text/structure, but no screenshots were captured and no local page-by-page comparison was completed. |
| Security and production readiness | PARTIALLY IMPLEMENTED | `backend/app/core/config.py` has a production secret guard; role and security tests pass. No deployment environment, backup restore, production database, upload threat, CORS, secret scan or full API matrix was verified. The archive's backend `.env` was intentionally excluded from the working copy. |

## Verification executed

- `frontend`: `npm run build` — passed (TypeScript and Vite); warning: main JS chunk is 2,036.49 kB minified, above Vite's 500 kB advisory threshold.
- `backend`: `python -m pytest -q` — **19 passed** in 42.81 seconds, including public scheme authorization, LEADER assignment gating and direct partner assignment fixture.
- Additive migration `a5f7c91d2e44`: passed an isolated SQLite upgrade stamped at `8c4d2e5f1a90`; full legacy chain and PostgreSQL upgrade remain unverified.
- No browser end-to-end, production database, migration or restore drill is claimed.

## Safe next steps

1. Obtain written legal/business direction reconciling the legacy binary structure with the current RERA safeguard documents before implementing enrollment or payouts.
2. Agree distinct role semantics for Leader/Member/Staff and map them to least-privilege endpoint permissions.
3. Remove or isolate residual legacy referral-tree and hardcoded financial copy; validate the final public bundle and every language.
4. Complete browser, mobile, migration, backup/restore and end-to-end verification in an isolated environment.
