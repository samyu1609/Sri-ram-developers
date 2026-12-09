# Phase 21 - Property Transaction & Finance Workflow (PARTIAL: Parts 1 and 2)

Status: **two slices are built**: (Part 1) approval-gated refunds and a database-enforced append-only ledger; (Part 2) receipts issued only after verification, plus a server-side receipt PDF / print.
The full 10-step payment workflow is still NOT complete (no gateway, no bank reconciliation). Section 3 lists exactly what is and is not done.
Backend code was syntax-checked (`py_compile`) but **no pytest test was executed** in the build sandbox (no fastapi / sqlalchemy / pytest, no network). The only code that was actually run is the pure PDF renderer (`receipt_pdf.py`), standalone.

## 1. Ground rules kept
No joining-fee commission, binary/stage payout, guaranteed income, automatic 35/65 deduction or return promise was added. All amounts are `Decimal`/`Numeric(14,2)` on the server; nothing was added to the frontend. No gateway keys or bank credentials were introduced anywhere.

## 2. What was built (Part 1)
**Approval-gated refunds (workflow step 10)**
- `POST /financial/payments/{id}/refund-requests` - Accounts/Admin with `payments:refund`. Reason >= 10 chars. Only a `VERIFIED` payment; one open request per payment. Admins are notified. Moves no money.
- `POST /financial/refund-requests/{id}/decision` - ADMIN/SUPER_ADMIN with `payments:refund`, and **never the person who requested it** (maker/checker, 403). `APPROVE` needs an approval reference; `REJECT` needs a note (>= 5 chars).
- On approve, the existing atomic `verify_or_reject_payment(..., "REFUNDED")` runs with `commit=False`, so the milestone reversal, booking balance, `REFUND` ledger row, request status, audit entries and notices commit **together or not at all**.
- `GET /financial/refund-requests?status=` - paginated (max 100), Accounts/Admin.
- `PATCH /financial/payments/{id}/verify?status_update=REFUNDED` now returns 400 `REFUND_REQUIRES_APPROVAL`. This was the previous bypass: one Accounts user could refund with a single call and no reason.
- Full-payment refunds only. Partial refunds and adjustments are not built.

**Immutable ledger (workflow step 7, "no silent edits or deletions")**
- Triggers make `financial_transactions` append-only (UPDATE and DELETE abort) and make `payment_refund_requests` undeletable and frozen once decided. Facts of a request (payment, amount, reason, requester) can never change.
- Migration `d4e5f6a7b8c9` (parent `c3d4e5f6a7b8`). Additive: one new table + triggers. Existing ledger rows are untouched but become read-only.
- Side effect: a payment that has ledger rows can no longer be deleted by cascade (`SET NULL` would be an UPDATE). That is intended.

Files: `models/finance_guards.py`, `models/financial.py` (+`PaymentRefundRequest`), `schemas/refunds.py`, `services/refund_service.py`, `api/v1/endpoints/financial.py`, `services/booking_service.py` (new `commit` flag, default unchanged), migration above.

## 2b. What was built (Part 2: receipt after verification + receipt PDF)
**Receipt only after verification (workflow step 6)**
- `POST /financial/payments` no longer creates a receipt number. A new payment is `PENDING` with `receipt_number = null` and `receipt_available = false`. The customer's handle is the bank/UPI reference they entered. Admins are notified that a payment awaits verification.
- `verify_or_reject_payment(..., "VERIFIED")` now allocates the number inside the same transaction as the milestone/booking update and the ledger row: `SRC-RCPT-<year>-<6 digits>` from a per-year counter row (`id_sequences`, name `receipt-<year>`), locked by the upsert. Numbers are sequential; a verification that rolls back leaves no gap. The number and `status=VERIFIED` are set together (otherwise an autoflush would write a number onto a PENDING row and the trigger would abort).
- `REJECTED` never gets a number. `REFUNDED` keeps the number it was issued.
- Database triggers (SQLite + PostgreSQL): a receipt number may exist only on a `VERIFIED`/`REFUNDED` payment, and once issued it can never change or be cleared.
- Customer is notified on verify ("receipt issued") and on reject ("no receipt issued").
- `PaymentResponse` gains a computed `receipt_available`.

**Receipt PDF and print (workflow step 9)**
- `GET /financial/payments/{id}/receipt[?disposition=attachment|inline]` returns a one-page A4 PDF (`application/pdf`, `Cache-Control: private, no-store`). 409 `RECEIPT_NOT_ISSUED` unless the payment is verified and has a number. Access: the buyer, the assigned staff member, Accounts/Admin; everyone else 403. Every successful download is audited (`RECEIPT_DOWNLOAD`).
- Content: receipt no., date, buyer, plot, stage, mode, bank/UPI reference, verifier, amount, agreed total, and the ledger snapshot (paid-after, balance-after) from the moment of verification. Amounts use Decimal and Indian digit grouping, written as `INR` (built-in PDF fonts have no rupee glyph). A refunded payment's PDF carries a "since refunded" note.
- `inline` lets the browser open the PDF so the print dialog can be used; the frontend "Print" button does that.

