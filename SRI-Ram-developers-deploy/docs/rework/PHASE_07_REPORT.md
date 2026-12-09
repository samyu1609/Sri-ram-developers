# Phase 7 – Unique Leader, Member and Reference ID Management

## Status

Phase 7 is implemented. Leader and member registration now allocate the existing numeric IDs through the sequence service and issue an additional opaque referral reference ID from the server. Leader verification and activation remain Admin-controlled; member KYC remains pending until Admin review.

## Implementation

- `backend/app/services/id_sequence_service.py` is integrated with both leader (`POST /api/v1/referrals/partners/register`) and member (`POST /api/v1/membership/buyers`, plus staff intake `POST /api/v1/customers`) registration. PostgreSQL uses `nextval()` for atomic IDs; SQLite uses one atomic UPSERT/RETURNING against `id_sequences`.
- `backend/app/services/reference_id_service.py` generates 144-bit cryptographically random values with disjoint `SRC-L-` and `SRC-M-` prefixes. The identifiers are non-sequential and are not accepted as registration input.
- `ChannelPartner` and `BuyerProfile` now store required `referral_reference_id` fields with unique indexes and prefix check constraints. Disjoint database-enforced prefixes plus the unique indexes prevent cross-type collisions as well as same-type duplicates.
- Member referrals accept the server-issued reference, associate to the referring member or verified leader, and persist the sponsor reference. Member entry rejects legacy/non-opaque values. Invalid and inactive/unverified leader references are rejected.
- Direct member sponsor placement automatically selects a free `LEFT` or `RIGHT` slot. Self-referral and circular relationships are rejected. A partial unique database index on `(sponsor_buyer_id, placement_side)` prevents two registrations racing for the same slot. Existing duplicate placements cause the migration to stop for review rather than silently rewriting business relationships.
- `GET /api/v1/referrals/sponsor-check/{reference}` accepts referral references (and supported legacy numeric IDs) only, requires authentication/authorization, and returns no phone number or personal name.
- Admin-only partner approval/suspension updates `verification_status` and `is_active`. Member approval/rejection continues through the Admin KYC review endpoint.
- Frontend member and leader profile views display the returned referral reference ID.

## Migration report

Added additive Alembic revision `c7d8e9f0a1b2`, after the existing source head `a5f7c91d2e44`. It adds/backfills the two reference columns, makes them non-null, adds unique/prefix constraints, and adds the unique sponsor placement index. It does not delete or rewrite existing leader/member IDs or sponsor relationships. Existing records receive generated references during upgrade.

An isolated SQLite schema-level migration check of the new revision passed. Attempting to run the *entire historical migration chain* on SQLite failed at the pre-existing initial schema revision because that revision emits a PostgreSQL-style `UUID` column syntax not accepted by SQLite. This does not test or invalidate the new revision; production PostgreSQL migration execution was not run, and no live database was inspected or changed.

If existing production data contains duplicate `(sponsor_buyer_id, placement_side)` pairs, the migration intentionally fails with a review-required error. Resolve these records explicitly with the business owner, then rerun the additive migration.

## Verification

- Added concurrent API registration regression coverage for 8 leader registrations and 8 member registrations. It checks unique leader/member IDs, distinct opaque references, pending member/leader status, Admin-only leader verification, reference lookup privacy, sponsor/reference association, automatic placement, and rejection when both positions are filled.
- Added database constraint tests for reused member references, cross-type prefix collision, and duplicate sponsor placement.
- Existing 32 Leader / 128 Member hierarchy and parallel SQLite ID allocation tests remain in the complete backend suite.
- `python -m pytest backend/tests -q` – final result: **23 passed in 122.79s**.
- `python -m compileall -q backend/app backend/tests backend/alembic` – passed.
- `npm run build` – passed; Vite retains the existing large JavaScript chunk warning.
- `python -m alembic -c backend/alembic.ini heads` – `c7d8e9f0a1b2 (head)`.
- New migration isolated SQLite schema check – passed.

All automated tests use synthetic isolated SQLite data. No real personal data or credentials were printed. No browser verification was required for this backend ID-management phase.

## Changed files

- Backend: `backend/app/services/reference_id_service.py`, `backend/app/services/id_sequence_service.py`, `backend/app/services/customer_hierarchy_service.py`, `backend/app/models/channel_partner.py`, `backend/app/models/membership.py`, the membership/customer/referral endpoints, associated response schemas, and `backend/alembic/versions/c7d8e9f0a1b2_opaque_referral_ids_and_unique_placement.py`.
- Tests: `backend/tests/test_security_rules.py`.
- Frontend: `frontend/src/types/index.ts`, `frontend/src/types/erp.ts`, `frontend/src/services/customerService.ts`, `frontend/src/pages/customer/CustomerProfilePage.tsx`, and `frontend/src/pages/erp/ReraPartnersVaultPage.tsx`.

## Completed / Partial / Pending

| Requirement | Status | Evidence |
|---|---|---|
| Unique leader and member IDs | Completed | Sequence-backed registration; API concurrency tests |
| Opaque unique leader/member reference IDs | Completed | Random IDs, disjoint prefixes, unique indexes and check constraints |
| Admin-controlled leader approval and active/inactive state | Completed | Admin-only verified/suspended route; direct unauthorized API test |
| Member pending/approved/rejected lifecycle | Completed | Existing Admin KYC review and unverified-login enforcement retained |
| Sponsor/reference association | Completed | Real member registration test persists sponsor association |
| Prevent duplicate/circular placement | Completed | Service validation plus unique partial DB index and regression tests |
| SQLite concurrent allocation safety | Completed | Concurrent API registrations and existing parallel sequence test |
| Additive migration | Completed | New Alembic revision; isolated schema migration check passed |
| Production DB rollout | Pending | Apply revision through the deployment’s normal migration process; production DB was not accessed |
