# Phase 18 — Leader ID generation: design and tests

## 1. Format and rules

| ID | Format | Example (format only) |
|---|---|---|
| Login ID | `SL-YYYYMM-NNN` | `SL-202612-001` |
| Reference ID | `SM-YYYYMM-NNN` | `SM-202612-001` |

* `YYYYMM` is taken from the **server clock** in `Asia/Kolkata` (`LEADER_ID_TIMEZONE`). Clients cannot supply it. A UTC instant after 00:00 IST on the 1st belongs to the new IST month.
* `NNN` is sequential within the month, zero-padded to 3 digits, starts at 001 each month, and widens past 999 (`SL-202612-1000`) rather than wrapping or failing.
* Login ID and Reference ID of one Leader share the same `NNN`.
* IDs are never reused after suspension, rejection or attempted deletion. They cannot be edited by anyone: API schemas use `extra="forbid"` (a payload containing `login_id` etc. gets 422), and DB triggers reject changes.
* A creation that **rolls back** also rolls back its counter increment, so that unissued number is handed out again. Nothing committed or shown ever has its number reused.

## 2. How duplicates are prevented

1. **Atomic counter.** `allocate_leader_ids` runs one `INSERT … ON CONFLICT (period) DO UPDATE SET last_value = last_value + 1 RETURNING last_value` on `leader_id_counters` inside the create transaction. The row lock is held until commit, so simultaneous creates are serialised.
2. **Unique constraints** on `leader_accounts.login_id`, `reference_id`, and `(id_period, id_seq)`.
3. **Triggers:** accounts/counters cannot be deleted; IDs, period, seq and `user_id` immutable; counter monotonic.
4. Allocation is called as late as possible in the transaction to keep the lock short.
5. Supported dialects: PostgreSQL and SQLite; any other raises, rather than risk a non-atomic fallback.

## 3. Automated tests (run: `python -m pytest backend/tests/test_phase18_id_generation.py -q`)

| # | Test | Proves |
|---|---|---|
| 1 | `test_format_and_shared_number` | format, shared NNN |
| 2 | `test_example_format_from_brief` | `SL-202612-001` / `SM-202612-001` |
| 3 | `test_sequential_within_month` | 001, 002, 003… |
| 4 | `test_yyyymm_comes_from_server_clock_not_client` | client cannot influence period |
| 5 | `test_month_rollover_uses_business_calendar_and_restarts_per_month` | restart at 001 per month |
| 6 | `test_utc_instant_after_ist_midnight_belongs_to_new_ist_month` | IST boundary |
| 7 | `test_concurrent_service_creations_never_duplicate` | 32 threads released together → 32 unique, contiguous 1–32, counter = 32 |
| 8 | `test_concurrent_api_creations_never_duplicate` | 12 simultaneous HTTP creates → 12×201, unique |
| 9 | `test_unique_constraints_reject_duplicates_at_database_level` | DB rejects duplicate IDs |
| 10 | `test_generated_ids_are_immutable_in_the_database` | trigger blocks ID updates |
| 11 | `test_accounts_and_counters_cannot_be_deleted_or_rewound` | no delete, no rewind |
| 12 | `test_ids_not_reused_after_suspension_rejection_or_failed_delete` | no reuse |
| 13 | `test_failed_creation_does_not_burn_or_duplicate_a_number` | rollback leaves no gap/dup |
| 14 | `test_number_widens_beyond_999_without_failing` | 4-digit rollover |
| 15 | `test_allocator_requires_supported_dialect` | unsupported DB refused |
| 16 | `test_demo_seed_creates_exactly_32_clearly_synthetic_leaders` | 32, marked synthetic |
| 17 | `test_demo_seed_is_refused_by_default_and_in_production` | seed guard |

Related files: `test_phase18_leader_management.py` (activation, edit rules, status machine, register, export, audit, log hygiene, throttling) and `test_phase18_migration.py` (additive, guarded, reversible).

## 4. Results recorded on this build

| Run | Result |
|---|---|
| Phase 18 files (`test_phase18_id_generation`, `test_phase18_leader_management`, `test_phase18_migration`) | **35 passed** |
| Full backend suite (`pytest backend/tests`) | **157 passed, 6 failed** |
| Frontend `tsc` + `vite build` | pass |

The 6 failures are `test_each_portal_login_by_email_returns_matching_portal_and_dashboard` (4 portals), `test_refresh_rotates_and_replay_of_old_token_revokes_the_session` and `test_security_rules.py::test_rbac_plot_pricing_and_brokerage_restricted`. They are reported as already failing in the Phase 17 baseline (the `/me` profile-validation problem) and were not touched in Phase 18; this was not re-verified against a clean Phase 17 checkout in the final run.

## 5. What these tests do **not** prove

* They ran on **SQLite** (file DB, real FastAPI app, threads). SQLite serialises writers, so the concurrency tests prove correct logic and constraints but not PostgreSQL row-lock behaviour under real multi-connection load.
* The PostgreSQL trigger SQL in `leader_guards.py` has not been executed anywhere.
* No browser/UI automation exists.

## 6. Staging checklist (PostgreSQL) — required before production

1. `alembic upgrade head` on a copy of staging; confirm `a1b2c3d4e5f6` applies and `\d leader_accounts` shows the unique constraints and four triggers (`trg_leader_*`).
2. As DB owner run: `DELETE FROM leader_accounts;` → must fail. `UPDATE leader_accounts SET login_id='X' WHERE true;` → must fail. `UPDATE leader_id_counters SET last_value = 0;` → must fail.
3. Concurrency: from 2+ app workers (or a script with 50 parallel connections) call `POST /api/v1/admin/leaders` 100× simultaneously with distinct valid payloads. Expect 100×201, then:
   `SELECT count(*), count(DISTINCT login_id), count(DISTINCT reference_id), max(id_seq) FROM leader_accounts WHERE id_period='<YYYYMM>';` → all four equal 100.
4. Kill the app mid-create several times; confirm no duplicate and no unique violation reaches the user as a 500.
5. Month boundary: with the server clock set to 23:59 IST on the last day of a month and 00:01 on the 1st, create one Leader each; confirm periods differ and the new month starts at `001`.
6. Downgrade/upgrade is destructive for counters — do **not** run on a database with production Leaders.

## 7. Manual UI checklist (not yet performed)

- [ ] Create Leader → toast shows the new `SL-` / `SM-` IDs; fields for IDs are not editable anywhere.
- [ ] Verify KYC → *Send activation link* enabled → status Pending Verification; no link/password visible to Admin.
- [ ] Open the e-mailed link: token disappears from the address bar; set a password; Leader appears Active; link then fails when reused.
- [ ] Suspend (reason required) → Leader cannot sign in; Reactivate → can.
- [ ] Register: search, each filter, sort, pagination, CSV export opens in Excel with no formula execution and masked PAN.
- [ ] Switch language to Tamil and Hindi; new screens show translated text.
- [ ] Demo seed banner appears only in the QA environment; demo rows show *SYNTHETIC DEMO*.
