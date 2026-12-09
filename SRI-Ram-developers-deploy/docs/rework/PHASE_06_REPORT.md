# Phase 6 – Four Role RBAC Implementation Report

## Completed work

- Defined dedicated role permission sets and guarded `SUPER_ADMIN` governance in `backend/app/core/roles.py`, `backend/app/api/deps.py`, and `backend/app/api/v1/endpoints/auth.py`.
- Preserved legacy `DIRECTOR`, `ACCOUNTS`, `SALES_EXEC`, `RERA_AGENT`, and `CUSTOMER` records. Added deliberate runtime compatibility for equivalent portal roles while keeping Director and Accounts distinct. See [PHASE_06_PERMISSION_MATRIX.md](PHASE_06_PERMISSION_MATRIX.md).
- Applied server-side ownership controls to customer profiles, member trees, bookings, payments, documents, assigned staff operations, and leader network views. Restricted sponsor lookup; blocked cross-leader tree reads; removed staff access to KYC vault document URLs; redacted operational customer responses.
- Ensured only active verified channel partners can use Leader network and brokerage self-service. A caller cannot assign a booking to an unrelated channel partner.
- Restricted enquiry reassignment to active Staff/Sales Executive users.
- Added/retained audit events for role, verification, partner, and document permission-sensitive updates.
- Preserved backend auth/JWT/password implementation. Frontend portal routes and module permissions were updated in `frontend/src/router.tsx`, `frontend/src/config/modules.ts`, `frontend/src/services/permissionService.ts`, `frontend/src/utils/cleanStorage.ts`, and the login flow. Frontend guards supplement, but do not replace, API authorization.

## Security verification

Direct API tests in `backend/tests/test_security_rules.py` exercise role separation, pending and disabled account behavior, Admin-only governance, SUPER_ADMIN protection, role audit logging, member hierarchy privacy, staff assigned-customer scope, KYC response redaction, legacy Sales Executive scope, site visit cross-staff IDOR, 32 partner/128 buyer cross-leader separation, and brokerage/payment authorization. The existing role/pricing test was updated to model an explicitly assigned channel partner before attributed booking.

Commands run:

- `python -m pytest backend/tests -q` – **22 passed in 44.55s** after updating the existing brokerage test to create the buyer/partner ownership assignment explicitly.
- `python -m compileall -q backend/app backend/tests` – passed after final edits.
- `npm run build` in `frontend/` – passed. Vite reported an existing large JavaScript chunk warning (about 1.95 MB uncompressed / 501 KB gzip).
- `python -m alembic -c backend/alembic.ini heads` – source migration head `a5f7c91d2e44`.

No production database, credential, or real customer record was queried or printed. The API tests use isolated test databases and synthetic fixtures. No browser verification was required for this phase.

## Migration

No Phase 6 schema migration was necessary; changes are runtime policy and query scoping only. The current source Alembic head and rollout note are in [PHASE_06_MIGRATION_REPORT.md](PHASE_06_MIGRATION_REPORT.md).

## Changed files

Backend authorization and ownership changes span `backend/app/core/roles.py`, `backend/app/api/deps.py`, auth, customers, documents, enquiries, financial, land allocation, membership, referrals, referrals tree, site visits, and soil endpoint modules, plus related user/hierarchy services and security tests. Frontend changes span role normalization, portal routing/modules, login, and permission service. The repository also contains changes from earlier phases; this report attributes only the RBAC-related changes to Phase 6.

## Completion status

| Item | Status | Evidence / remaining action |
|---|---|---|
| Four-role mapping and legacy compatibility | Completed | Permission matrix; code mappings preserve stored role names |
| SUPER_ADMIN governance protection and audit | Completed | Direct API security tests |
| Backend API authorization and object ownership | Completed | Endpoint checks and focused IDOR/security test coverage |
| Leader network and Member personal-data boundaries | Completed | 32/128 cross-leader tests and member tree tests |
| Staff operational restrictions | Completed | Assigned-customer, KYC, site visit and legacy Sales Exec tests |
| Additive migration policy | Completed | No schema change needed; no migration created |
| Frontend route/module guards | Completed | Role-based portal mapping and production build |
| Full backend suite after final test adjustment | Completed | 22 passed |
| Final compile check after last edits | Completed | `compileall` passed |
