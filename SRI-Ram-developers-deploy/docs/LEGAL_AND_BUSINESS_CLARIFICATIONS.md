# SRI RAM CITY – LEGAL & BUSINESS CLARIFICATIONS (COMPLIANT RERA ERP MODEL)

## 1. Regulatory Remodel Summary

Legacy multi-level referral concepts (1:2 binary tree placement, 7-level downline commissions, ₹10,000–₹2,00,000 joining subscriptions, unregulated deposit schemes, and 35%/65% commission-to-land wallet deductions) carried severe legal exposure under:
1. **Banning of Unregulated Deposit Schemes Act, 2019 (BUDS Act)**
2. **Prize Chits and Money Circulation Schemes (Banning) Act, 1978**
3. **Tamil Nadu Real Estate Regulatory Authority (TNRERA / RERA Act, 2016)**
4. **Consumer Protection (Direct Selling) Rules, 2021**

All multi-level, binary-tree, joining-fee, and deposit-wallet logic has been **completely removed** from the backend codebase and relational schema, and replaced by a direct, RERA-compliant Real Estate & Managed Farmland Estate ERP.

---

## 2. Technical Safeguards Implemented in the Refactored Codebase

1. **Direct Plot Sales & Concurrency-Safe Booking (`land.py`, `land_allocation.py`):**
   - Every plot belongs to a verified `LayoutProject` carrying mandatory `dtcp_approval_number`, `tnrera_registration_number`, `village`, and `survey_numbers`.
   - Plot blocking and direct booking execute inside atomic database transactions with `SELECT ... FOR UPDATE` row locks, compare-and-set plot status guards (`AVAILABLE` -> `BLOCKED` / `BOOKED` -> `REGISTERED`), and a database-level partial unique index (`uq_active_booking_per_plot`) preventing double-booking race conditions.
2. **Stage-Wise Escrow & Milestone Receipts (`stages.py`, `financial.py`):**
   - All buyer payments map strictly to transparent plot purchase milestones (`Token Advance`, `Sale Agreement - 30%`, `Development/Registration - 70%`, `Completed`) against an agreed plot total price (`agreed_total_price`).
   - Overpayments exceeding `pending_balance` are rejected; each verified payment receives a unique receipt (`SRC-RCPT-YYYY-XXXXXXXX`) and updates `financial_transactions` strictly on Accounts/Admin reconciliation (`FINANCE_ROLES`).
3. **Single-Level RERA Channel Partner Brokerage (`referrals.py`):**
   - Multi-level sponsor hierarchies are eliminated. Agents must hold an active, verified TNRERA Agent Registration Number and PAN (`channel_partners`).
   - Database constraints (`uq_single_brokerage_per_booking` and rate bounds check `2.00% <= rate <= 5.00%`) ensure brokerage is strictly **single-level**, capped at **2%–5%**, self-deal prohibited, and permitted **only** after a direct plot booking is confirmed and at least one payment receipt has been verified by Accounts (`total_paid_amount > 0`). Statutory 5% TDS (Section 194H) is tracked per record.
4. **Buyer KYC & Statutory Document Vault (`membership.py`, `documents.py`):**
   - Member subscriptions are replaced by Plot Buyer Profiles (`buyer_profiles`) storing masked Aadhaar (`XXXX-XXXX-NNNN`), validated PAN, refund bank IFSC, and KYC verification status (`ADMIN_ROLES`).
   - Private buyer documents (`KYC_*`, `SALE_AGREEMENT`, `PATTA`, `EC_RECORD`, `SALE_DEED`) are access-controlled (`is_public=False`) and strictly segregated from `/documents/public-approvals` (which exposes only verified DTCP/TNRERA project approvals).
5. **Post-Sale Managed Farmland Add-ons (`soil.py`):**
   - Optional agro/estate services (`FARMHOUSE_CONSTRUCTION`, `FRUIT_AGRO_PLANTATION`, `DRIP_IRRIGATION`, `SOLAR_SETUP`) are tracked transparently as post-sale service contracts linked to verified soil health/geotechnical lab reports — never bundled as guaranteed-return investment schemes.
6. **Strict RBAC & Immutable Audit Trail (`roles.py`, `audit.py`):**
   - Permissions are strictly isolated across `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `SALES_EXEC`, `RERA_AGENT`, and `CUSTOMER`, with immutable old/new value logs recorded in `audit_logs` for every plot status, booking, KYC, document, payment, brokerage, and role change.
