# Phase 20 - Data Ownership Tests

File: `backend/tests/test_phase20_portfolio.py`. Run: `python -m pytest backend/tests/test_phase20_portfolio.py -q`.
Result in the build sandbox (SQLite, real FastAPI app, real tokens): **27 passed**.

## 1. Leader ownership
| Test | Proves |
|---|---|
| `test_leader_sees_only_own_customers_with_accurate_counts` | list and counts contain only own records; REJECTED frees no slot count |
| `test_foreign_and_unknown_customer_ids_are_indistinguishable_404` | foreign id and random id give identical 404 |
| `test_leader_cannot_widen_scope_with_query_parameters` | `leader_id` params ignored |
| `test_leader_cannot_reassign_or_manage_leaders` | reassign, create Leader, admin lists all 403/404/405 |
| `test_leader_and_member_portfolio_routes_are_read_only_and_not_a_tree` | GET-only; no downline/sponsor/commission paths or columns |
| `test_suspended_leader_loses_portfolio_access` | 403 after suspension |
| `test_leader_responses_carry_no_sensitive_data` | no Aadhaar/PAN/bank/IFSC/address/DOB/token/file_url/amounts in Leader responses |
| `test_no_store_headers_on_personal_data` | `Cache-Control: no-store` |

## 2. Pagination, 128, search
`test_128_customers_paginate_without_unbounded_load` (100 + 28, no gaps or duplicates, page_size 101 rejected), `test_search_filters` (Member ID, name, mobile digits, status, KYC, date range, wildcard escape, bad range 422).

## 3. Detail
`test_leader_detail_shows_progress_and_activity_but_no_amounts`, `test_enquiries_match_only_verified_contacts`.

## 4. Member
`test_member_sees_only_own_records_and_assigned_leader`, `test_member_cannot_reach_leader_or_admin_views`, `test_leader_and_staff_cannot_use_member_endpoints`, `test_member_without_registration_record_still_safe`.

## 5. Admin
`test_admin_sees_all_32_leaders_with_accurate_counts_and_pagination`, `test_admin_expands_leader_and_searches_across_leaders`.

## 6. Reassignment and ledger
`test_reassignment_moves_ownership_and_writes_ledger_audit_and_notices`, `test_reassignment_validation_rules`, `test_reassignment_respects_target_capacity_of_128`, `test_reassignment_requires_admin_permission`, `test_ledger_is_append_only_at_database_and_api_level`.

## 7. Exports and migration
`test_admin_exports_csv_xlsx_pdf_masked_and_audited`, `test_leader_export_is_own_rows_only`, `test_export_permission_and_size_cap`, `test_alembic_has_single_head_at_phase20` (head `c3d4e5f6a7b8`).

## 8. NOT run - do on staging (PostgreSQL)
1. `alembic upgrade head`; confirm `customer_reassignments` and trigger `trg_customer_reassignments_guard` exist; `UPDATE`/`DELETE` on it must raise.
2. Concurrency: two simultaneous reassignments into a Leader holding 127 live customers; exactly one must succeed.
3. Load: 1000+ customers, 32 Leaders; check list/export latency and query plans (index `ix_member_reg_leader_created`).
4. `alembic downgrade -1` then upgrade again.

## 8b. Manual UI checks for Part 2 (not yet run; do after `npm ci && npm run build`)
1. Leader A signed in: `/leader/portfolio` shows only A's customers; capacity bar equals the API `counts`. Paste a Leader B customer id into `/api/v1/leader/portfolio/customers/<id>` in the browser: 404, same as a random id.
2. Leader: no Reassign button anywhere; Export buttons only if `portfolio:export_own` is in the session.
3. Member: `/member/my-leader` shows own Leader (masked mobile). Network tab shows no request containing a user/member id. `/admin/portfolio` and `/leader/portfolio` open Access Denied.
4. Director: `/admin/portfolio` is blocked.
5. Admin: 32 Leaders listed, counts match `/admin/portfolio/summary`; expand a Leader, page through customers; search a Member ID of another Leader on the search tab.
6. Reassign: Submit stays disabled until target, reason >= 10, reference >= 3 and the checkbox are set. Full Leader and the current Leader cannot be selected. After success the ledger tab shows the new row and both Leaders' counts change. Try a full target via API: error appears in the dialog.
7. Export CSV/Excel/PDF: mobile/e-mail masked, audit log row `PORTFOLIO_EXPORTED` written.
8. Switch to Tamil and Hindi: no English left on the three screens except data values.
9. Keyboard: expand arrow, dialog (Esc closes when not busy), tabs usable without a mouse.

## 8c. Re-run required after the permission-dependency change
Run `pytest backend/tests/test_phase20_portfolio.py` (all 27 must pass). Particular attention: `test_leader_and_member_portfolio_routes_are_read_only_and_not_a_tree`, `test_member_cannot_reach_leader_or_admin_views`, `test_leader_and_staff_cannot_use_member_endpoints`, `test_suspended_leader_loses_portfolio_access`.

## 9. Known failing tests outside Phase 20
Fail identically on the original uploaded zip: `test_phase17_auth_api.py` (5 tests, `MeResponse.profile` pydantic validation) and `test_security_rules.py::test_rbac_plot_pricing_and_brokerage_restricted`. Not investigated or fixed.
