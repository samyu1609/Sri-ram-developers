# Phase 20 - Leader Customer Portfolio & Admin Master View (Part 1: backend)

Status: backend implemented and tested on SQLite (27 new tests pass). **Frontend not built. PostgreSQL not run.**

## 1. Business model
Customer ownership / service assignment, not a tree. `member_registrations.leader_account_id` is the single owner.
No parent/child between Leaders, no commission, no reward. Leader portfolio routes are GET-only (tested).

## 2. Endpoints
| Prefix | Who | Routes |
|---|---|---|
| `/leader/portfolio` | LEADER (ACTIVE account) | `me`, `customers`, `customers/{id}`, `export` |
| `/member/portfolio` | MEMBER | `profile`, `bookings`, `transactions`, `receipts`, `documents`, `service-requests` |
| `/admin/portfolio` | ADMIN/SUPER_ADMIN + `portfolio:*` | `summary`, `leaders`, `leaders/{id}/customers`, `customers`, `customers/{id}`, `customers/{id}/reassign`, `customers/{id}/reassignments`, `reassignments`, `export` |

Lists: `page_size` max 100, `meta.total` and `total_pages` from COUNT queries. Filters: `q` (Member ID, name, mobile digits), `status`, `kyc_status`, `registered_from/to`. LIKE wildcards are escaped.

## 3. Authorization
- Leader scope is derived from the token (`owned_query`). Client `leader_id` params are ignored.
- Foreign and unknown customer IDs return the identical 404 body.
- Member endpoints accept no user/member id.
- Suspended or inactive Leader gets 403.
- Every Leader endpoint requires role LEADER **and** `portfolio:read_own`; every Member endpoint requires role MEMBER **and** `portfolio:read_self` (same codes the UI `PermissionGate` checks). Added after the Phase 20 audit; the change was syntax-checked only (`py_compile`), the pytest suite was NOT re-run in the build sandbox (no fastapi/pytest) - run it before release.
- Permissions added: ADMIN `portfolio:read_all/reassign/export`; LEADER `read_own/export_own`; MEMBER `read_self`. SUPER_ADMIN has `*`.

## 4. Reassignment
Admin only. Requires reason (10+ chars) and `approval_reference`. Target must be ACTIVE and below 128 live records. Only DRAFT/PENDING/APPROVED records move. Customer row is locked (`FOR UPDATE`), then target Leader row.
Writes in one transaction: ownership change, `customer_reassignments` row, `audit_logs` entry, notifications to old Leader, new Leader and member.
Ledger is append-only through SQLite/PostgreSQL triggers (UPDATE and DELETE abort). It is **not hash-chained**.

## 5. Privacy
Leader sees masked mobile/e-mail, city/state, status, onboarding steps, and activity lists (no amounts, no addresses, no identity/bank data, no file locations). Admin portfolio views are masked too; Admin booking detail adds amounts. Exports are always masked.

## 6. Exports
CSV (UTF-8 BOM), XLSX, PDF. Cap 10,000 rows (PDF 2,000), over-cap returns 422. Formula-injection neutralised. Each successful export writes `PORTFOLIO_EXPORTED` to the audit log. Needs `openpyxl` and `reportlab` (added to requirements.txt). PDF uses a built-in font, so Tamil names will not render in PDF.

## 7. Design decisions and limits
1. KYC status is derived from the registration decision (PENDING / UNDER_REVIEW / VERIFIED / REJECTED), plus `buyer_kyc_status` from `buyer_profiles` in detail.
2. Enquiries and site visits are linked by phone/e-mail the customer verified by OTP, because enquiries carry no user id.
3. Reassignment does not change legacy `plot_bookings.channel_partner_id` or brokerage rows.
4. `audit_logs` has no DB immutability trigger (only the new ledger does).
5. Capacity race protection relies on row locks, which SQLite ignores. Untested on PostgreSQL.
6. Pre-existing failures, identical in the original zip: `test_phase17_auth_api` (5, pydantic `MeResponse`), `test_security_rules::test_rbac_plot_pricing_and_brokerage_restricted`.

