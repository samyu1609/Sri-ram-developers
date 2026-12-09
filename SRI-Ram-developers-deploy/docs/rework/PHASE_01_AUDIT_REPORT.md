# Phase 1 — Existing Project & Database Audit

**Audit date:** 2026-12-04  
**Mode:** read-only source and database inspection. No source, migrations, seed data, production records or schema were changed. The five requested Markdown reports are the only intended outputs.

## Executive result

**Overall: PARTIAL.** A React/FastAPI property ERP exists, but the live PostgreSQL schema is not aligned with checked-in Alembic history or current ORM models. Live `alembic_version` is `250a51d4ed8d`; the current checked-in head is `a5f7c91d2e44`. Physical tables include later ERP and legacy structures. Migration `7b3c9e1a4f20` drops and recreates numerous business tables. Do not run the pending migrations on this database until a data-preserving reconciliation and clone restore test are approved.

A read-only PostgreSQL transaction inspected schema metadata, aggregate counts, duplicate-key group counts and foreign-key orphan counts only. No credential, token, username, contact, KYC value, or customer row content was selected or printed.

## Highest-priority findings

| ID / severity | Finding and evidence | Recommended correction |
|---|---|---|
| DB-01 / Critical | Live revision is initial (`250a51d4ed8d`), yet the physical schema has 37 tables, including later ERP tables. `backend/alembic/versions/7b3c9e1a4f20_rera_compliant_estate_erp.py:27-48` drops/recreates business tables. This migration is not recorded as applied. | Freeze migration on the live DB. Clone, backup and restore first; write a reviewed data-preserving reconciliation migration. |
| DB-02 / High | Current ORM expects `buyer_profiles.assigned_staff_id` (`backend/app/models/membership.py:53-56`), absent live. Current code/migration expects `id_sequences`, absent live. | Treat staff-scoped customer endpoints and ID creation as incompatible until a reviewed migration is applied. |
| AUTH-01 / Critical | `frontend/src/services/authService.ts:27-55,142-260` has local configured portal account and local credential authentication branches. `ForgotPasswordModal.tsx:14-23,38-59` claims a reset token was sent after a timeout; backend `auth.py` has no reset endpoint. Credential literals intentionally omitted. | Make backend authentication the only login path; implement a real, rate-limited reset flow or remove false delivery claims. |
| RBAC-01 / High | Frontend RoleGuard is only a UI gate (`frontend/src/routes/RoleGuard.tsx:16-51`); frontend permission rights differ from backend (`frontend/src/services/permissionService.ts` vs `backend/app/core/roles.py`). | Reconcile the permission matrix and test every protected endpoint independently of the UI. |
| WEB-01 / High | Vite started at `http://127.0.0.1:5174/`, but Computer Use stopped at Chrome URL validation before it could navigate. No app screenshot, console or network trace. | Retry with a dedicated, uniquely selected Chrome window and record the requested journeys. |
| BIZ-01 / High | `CLIENT_REQUIREMENTS.md` and extracted PDF text include binary/referral/financial program claims; `LEGAL_AND_BUSINESS_CLARIFICATIONS.md` says multi-level/joining-fee rules are disabled pending approval. The original PDF is absent; only extracted text exists. | Keep financial rules disabled; obtain written business/legal reconciliation before implementation or claims. |
| WEB-02 / High | `frontend/src/router.tsx:101-115,239-253` has no Gallery, property-detail, Privacy Policy or Terms route. Portal route coverage is partial. | Supply approved legal text and authentic property/gallery assets, then complete routes and workflows. |
| PLANET-01 / Medium | Intro code exists; reduced motion skips the scene (`PlanetIntro.tsx:302-305`); WebGL renderer construction around `:352` has no explicit fallback branch. Browser animation not verified. | Verify WebGL/context-loss fallback, audio, replay, Earth/company reveal and cleanup in browser. |

## Business hierarchy and live data

- `CLIENT_REQUIREMENTS.md` describes 1:2 placement and 32 × 128; the legal clarification disables multi-level payout/joining-fee rules. `SCHEME_RULES_FROM_SOURCE_DOCUMENTS.md` requires `is_rule_enabled = FALSE` pending approval.
- `backend/tests/test_security_rules.py`’s 32 × 128 population is an isolated test fixture of 32 channel partners and 4,096 directly assigned buyer profiles. It is **not** evidence of a binary production hierarchy or production onboarding.
- Live aggregate counts: 5 users, 0 channel partners, 0 buyer profiles, 1 membership, 7 member applications, 1 hierarchy relationship, 1 member-stage row, 0 land allocations, 0 plot bookings, 7 payments, 7 financial transactions, 0 commission rows, 0 brokerage rows, 0 construction projects, 7 enquiries and 0 employees.
- All five users are active and unverified by the database flag. Role assignments include mixed-case duplicates such as `admin`/`ADMIN`, `customer`/`CUSTOMER`, `member`/`MEMBER`.

## Deliverables

- [Frontend gaps](FRONTEND_GAP_REPORT.md)
- [Backend gaps](BACKEND_GAP_REPORT.md)
- [Database gaps](DATABASE_GAP_REPORT.md)
- [Phase status](PHASE_STATUS.md)

## Completed / Partial / Pending

| Status | Objective | Evidence / boundary |
|---|---|---|
| Completed | Static source/document audit, live PostgreSQL schema metadata and safe aggregate checks, requested reports. | Read-only; no source/database changes. |
| Partial | Implementation, permissions, data integrity and migration review. | Findings documented; no mutation, full API test matrix, backup/restore or stress test performed. |
| Pending | Chrome homepage, intro, login and role portal screenshots/console/network checks. | Browser control stopped before opening the local site. |
| Pending | Production migration/release readiness. | Schema/history mismatch and destructive migration risks. |
| Pending | Validate company/legal claims against source PDF. | Original PDF and legal approval are absent. |

**Phase 1 ends here. No Phase 2 implementation was started.**
