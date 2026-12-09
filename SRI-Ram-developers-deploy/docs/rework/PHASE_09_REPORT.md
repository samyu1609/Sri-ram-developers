# Phase 9 – Network Tree and Reference Management

## Status

**Core implementation complete; browser screenshots pending.** The active Admin/Leader/Member Network page reads network summaries from the authenticated API. The API pages and scopes results from PostgreSQL/SQLAlchemy relationships; no client-built customer tree fallback remains in the active path.

## What changed

- Added `GET /api/v1/referrals/network` for role-scoped, paginated network summaries, status filters, exact Leader/Member/Reference ID filters, text search, and lazy parent expansion.
- Admins receive company-wide Leader roots and member records, with optional Leader scoping and search.
- Leaders must have an active, verified Leader profile. Results are limited to their assigned Leader ID. Parent expansion and search stay inside that Leader’s assigned network.
- Members receive only their own profile summary, sponsor summary, and paginated direct referral summaries. Member network output omits personal contact and KYC fields.
- Added scoped approval history through `GET /api/v1/referrals/network/{identifier}/history`. A Member cannot request another Member’s history; a Leader can only request their own assigned network.
- Replaced the Admin Team route with a shared role-aware network browser; added Leader and Member/Customer navigation and routes.
- The browser supports search/filter, status badges, expand/collapse by parent, breadcrumbs, pagination, and approval history.
- Removed the active local customer-data fallback and synthetic company tree builder from `teamService.ts`.
- No multi-level payout calculation or payout activation was added. The existing direct plot-sale brokerage workflows remain separate.
- Duplicate placement and circular sponsor prevention continue to use the Phase 7 database uniqueness constraint and service validation.

## Key files

- `backend/app/api/v1/endpoints/referrals_tree.py` – scoped list/search/expansion/history endpoints and privacy-limited serializers.
- `backend/app/services/customer_hierarchy_service.py` – existing actual relationship adjacency, cycle prevention, and placement checks.
- `backend/alembic/versions/c7d8e9f0a1b2_opaque_referral_ids_and_unique_placement.py` – existing additive uniqueness/placement migration from Phase 7.
- `frontend/src/pages/team/NetworkBrowserPage.tsx` – role-specific network browser.
- `frontend/src/services/api.ts` – network query and history methods.
- `frontend/src/router.tsx`, `frontend/src/config/modules.ts` – Admin, Leader, and Member/Customer routes/navigation.
- `frontend/src/services/teamService.ts` – removed the local customer-list tree fallback.
- `backend/tests/test_security_rules.py` – network ownership, search, pagination, and unrelated-network denial coverage.

## Verification

- `python -m pytest backend/tests -q` – **25 passed** in 127.90 seconds.
- `test_phase9_network_pagination_and_role_ownership` – passed (isolated SQLite): Leader scope/pagination, cross-Leader denial, Member sponsor/direct-child scope and PII omission, unrelated history denial, and Admin reference search.
- `python -m compileall -q backend/app backend/tests backend/alembic` – passed.
- `npm run build` in `frontend/` – passed. Vite emitted the existing >500 KB JavaScript chunk warning (about 1.95 MB minified).
- `git diff --check` – passed; only line-ending normalization warnings were reported.
- Browser-based verification and screenshots could not be completed. I started the app against an isolated SQLite preview dataset, but Chrome returned `ERR_CONNECTION_TIMED_OUT` for both `localhost:5174` and `127.0.0.1:5174`; no live database was used. The temporary preview database is removed after the attempt.

## Completion table

| Requirement | Status | Evidence |
|---|---|---|
| Admin company-wide hierarchy/search/filter | Implemented | Scoped network endpoint + Admin UI |
| Leader assigned-only network/search/expansion | Implemented | Ownership filter and cross-Leader denial test |
| Member own sponsor/direct relationships only | Implemented | Sanitized member response and IDOR test |
| Pending/approved/rejected status | Implemented | Network summary status derivation and filters |
| Pagination/lazy expansion/search | Implemented | `skip`/`limit`, `parent_id`, and frontend controls |
| Duplicate placement/circular relationship prevention | Implemented | Phase 7 constraints/services retained; existing tests |
| Multi-level recruitment-linked payout activation | Not enabled | No new payout calculation or payout route added |
| Browser screenshots | Pending | Chrome could not reach the local preview server (`ERR_CONNECTION_TIMED_OUT`) |
