# Phase 10 – Financial, Land and Property Management

## Audit and implementation

- Existing payment intake records receipt number, bank/UPI transaction reference, method, amount, booking, buyer, status and payment date. `payments.transaction_reference` and `payments.receipt_number` are database unique constraints. Duplicate references are also rejected before insert. Accounts/Admin verification updates the booking balance and milestone ledger in one transaction; rejected or refunded states are auditable.
- Verified receipts create immutable `financial_transactions` rows with a globally unique ledger reference, amount, status, payment/booking/milestone foreign keys and `created_at`. Source is available through the linked payment (method, transaction reference and payer); beneficiary/property context is available through booking and buyer relationships. Approval history is recorded in `audit_logs` for submit, verify, reject and refund events. No existing transaction rows or financial relationships were rewritten.
- Payment receipts are represented by persisted unique receipt numbers and are available through the payment and booking summary APIs. Refunds require a previously verified payment and create a separate unique ledger entry; the original receipt remains intact.
- Land inventory has unique project/plot numbering, persisted availability state and sale price. Booking operations use row locking/compare-and-set and `uq_active_booking_per_plot`, an active-booking partial unique index, so only one active booking can exist per plot. Booking state and plot state changes are audited.
- Construction requests already track inspection, estimates, approval, agreement, milestones, expenses, progress, completion and handover. Added audit entries for milestone creation/update, expense creation and progress logs, and reject progress logs that point to another project's milestone.

## Financial formulas and compliance

The current booking milestone service defines a 10% token, 30% agreement cumulative milestone and 70% development/registration milestone. This formula was left unchanged. No PDF was present in the checkout (`rg --files` found no PDF), so independent reconciliation against the supplied PDF tables could not be completed. The report does not certify those percentages as legally or financially approved. No joining-fee commission, guaranteed earnings or automatic land entitlement was enabled.

## Verification

- Focused test: `python -m pytest backend/tests/test_security_rules.py::test_payment_milestone_balances_and_overpayment_rejected -q` — **1 passed**. The suite fixture creates an isolated temporary SQLite test database and removes it afterwards. It now checks duplicate transaction-reference rejection, verified payment reconciliation, refund balance reversal and a single refund ledger row.
- Existing concurrent plot-booking test in `backend/tests/test_security_rules.py` already exercises two simultaneous buyers in an isolated test database and asserts a single winner (**201/409**) and one active booking.
- No live production database was connected or modified. The migration head and deployed schema were not applied/inspected in this phase.

## Completion

| Area | Status | Notes |
|---|---|---|
| Payment submission, verification, receipt and refund | Completed | Existing backend lifecycle retained; isolated payment/refund checks pass. |
| Unique transaction references and audit history | Completed | Database uniqueness plus approval actions in the audit log. |
| Plot inventory and double-booking prevention | Completed | Existing atomic booking guard verified by isolated concurrency test. |
| Construction tracking and audit history | Completed | Added audit coverage and cross-project milestone validation. |
| PDF financial table reconciliation | Pending | Source PDF not present in repository; no formula was changed. |
| Live production database verification | Pending | Intentionally not connected or mutated. |
