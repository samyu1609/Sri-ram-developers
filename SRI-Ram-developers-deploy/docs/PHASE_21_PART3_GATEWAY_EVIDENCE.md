# Phase 21 part 3 - Razorpay callbacks as payment evidence

## Why Razorpay
Indian rupee collections (UPI, net banking, cards, NEFT/RTGS virtual accounts), HMAC-SHA256 signed webhooks with a
unique event id, and mature docs. **Before go-live confirm with Razorpay that your business category (plot / real
estate booking amounts) is approved on your account** - activation depends on their KYC and category review.
The provider code is isolated in `gateway_evidence_service.py`; another gateway means one more `parse_<provider>`.

## Rule (unchanged): a callback is EVIDENCE, not verification
A valid callback is stored in `payment_evidence`, linked to a PENDING payment when reference **and exact amount**
match, and Admins are notified. It never verifies a payment, issues a receipt, or changes a balance. Accounts verifies.

## Customer flow
1. Customer pays through a Razorpay payment link / page created in your Razorpay dashboard.
2. Razorpay sends `payment.captured` to our webhook -> evidence row (`CAPTURED`, amount in INR from paise).
3. Customer (or staff) submits the payment record with the Razorpay **payment id (`pay_...`)** or the bank RRN/UTR
   as the reference (the existing `POST /financial/payments`).
4. Accounts opens `GET /financial/payments/{id}/evidence`, sees "evidence_matches: true", verifies as usual.
   If the callback arrives before the submission, it still counts - matching is done at verification time.

## Setup
1. Razorpay Dashboard -> Settings -> Webhooks -> Add:
   URL `https://<domain>/api/v1/financial/gateway/webhook/razorpay`, a random secret (>= 16 chars),
   events `payment.captured`, `payment.failed`, `refund.processed`.
2. `backend/.env`: `GATEWAY_WEBHOOK_SECRETS={"razorpay": "<same secret>"}`
3. `alembic upgrade head` (revision `f1b2c3d4e5f7`, purely additive).
4. Optional: `REQUIRE_PAYMENT_EVIDENCE=True` - Accounts can then verify only with matching evidence, or with
   `evidence_override_reason` (>= 10 chars, written to the audit trail) - needed for cheque/DD/offline payments.

## Security properties
* HMAC-SHA256 over the **raw body**, constant-time compare; nothing is written before the signature is valid.
* Idempotent: unique `(provider, event_id)`; Razorpay retries for up to 24 h, so timestamps are not used to reject.
* Provider disabled (404) unless a secret is configured. Body capped at 1 MB.
* Stored: references, amount, status, SHA-256 of the body. **Not stored:** e-mail, phone, VPA, card data.
* DB triggers: evidence rows cannot be deleted and their facts cannot change.
* Money: integer paise -> `Decimal`; floats and non-whole paise are refused.

## Also built in part 3 (second batch)
* **Bank statement upload** `POST /financial/bank-statements/upload` (.csv/.xlsx, Accounts/Admin, 2 MB cap). Columns are found
  by name (Date, Narration/Particulars, Ref/UTR/Chq No, Credit/Deposit or Amount + Cr/Dr), header row auto-detected, Indian
  number/date formats. Only credits become evidence (`source=BANK_STATEMENT`). Re-upload / overlapping files are safe.
  Match = reference (column, or whole inside narration, min 8 chars) + exact amount + exactly one pending payment. Never verifies.
* **Accounts worklist** `GET /financial/reconciliation/pending` - pending payments flagged with `evidence_matches`.
* **Company bank accounts** `/financial/company-bank-accounts` - everyone signed in reads active accounts; Admin adds/edits with a
  reason (audited, other Admins notified). Account number/IFSC cannot be edited; nothing deleted; one primary.
* **Partial refunds** - `POST .../refund-requests` accepts optional `amount`. Payment stays VERIFIED until fully refunded
  (`payments.refunded_amount`); each approval appends a REFUND ledger row; receipt PDF notes a partial refund.
* **Brokerage eligibility** - `calculate` now needs verified paid >= `BROKERAGE_MIN_PAID_PERCENT` of the price (exact amounts,
  not rounded %). `GET /referrals/brokerage-eligibility/{booking_id}`.
* Migration `a2c3d4e5f6b8` (uses plain ADD COLUMN so SQLite does not drop the guard triggers).

## Frontend (built in the final batch)
New screen **Accounts Desk** (`/admin/accounts-desk` for Admin, `/staff/accounts-desk` for Accounts; Director / Sales / Staff cannot open it).
Code: `frontend/src/pages/accounts/*`, API methods in `services/api.ts` (`financialApi.*`, `companyBankApi`, `brokerageApi`), types in `types/accounts.ts`.
* **Reconciliation** tab: the `/financial/reconciliation/pending` worklist with an evidence badge, an "Evidence" viewer
  (`GET /payments/{id}/evidence`), and Verify / Reject. When `REQUIRE_PAYMENT_EVIDENCE=True` and nothing matches, the dialog
  forces an override reason (>= 10 chars) before it will verify.
* **Bank statements & evidence** tab: drag-and-drop .csv/.xlsx upload (client-side type and 2 MB checks, the server is the real
  limit), result counts, and a filterable evidence list (source, unmatched only).
* **Refunds** tab: request (full or partial, exact decimal strings, refundable balance shown), list with status filter, and
  Approve / Reject for Admin only. The requester sees "Awaiting another Admin" instead of buttons (maker/checker).
* **Company bank details** tab: Admin add / edit with a mandatory reason; account number and IFSC are read-only after creation;
  no delete. Accounts sees all accounts read-only.
* **Buyer side**: `CompanyBankPanel` on the member Payments page lists the active accounts ("pay to these accounts only").
* Fixes found on the way: `financialApi.verifyPayment` sent `SUCCESS/FAILED` (the API only accepts `VERIFIED/REJECTED`) - corrected;
  `FilterBar` gained an optional `hideSearch`. The older Payments page still keys payments by the legacy numeric id and its local
  cache; use Accounts Desk for real (UUID) payments.

## NOT built
* **Adjustments** and **post-sale payments**: the business rule is undefined and appears nowhere in `docs/`
  (what is adjusted - cancellation deduction? credit transfer to another booking?; who approves; which post-sale charges exist -
  registration, stamp duty, maintenance?). Nothing was invented; the ledger type `ADJUSTMENT` is reserved only.
* Razorpay Checkout / order API; brokerage clawback if refunds later push paid% below the threshold.
* A brokerage-eligibility screen (the API method `brokerageApi.getEligibility` exists, no UI yet).
* Frontend automated tests (the repo has no test runner configured).

## Test status
Backend: `tests/test_phase21_gateway_evidence.py` and `tests/test_phase21_part3_rest.py` are written but NOT run (no fastapi/sqlalchemy
in the build sandbox, no network). Checked without a database: every backend module compiles, no undefined names, the Alembic
history has a single head (`a2c3d4e5f6b8`), and the signature / paise / statement-parser / SQLite-trigger logic passed standalone.
Frontend: not compiled with the real toolchain either (no `node_modules`); the new files were type-checked against stub typings only.
Before merging, run locally:
```
pytest backend/tests
cd frontend && npm ci && npx tsc --noEmit && npm run build
```
Expect a few small fixes; send the first error output and it will be corrected.
