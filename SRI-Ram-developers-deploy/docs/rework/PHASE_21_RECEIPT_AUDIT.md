# Phase 21 - Receipt & Audit Review

Review of the code as found, plus what Part 1 changed. Findings below were read from source; none were exercised at runtime.

## 1. Receipt numbering - FIXED in Part 2 (untested here)
Original finding: `POST /financial/payments` stored `SRC-RCPT-<year>-<8 random hex>` in `payments.receipt_number` (NOT NULL UNIQUE) at submission, so unverified and later-rejected payments carried a receipt-style number, and random numbers could not be audited for gaps.

Now:
- Submission stores no number (`receipt_number = null`, API field `receipt_available = false`); the customer sees their own bank/UPI reference.
- Verification allocates `SRC-RCPT-<year>-<6 digits>` from a locked per-year counter in the same transaction as the balance update and the ledger row. A rolled-back verification does not consume a number. Rejected payments never get one.
- Triggers: a number can only exist on a VERIFIED/REFUNDED payment and can never change.
- Migration `e5f6a7b8c9d0` made the column nullable and moved numbers that had been handed out early on unverified payments into `withdrawn_provisional_ref` (kept for audit, never shown). Verified/refunded numbers were not touched.
- Residual: the migration changes what a customer saw earlier. A customer who noted a provisional number from a PENDING payment will no longer find it on any receipt. Tell support before release.
- Residual: gapless-ness depends on the counter row being updated inside the verification transaction; it is not a cryptographic guarantee, and a superuser can edit the counter.

## 2. Receipt PDF / print - built in Part 2 (endpoint not run here)
`GET /financial/payments/{id}/receipt` (see FINANCE_WORKFLOW 2b). The renderer was executed standalone: Indian digit grouping, HTML-escaping of names, refusal of PENDING/REJECTED/no-number input, and a REFUNDED variant were checked, and a sample page was rendered and inspected. Not checked: the endpoint's access rules, headers and audit write at runtime; the frontend download/print flow in a browser (the frontend was not compiled or type-checked - no node_modules in the sandbox).
The old client-side HTML receipt (`receiptExport.ts`) still exists for the in-page preview and WhatsApp text; the official document is the server PDF. Both are now only offered for issued receipts.

## 3. Ledger
- `financial_transactions` rows are written only on `VERIFIED` (`TOKEN_RECEIPT`/`MILESTONE_RECEIPT`) and `REFUNDED` (`REFUND`), in the same transaction as the balance update, each with `booking_paid_after` and `booking_balance_after` snapshots.
- **Part 1:** UPDATE/DELETE are now rejected by database triggers. Corrections must be new rows. No "ADJUSTMENT" writer exists yet.
- A verified `Payment` row itself is still mutable by the application (for example `notes`, and `status` -> `REFUNDED`). Only the ledger is frozen.
- Not hash-chained; no verify-integrity button.

## 4. Audit trail
Events written: `PAYMENT_SUBMIT`, `PAYMENT_VERIFY`, `PAYMENT_REJECTED`, `PAYMENT_REFUNDED` (now only via approval), `UPDATE` on `plot_bookings` with before/after balances, and new `REFUND_REQUESTED`, `REFUND_APPROVED`, `REFUND_REJECTED` (reason, amount, approval reference, ledger reference, IP). `audit_logs` itself was not reviewed for tamper protection in this phase.
New in Part 2: `RECEIPT_DOWNLOAD` (receipt number, disposition, IP). `PAYMENT_SUBMIT` now records the bank/UPI reference instead of a receipt number. Known gap: `PAYMENT_SUBMIT`/`VERIFY` still do not record IP address.

## 5. Sensitive data
Payment responses expose `transaction_reference`, `payment_method`, `amount`; bank name/branch are stored but not in `PaymentResponse`. No gateway secret, bank account credential or card data is stored or returned by Phase 21 code.

## 6. Verdict
Refund approval, ledger immutability, receipt-after-verification and receipt PDF: implemented, **not executed under pytest here**. Gateway reconciliation, bank-statement matching, showing company bank details, partial refunds/adjustments, post-sale payments, brokerage eligibility: **open**. Do not describe the Phase 21 finance workflow as complete.
