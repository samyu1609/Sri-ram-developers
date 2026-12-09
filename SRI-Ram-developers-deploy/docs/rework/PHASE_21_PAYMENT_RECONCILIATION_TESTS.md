# Phase 21 - Payment Reconciliation & Refund Tests

**No pytest test below has been executed.** The sandbox had no `fastapi`, `sqlalchemy`, `pytest` or network. The assertions were written and syntax-checked only. Run them before trusting anything in this file. The one thing that WAS run is the standalone PDF renderer check described in section 1b.

## 1. Automated tests added/changed
In `backend/tests/test_security_rules.py` (the existing end-to-end plot payment test, whose refund step used the old one-call refund):
- Direct `PATCH .../verify?status_update=REFUNDED` -> 400 `REFUND_REQUIRES_APPROVAL`; booking total unchanged.
- Refund request: reason < 10 chars -> 422; buyer -> 403; valid -> 201 `PENDING`; duplicate -> 409; request moves no money.
- Decision: Accounts -> 403 (not an approver); approve without approval reference -> 422; **Admin deciding a request they raised -> 403**; approve by a different Admin -> 200 `APPROVED` with `ledger_reference` starting `RFND-`; second decision -> 409.
- Existing assertions kept: paid total 1,620,000.00 after refunding the 180,000 token; exactly one `REFUND` ledger row.
- `GET /financial/refund-requests` -> Accounts 200, buyer 403.
- Audit rows `REFUND_REQUESTED` and `REFUND_APPROVED` exist.
- Database level: `UPDATE`/`DELETE` on `financial_transactions` and `payment_refund_requests` all raise.

In `backend/tests/test_phase20_portfolio.py`: head assertion moved to `d4e5f6a7b8c9` with parent `c3d4e5f6a7b8`.

Run: `pytest backend/tests/test_security_rules.py backend/tests/test_phase20_portfolio.py`.
Risk to watch: the Phase 20 `test_member_*` tests insert `FinancialTransaction` rows (INSERT only, expected fine). Any other test or script that UPDATEs/DELETEs ledger rows will now fail by design.

## 1b. Part 2 tests (receipt after verification) - `backend/tests/test_phase21_receipts.py` (new)
- Pure: `format_inr` Decimal / Indian grouping / half-up rounding; PDF renders for VERIFIED and REFUNDED, refuses PENDING, REJECTED, missing or blank number. **The equivalent standalone check (outside pytest) was run in the build sandbox and passed; a sample page was rendered and viewed.**
- Number allocation: sequential, and a rolled-back allocation is re-used (no gap).
- End to end: submit -> `receipt_number` null, `receipt_available` false, receipt endpoint 409 `RECEIPT_NOT_ISSUED` for buyer, Accounts and Admin, ledger empty; raw SQL cannot write a number onto a pending payment; rejected payment has no number and no receipt; verify -> number `SRC-RCPT-<year>-000001`, ledger row carries the same number, customer notification exists; verifying twice -> 409 and number unchanged; next verified payment gets `...000002` (the rejected one did not consume a number); raw SQL cannot change or clear an issued number; PDF: buyer 200 `application/pdf` with `%PDF-`, attachment and inline dispositions, `no-store`, other customer 403, anonymous 401/403, bad `disposition` 422, exactly two `RECEIPT_DOWNLOAD` audit rows; after an approved refund the payment is `REFUNDED`, keeps its number, and its PDF is still 200.
- Migration: on a legacy-shaped table (NOT NULL receipt) pending/rejected numbers move to `withdrawn_provisional_ref`, verified/refunded untouched, several NULLs allowed by the unique index, the three trigger cases are rejected, status+number together is accepted, downgrade restores numbers and drops the column.
- Changed existing tests: `test_security_rules.py` payment flow asserts no number at submission and a `SRC-RCPT-` number after verification; `test_phase20_portfolio.py` head is now `e5f6a7b8c9d0` (parent `d4e5f6a7b8c9`). `scripts/verify_all_modules.py` was updated the same way (it is a script, not a pytest test, and was not run).

Run: `pytest backend/tests/test_phase21_receipts.py backend/tests/test_security_rules.py backend/tests/test_phase20_portfolio.py`
Things most likely to need a fix on first run: the batch `ALTER` of `payments` on SQLite in the migration test; response shape of the 409 (`error.code`); the `test_security_rules` import of the shared fixture from the new test file; trigger behaviour for the other tests that insert `Payment` rows (the Phase 20 `test_member_*` tests insert `VERIFIED` payments with a receipt, which is allowed).

## 1c. Frontend
Not compiled, not type-checked, not run (no `node_modules`, no network). Run `npm ci && npm run build` and click through: customer portal -> payments (pending row shows "Ref: ..." and no buttons), Accounts -> verify -> Download PDF / Print.

## 2. Not covered by any test
Rejection path of a refund request; frozen-after-decision trigger on a decided row specifically (the final raw `UPDATE` hits both pending and decided rows); atomic rollback when the payment reversal fails mid-approval; concurrent double-approval (row lock is coded, never raced); refund of a payment on a cancelled booking; Decimal rounding edge cases; pagination of `GET /refund-requests`. Part 2 adds: two Accounts users verifying different payments of one booking at the same moment (receipt counter contention), the PostgreSQL upsert in `next_receipt_number`, the PostgreSQL trigger and migration, PDF layout with very long names/references (text wraps; not tested for overflow onto page 2), and non-ASCII (Tamil) names: the built-in PDF font cannot draw Tamil, so a Tamil buyer name would print as blanks/boxes. **Open issue - needs a Unicode font to be bundled.**

## 3. Staging checklist (PostgreSQL)
1. `alembic upgrade head` on a copy of production data; confirm triggers exist; `downgrade -1` then `upgrade head`.
2. As Accounts request a refund; as a different Admin approve; confirm balances, milestones, ledger row and notices.
3. As the requester try to approve (expect 403). As the same Admin raise and self-approve (expect 403).
4. Try `UPDATE`/`DELETE` on `financial_transactions` as the application DB role (expect error).
5. Two Admins approve the same request simultaneously (expect one 200, one 409).
6. Confirm the seed script (`sync_and_seed_enterprise.py`) still runs on a fresh DB; it only INSERTs ledger rows.
7. Part 2: on a copy of production data run `alembic upgrade head`; check `SELECT count(*) FROM payments WHERE status NOT IN ('VERIFIED','REFUNDED') AND receipt_number IS NOT NULL` is 0 and `withdrawn_provisional_ref` holds the old numbers; verify two payments at once from two sessions and confirm consecutive receipt numbers with no duplicate; download a PDF as the buyer, as the assigned staff member and as an unrelated buyer.

## 4. Reconciliation (steps 3-5 of the workflow)
**Not implemented and not tested**: no gateway callback, signature check, or bank-statement matching exists. "Verified" today means an authorised person clicked verify. A screenshot cannot mark a payment paid because the upload path never changes `status`, but nothing checks the UTR against bank evidence either.