## 8. Part 2 - frontend (written; NOT compiled or run)

### Screens and routes
| Role | Route | File |
|---|---|---|
| Leader | `/leader/portfolio` | `pages/leader/LeaderPortfolioPage.tsx` |
| Member | `/member/my-leader`, `/member/my-records` | `pages/member/MemberPortfolioPages.tsx` |
| Admin | `/admin/portfolio` | `pages/admin/portfolio/AdminPortfolioPage.tsx` |

Shared: `components/portfolio/PortfolioParts.tsx` (badges, capacity bar, filters, export buttons, detail panel), `components/portfolio/ReassignDialog.tsx`, `services/portfolioService.ts` (API client), `routes/PermissionGate.tsx`.

- **Leader**: capacity bar (n / 128), KPIs, filters (Member ID / name / mobile digits, status, KYC, registration date range), paginated table (page size max 100, 100 only on request), detail drawer (onboarding steps, enquiries, site visits, bookings, service requests, no amounts), CSV/Excel/PDF buttons shown only with `portfolio:export_own`. No reassign, no Leader-creation control exists.
- **Member**: "My Leader" (name, reference, masked mobile + own profile). "My Records" tabs: bookings, transactions, receipts, documents (metadata only, no download), service requests. No call sends a member or user id.
- **Admin**: KPI strip from `/summary`; tab 1 Leaders table with expandable rows (each expansion lazily loads that Leader's customers, own filters, own pagination, own export); tab 2 cross-Leader search with Leader filter; tab 3 reassignment ledger. Customer drawer shows amounts and the customer's reassignment history. Reassign dialog: search active Leaders, full or same Leader disabled, reason 10-1000 chars, approval reference 3-60 chars, acknowledgement checkbox, server error shown inline. Buttons appear only with `portfolio:reassign` / `portfolio:export` from the session; the API still decides.
- **Route guards**: existing `RoleGuard` (portal + role) plus new `PermissionGate` per route (`portfolio:read_all`, `portfolio:read_own`, `portfolio:read_self`). UX only; the backend is the boundary. Director cannot reach `/admin/portfolio` (ScopeGate segment list unchanged, and the role has no `portfolio:*` permission).
- **Sidebar**: new modules `portfolio`, `myLeader`, `myRecords` in `config/modules.ts`.
- **Languages**: 172 new `portal.pf.*` / module / title rows in English, Tamil and Hindi appended to `i18n/portalMessages.ts`.

### What was verified in this build environment
- TypeScript syntax parse of all new/edited files: OK.
- `scripts/check-translation-parity.mjs`: 0 missing `portal.pf.*` keys. The script still reports 111 missing `portal.dash.*` keys; the original uploaded zip reports the same 111, so they are older and not caused by this phase.

### NOT verified (the sandbox had no network, so `react`, `typescript` and `vite` were not installed)
- `npm run build` / `tsc` type-check: **not run**. Run it first; expect to fix a few type errors.
- No browser run, no screenshots, no accessibility pass beyond the roles/labels written in the code.
- The Tamil and Hindi wording was written by Claude, not reviewed by a native speaker.

### Not built
- **Ledger hash chain and a "verify" button.** The ledger is append-only through database triggers (see section 4). It is not hash-chained, so there is nothing to verify and no verify button was added.
- Reassignment target picker lists at most 20 Leaders per search.
- PostgreSQL migration run, advisory-lock/concurrency test and the 1000+ customer load test remain staging tasks (see `PHASE_20_DATA_OWNERSHIP_TESTS.md` section 8).
- `/member/network` and `/admin/team` (older Network Browser) were not changed; confirm on staging that a Member there sees only their own node, because the Phase 20 rule is "no other members, no tree".
