# SRI RAM CITY – RERA REAL ESTATE & MANAGED FARMLAND BUSINESS WORKFLOW

1. **Sanctioned Project & Plot Discovery (`land.py`, `documents.py`):**
   - Admin registers DTCP + TNRERA sanctioned `LayoutProject` records (village & survey numbers) and public statutory approvals (`is_public=True, is_verified=True`).
   - Buyers inspect individual `AVAILABLE` plots with exact `area_sqft`, `facing_direction`, `road_width_ft`, `price_per_sqft`, and server-calculated `total_price`.
2. **Buyer Profile & KYC Verification (`membership.py`, `documents.py`):**
   - Buyer (or Sales Exec) creates a `BuyerProfile` (`SRC-BUY-YYYY-XXXXXX`) with validated mobile, Aadhaar (masked on read), PAN, and refund bank details, and uploads KYC docs to the private Vault (`is_public=False`).
   - Admin verifies KYC (`VERIFIED`) with audit logging.
3. **Concurrency-Locked Plot Blocking & Direct Booking (`land_allocation.py`):**
   - Buyer places a temporary hold (`BLOCKED`) or direct booking (`BOOKED`), optionally attributing a verified single-level `RERA_AGENT` (`channel_partner_id`).
   - Database `FOR UPDATE` locks, conditional status updates, and partial unique index `uq_active_booking_per_plot` prevent simultaneous double-booking.
   - Booking initialization auto-generates 4 RERA milestones (`Token Advance`, `Sale Agreement - 30%`, `Development/Registration - 70%`, `Completed`).
4. **Stage-Wise Payments & Official Receipts (`financial.py`, `stages.py`):**
   - Buyer/Sales submits milestone payment reference; system generates unique `receipt_number` (`SRC-RCPT-YYYY-XXXXXXXX`) and rejects overpayments.
   - Accounts (`ACCOUNTS` / `ADMIN`) verifies the receipt -> credits plot booking milestones sequentially, updates `total_paid_amount` and `pending_balance`, and records an immutable `financial_transactions` ledger row.
5. **Agreement Execution & Sale Deed Registration (`land_allocation.py`, `documents.py`):**
   - Backoffice uploads `SALE_AGREEMENT`, `PATTA`, `EC_RECORD`, and `SALE_DEED` to Buyer Vault and advances booking (`BOOKED` -> `AGREEMENT_SIGNED` -> `REGISTERED`) once full balance is cleared and Patta/Deed numbers are entered, marking `plot.status = "REGISTERED"`.
6. **Single-Level RERA Brokerage Payout (`referrals.py`):**
   - Strictly after booking confirmation (`BOOKED`/`AGREEMENT_SIGNED`/`REGISTERED`) and at least one `VERIFIED` payment, Accounts computes flat 2%–5% brokerage with 5% Sec 194H TDS for the single attributed TNRERA Channel Partner (`uq_single_brokerage_per_booking`), logs audit entry, and settles payout.
7. **Post-Sale Managed Farmland & Soil Health (`soil.py`):**
   - Soil testing records both geotechnical bearing capacity and agro NPK/pH/EC soil health reports; plot owners track optional post-sale add-ons (`FARMHOUSE_CONSTRUCTION`, `FRUIT_AGRO_PLANTATION`, `DRIP_IRRIGATION`, `SOLAR_SETUP`) across `PLANNED -> COMPLETED` milestones.
