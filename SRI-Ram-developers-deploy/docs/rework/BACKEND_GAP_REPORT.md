# Backend Gap Report

**Status:** Static source/RBAC review and live read-only DB context. No source change or test run during this audit.

## Registered API areas

`backend/app/api/v1/api.py:25-43` registers health, auth, land, land-allocation, stages, financial, referrals, referrals-tree under both `/referrals` and `/network`, membership and compatibility, customers, documents, soil, site-visits, enquiries, employees, audit and construction routers.

| Area | Source / evidence | Gap |
|---|---|---|
| Auth/users | `endpoints/auth.py`, `services/user_service.py`, `core/security.py`, `api/deps.py` | Register is public and assigns CUSTOMER; login returns JWT. No password-reset endpoint, rate-limit/lockout, refresh route or revocation mechanism found. Frontend additionally has a local login fallback. |
| RBAC | `core/roles.py`, `api/deps.py` | Roles are normalized. `require_permissions` accepts a match from either DB permission links or static role map; a DB permission removal may be overridden by a static grant. Full role-by-endpoint tests absent. |
| Role changes | `endpoints/auth.py` | Admin-only role mutation; SUPER_ADMIN assignment constrained to SUPER_ADMIN actor; LEADER assignment needs active verified ChannelPartner. Live role table has mixed-case duplicate names; canonical uppercase lookups may not match duplicate lowercase rows. |
| Buyer intake/KYC | `endpoints/customers.py`, `membership.py`, `membership_compat.py`, schemas and models | Buyer create/own profile/admin KYC review exist. Staff filters reference `assigned_staff_id`, which live DB lacks. Registration, approval and password setup/reset are not end-to-end verified. |
| Referral/hierarchy | `endpoints/referrals.py`, `referrals_tree.py`, `customer_hierarchy_service.py` | Direct partner and single-sale brokerage routes coexist with visual tree, sponsor-check and member lookup routes. Same tree router mounted under two prefixes. Sponsor lookup can return person name/phone; privacy scope needs review. Sponsor columns/tables remain despite disabled payout policy. |
| Finance/stages | `endpoints/financial.py`, `stages.py`, `services/booking_service.py`, financial/stage models | Decimal/Numeric ledgers, payment verify and booking locks exist. Live stage rules: 42 rows, all `is_rule_enabled=False`. Joining-fee/multi-level entitlement stays disabled. Full idempotency, refunds, concurrency and audit completeness were not tested. |
| Land/bookings | `endpoints/land.py`, `land_allocation.py`, land/booking models | Active-per-plot partial unique index exists. Status endpoint row-locks booking/plot and requires balance zero plus deed/patta before REGISTERED. Confirm strict allowed transitions: request schema accepts status input and endpoint logic should reject all illegal jumps. Live bookings=0. |
| Documents | `endpoints/documents.py`, `models/document_record.py` | Public approvals filter public+verified records; KYC is intended private and staff scope uses assigned buyers. File storage, content/type/size checks, signed URL protection and access logging not verified. |
| CRM/site visits | `endpoints/enquiries.py`, `site_visits.py`, `employees.py` | Public enquiry and staff assignment endpoints exist. Staff customer query depends on missing live buyer assignment column. Cross-customer/site-visit endpoint matrix not complete. |
| Construction | `endpoints/construction.py`, construction model/schemas | Backoffice project, stage, milestone, expense and progress APIs exist. No live construction project rows; 11-step requirement not proven in DB or browser. |
| Audit/health | `endpoints/audit.py`, audit service and `health.py` | Routes exist. Sensitive-change audit coverage, hash/token redaction and generic 500 disclosure not fully checked. |

## Security and correctness findings

1. **Runtime schema incompatibility:** `BuyerProfile.assigned_staff_id` is used by current endpoints but missing live. Affected staff customer/site-visit/booking/document paths may raise SQL errors.
2. **Migration state/data risk:** actual schema includes structures beyond current migration revision. `7b3c9e1a4f20` has been changed to additive, existence-checked DDL. SQLite regression coverage verifies legacy rows survive. PostgreSQL clone/restore and production schema reconciliation are still pending; do not infer production readiness from the SQLite test.
3. **Permission divergence:** backend static roles, DB role_permissions and frontend matrix differ. `require_permissions` grants static OR DB permission. Remove ambiguity and test API authorization.
4. **Legacy tree/business conflict:** visual tree/sponsor data remains while legal docs prohibit activating multi-level scheme/payout. Keep data and access limited; no new binary enrollment or payouts without approval.
5. **Recovery/token lifecycle:** JWT has expiry claims; no blacklist/revocation or reset endpoint found. Frontend logout clears browser storage but does not revoke issued token.
6. **Sensitive KYC:** models contain identity/bank fields. Review data minimization, at-rest protection, audit, logging redaction, retention, and private file delivery. No actual values were read or reported.
7. **Input/upload controls:** schemas/custom exceptions exist, but no complete malformed input, injection, throttling, file upload or 500-message audit was performed.

## Recommendations (not applied)

- Reconcile live DB to ORM/migrations on a clone before changing endpoint code.
- Build an endpoint × role × ownership test matrix; test cross-user, cross-Leader, cross-staff, document and financial IDORs.
- Remove local fallback authentication and implement reset/revocation controls.
- Review sponsor/tree endpoint data return and intended scope against approved business rules.
- Enforce monotonic booking transitions, payment idempotency and immutable audit evidence.
- Verify object-storage download authorization and upload validation.