**Migration `e5f6a7b8c9d0`** (parent `d4e5f6a7b8c9`): `payments.receipt_number` becomes nullable; new nullable `withdrawn_provisional_ref`. For every payment that is NOT verified/refunded the old early number is copied to `withdrawn_provisional_ref` and then cleared from `receipt_number` (kept, not deleted). Verified/refunded receipts and the ledger are not touched. Triggers are created after that clean-up. Downgrade restores the numbers and drops the guard.

**Frontend**: `receiptIssued()` / `receiptOrReference()` helpers; pending/rejected payments show "Ref: <UTR>" and no PDF/print/WhatsApp buttons; verified ones get Download PDF, Print (both from the server PDF) and WhatsApp share. The "record payment" screen no longer says it generates a receipt, and its "verify immediately" box is **off by default** and worded as a bank-statement check. System alerts and the payments report no longer show a receipt number for unverified payments. `paymentService` no longer labels every payment "Joining Fee".

Files (part 2): `models/finance_guards.py`, `models/financial.py`, `services/receipt_pdf.py` (new), `services/receipt_service.py` (new), `services/booking_service.py`, `api/v1/endpoints/financial.py`, `schemas/enterprise.py`, `services/portfolio_service.py`, migration above, `scripts/sync_and_seed_enterprise.py` (pending seed row has no receipt), `scripts/verify_all_modules.py`; frontend `utils/paymentReceipt.ts` (new), `services/api.ts`, `services/paymentService.ts`, `types/erp.ts`, `CustomerBuyerPortalPage.tsx`, `StagePaymentsReceiptsPage.tsx`, `SystemAlertsPage.tsx`, `CustomerPaymentsPage.tsx`, `reportService.ts`.

## 3. Status against the 10 workflow steps
| # | Step | Status |
|---|---|---|
| 1 | Customer selects verified booking | Existing (`POST /financial/payments` checks ownership, cancelled state, overpayment). Not changed. |
| 2 | Show payable amount + company bank details | **Not built.** No bank-details endpoint or config reviewed. |
| 3 | Gateway payment or UTR submission | UTR/reference submission exists. **No gateway integration** (no webhook/callback code exists). |
| 4 | Pending until verified | Existing: payments start `PENDING`. |
| 5 | Verify gateway callback / bank settlement | Manual Accounts/Admin verification exists. **No automated gateway or bank-statement reconciliation.** Verification is a human click; it does not check evidence. |
| 6 | Unique receipt only after verification | **Built (Part 2, untested here).** Number issued on verification only; DB trigger backstop. Receipt number is sequential, not random. |
| 7 | Update ledger and balance atomically | Existing (single transaction, row locks). **Now also database-enforced append-only.** Part 2 adds the receipt number to that same transaction. |
| 8 | Notify customer and staff | Refund flow notifies. Part 2: customer notified on verify/reject; Admins notified on submission. In-app notices only: no SMS/e-mail/WhatsApp delivery was built or checked. |
| 9 | Receipt PDF download and print | **Built (Part 2)**: server PDF endpoint + frontend Download/Print. PDF layout was rendered and eyeballed in the sandbox; the endpoint was not run. |
| 10 | Refunds need approval, reason, audit | **Built (Part 1)**, full refunds only. |

## 4. Not built in this phase
Gateway integration and signed-callback verification; bank-statement matching; showing the company-approved bank details to the customer (step 2); partial refunds and approved adjustments; post-sale service payments; RERA channel-partner brokerage eligibility checks (the existing flat 2-5% brokerage code was not reviewed against the single-level, legal-review, valid-registration rule); any frontend for refunds.

## 5. Legacy items to review (not changed unless stated)
- `GET /membership/schemes` (Admin only, read-only) still returns six legacy "joining_fee" tier rows. It drives no payment or payout, but it conflicts with the "no joining-fee" policy and should be removed or relabelled after legal review.
- `referrals_tree.py` still emits `joining_fee` fields in network responses (display values). Not reviewed further.
- **Frontend legacy wording (found in Part 2, NOT changed):** source files still contain joining-fee / 35% land - 65% payout text and settings: `pages/levels/LevelsPage.tsx`, `pages/commission/CommissionPage.tsx`, `pages/admin/AdminSchemes.tsx`, `pages/customer/CustomerLevelPage.tsx`, `pages/customers/CustomerFormModal.tsx` ("Standard Entry Joining Fee: 10,000"), `CustomerProfileModal.tsx`, `pages/settings/SettingsPage.tsx` (`customerJoiningFee`), `pages/investments/InvestmentsPage.tsx`, `components/tree/BinaryTeamTree.tsx`, `services/referralCommission.ts`, `services/settingsService.ts`. Which of these are reachable at runtime was not checked (router.tsx imports several of them but this review found no route that mounts them; `SettingsPage` is routed). Same legal-review item as above.
- Fixed in Part 2: `services/paymentService.ts` labelled every API payment "Joining Fee"; it now uses "Plot Installment".

## 6. Hard limits
- Receipt PDF has no company letterhead, RERA number, signature or QR (none were provided); it carries the project name from settings only. Not reviewed by legal/accounts.
- Pre-existing verified receipts keep their old `SRC-RCPT-<year>-<8 hex>` numbers; new ones use `<6 digits>`. Both are unique; the two formats coexist.
Trigger protection is not tamper-proof against a table owner/superuser, and the ledger is **not hash-chained**. PostgreSQL triggers and migration were not executed.
