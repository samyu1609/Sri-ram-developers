# SRI RAM CITY – TESTING & ACCEPTANCE CRITERIA (RERA ESTATE ERP)

## 1. Automated Verification Coverage
1. **`python -m pytest backend/tests -v`** (`backend/tests/test_security_rules.py`):
   - Validates self-registration cannot request elevated roles, strict RBAC role & permission checks (`SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `SALES_EXEC`, `RERA_AGENT`, `CUSTOMER`), Indian phone/Aadhaar/PAN/IFSC validation, plot valuation inputs, and strict 2%–5% RERA brokerage bounds.
2. **`python backend/scripts/verify_all_modules.py`** (10 End-to-End Integration Suites):
   - Health check & assertion that zero legacy MLM/binary-tree/deposit tables exist in database schema.
   - Multi-role authentication & strict RBAC 403 boundary checks across all 6 roles.
   - DTCP/TNRERA `LayoutProject` & individual plot creation with server-side `total_price` computation.
   - Buyer Profile Aadhaar masking & private Buyer Vault isolation vs public statutory approvals.
   - Single-level TNRERA Channel Partner verification & flat 2%–5% brokerage calculation (blocked on unpaid/blocked plots, single record enforced per booking, 5% TDS).
   - Concurrent two-thread plot blocking test asserting strict `[201, 409]` mutual exclusion.
   - Stage-wise milestone payment reconciliation (`Token Advance`, `Sale Agreement - 30%`, `Development/Registration - 70%`, `Completed`), unique `SRC-RCPT-*` generation, overpayment guard, and `REGISTERED` ownership conveyance.
   - Soil health metrics + post-sale Managed Estate Add-ons ownership & completion tracking.
   - Regulatory audit trail coverage across plot transitions, payments, KYC, and brokerage.
3. **Alembic Schema Migration Validation:**
   - Offline PostgreSQL DDL verification (`alembic -c backend/alembic.ini upgrade 250a51d4ed8d:head --sql` and `downgrade head:250a51d4ed8d --sql`).
