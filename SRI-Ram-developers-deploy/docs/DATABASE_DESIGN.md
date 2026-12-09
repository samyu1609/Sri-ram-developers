# SRI RAM CITY – DATABASE DESIGN SPECIFICATION (RERA REAL ESTATE & MANAGED ESTATE ERP)

## 1. Relational Persistence Architecture

The `sriramcity_db` schema comprises **24 normalized relational tables** managed through SQLAlchemy 2.0 ORM and versioned via Alembic (`250a51d4ed8d` -> `7b3c9e1a4f20`). All multi-level 1:2 binary trees, subscription tiers, joining-fee schemes, and 35%/65% commission-wallet tables have been permanently removed.

```
[Identity & RBAC]
  users (PK: id UUID)
  ├── user_profiles (FK: user_id)
  ├── user_roles (FK: user_id, role_id)
  ├── employees (FK: user_id)
  └── audit_logs (FK: user_id)
  roles (PK: id UUID) ── role_permissions ── permissions (PK: id UUID)

[Sanctioned Layout & Plot Inventory]
  layout_projects (PK: id UUID; DTCP, TNRERA, village, survey_numbers)
  ├── land_records (PK: id UUID, FK: layout_project_id; UNIQUE(layout_project_id, plot_number))
  └── document_records (FK: layout_project_id, buyer_id, booking_id)

[Buyer Profiles & Plot Conveyance]
  buyer_profiles (PK: id UUID, FK: user_id; Aadhaar, PAN, KYC status)
  └── plot_bookings (PK: id UUID, FK: plot_id, buyer_id, buyer_user_id, channel_partner_id)
      ├── Partial Unique Index: uq_active_booking_per_plot ON (plot_id) WHERE booking_status != 'CANCELLED'
      ├── booking_milestones (FK: booking_id; stages 1..4)
      ├── payments (FK: booking_id, milestone_id, user_id; UNIQUE receipt_number)
      ├── financial_transactions (FK: payment_id, booking_id, milestone_id)
      └── estate_addon_projects (FK: booking_id, plot_id, latest_soil_report_id)

[Single-Level RERA Channel Partner & Brokerage]
  channel_partners (PK: id UUID, FK: user_id; RERA reg no, PAN, rate 2.00%-5.00%)
  └── brokerage_ledger (FK: channel_partner_id, booking_id [UNIQUE], verified_payment_id)

[Soil, Agronomy & Customer CRM]
  soil_types_master (PK: id UUID)
  soil_test_requests (FK: plot_id, booking_id, user_id, assigned_engineer_id)
  enquiries (FK: assigned_staff_id)
  site_visits (FK: user_id, enquiry_id, plot_id)
  notifications (FK: user_id)
```

---

## 2. Core Table Schemas

### 1. `layout_projects`
- `id` UUID PK, `project_code` VARCHAR(50) UNIQUE, `name` VARCHAR(150) UNIQUE
- `project_type` VARCHAR(50) (`RESIDENTIAL_LAYOUT`, `MANAGED_FARMLAND`, `AGRO_ESTATE`)
- `dtcp_approval_number` VARCHAR(100) NOT NULL
- `tnrera_registration_number` VARCHAR(100) NOT NULL
- `village`, `taluk`, `district`, `state`, `survey_numbers`, `location`, `total_extent_acres`

### 2. `land_records` (Individual Plots)
- `id` UUID PK, `layout_project_id` UUID FK -> `layout_projects(id)`
- `plot_number` VARCHAR(50), `survey_number` VARCHAR(100), `area_sqft` NUMERIC(12,2)
- `facing_direction` VARCHAR(30), `plot_dimensions` VARCHAR(100), `road_width_ft` NUMERIC(5,2)
- `price_per_sqft` NUMERIC(10,2), `total_price` NUMERIC(14,2) *(server-computed `area_sqft * price_per_sqft`)*
- `status` VARCHAR(30) (`AVAILABLE`, `BLOCKED`, `BOOKED`, `REGISTERED`)
- Unique constraint: `(layout_project_id, plot_number)`

### 3. `buyer_profiles`
- `id` UUID PK, `user_id` UUID UNIQUE FK -> `users(id)`, `buyer_code` VARCHAR(50) UNIQUE (`SRC-BUY-YYYY-XXXXXX`)
- `full_name`, `father_or_spouse_name`, `mobile_number` UNIQUE, `email`, `address`, `city`, `taluk`, `district`, `state`
- `aadhaar_number` *(API responses return masked `XXXX-XXXX-NNNN`)*, `pan_number`, `bank_name`, `bank_account_number`, `bank_ifsc`, `bank_branch`
- `kyc_status` (`PENDING`, `UNDER_REVIEW`, `VERIFIED`, `REJECTED`), `verified_by`, `verified_at`

### 4. `plot_bookings`
- `id` UUID PK, `booking_number` VARCHAR(50) UNIQUE (`SRC-BK-YYYY-XXXXXX`)
- `plot_id` UUID FK -> `land_records(id)`, `buyer_id` UUID FK -> `buyer_profiles(id)`, `buyer_user_id` UUID FK -> `users(id)`
- `channel_partner_id` UUID FK -> `channel_partners(id)` *(optional)*, `sales_exec_id` UUID FK -> `users(id)`
- `booking_status` (`BLOCKED`, `BOOKED`, `AGREEMENT_SIGNED`, `REGISTERED`, `CANCELLED`), `blocked_until` TIMESTAMPTZ
- `agreed_total_price` NUMERIC(14,2), `total_paid_amount` NUMERIC(14,2), `pending_balance` NUMERIC(14,2)
- Statutory conveyance refs: `sale_agreement_number`, `patta_number`, `chitta_extract_ref`, `fmb_sketch_ref`, `ec_document_ref`, `sale_deed_number`, `sub_registrar_office`, `registration_date`
- Concurrency guarantee: Partial unique index `uq_active_booking_per_plot` (`plot_id` WHERE `booking_status != 'CANCELLED'`)

### 5. `booking_milestones`
- `booking_id` UUID FK -> `plot_bookings(id)`, `stage_order` INT (1..4)
- `stage_code` (`TOKEN_ADVANCE`, `SALE_AGREEMENT_30`, `DEVELOPMENT_REGISTRATION_70`, `COMPLETED`)
- `milestone_name` (`Token Advance`, `Sale Agreement - 30%`, `Development/Registration - 70%`, `Completed`)
- `tranche_percent`, `cumulative_percent`, `due_amount`, `paid_amount`, `pending_amount`, `status` (`PENDING`, `PARTIALLY_PAID`, `PAID`, `COMPLETED`)

### 6. `payments` & `financial_transactions`
- `payments`: `booking_id`, `milestone_id`, `receipt_number` UNIQUE (`SRC-RCPT-YYYY-XXXXXXXX`), `transaction_reference` UNIQUE, `payment_stage`, `amount`, `payment_method`, `status` (`PENDING`, `VERIFIED`, `REJECTED`, `REFUNDED`), `verified_by`, `verified_at`
- `financial_transactions`: `payment_id`, `booking_id`, `milestone_id`, `transaction_type` (`TOKEN_RECEIPT`, `MILESTONE_RECEIPT`, `REFUND`, `ADJUSTMENT`), `amount`, `booking_paid_after`, `booking_balance_after`, `receipt_number`, `reference_number` UNIQUE

### 7. `channel_partners` & `brokerage_ledger`
- `channel_partners`: `user_id` UNIQUE FK, `partner_code` UNIQUE (`SRC-RERA-XXXXXX`), `rera_registration_number` UNIQUE NOT NULL, `pan_number`, `default_brokerage_rate` (`CHECK >= 2.00 AND <= 5.00`), `verification_status` (`PENDING`, `VERIFIED`, `SUSPENDED`)
- `brokerage_ledger`: `channel_partner_id`, `booking_id` UNIQUE FK *(single brokerage per direct booking)*, `verified_payment_id`, `sale_value`, `brokerage_rate_percent` (`2.00–5.00`), `gross_brokerage`, `tds_rate_percent` (default `5.00%`), `tds_amount`, `net_payable`, `status` (`CALCULATED`, `APPROVED`, `PAID`, `REVERSED`), `payout_reference`, `payout_date`

### 8. `document_records`
- Supports both Public Approvals (`DTCP`, `RERA`, `LOCAL_BODY`, `LAYOUT_PLAN` with `is_public=True`) and Private Buyer KYC / Conveyance Vault (`KYC_AADHAAR`, `KYC_PAN`, `SALE_AGREEMENT`, `PATTA`, `EC_RECORD`, `SALE_DEED`, `is_public=False`) linked via `layout_project_id`, `buyer_id`, `booking_id`.

### 9. `soil_test_requests` & `estate_addon_projects`
- `soil_test_requests`: Geotechnical bearing capacity + Agricultural Soil Health (`ph_level`, `organic_carbon_percent`, `nitrogen_kg_ha`, `phosphorus_kg_ha`, `potassium_kg_ha`, `electrical_conductivity`, `soil_health_grade`, `recommended_crops`)
- `estate_addon_projects`: `addon_code` UNIQUE, `booking_id`, `plot_id`, `latest_soil_report_id`, `addon_type` (`FARMHOUSE_CONSTRUCTION`, `FRUIT_AGRO_PLANTATION`, `DRIP_IRRIGATION`, `SOLAR_SETUP`), `scope_details` JSONB, `estimated_cost`, `milestone_status` (`PLANNED`, `SOIL_PREP`, `IN_PROGRESS`, `INSPECTION`, `COMPLETED`, `ON_HOLD`), `completion_percent`

### 10. `audit_logs`
- Immutable log capturing `user_id`, `action`, `entity_name`, `entity_id`, `old_values` (JSONB), `new_values` (JSONB), `ip_address`, `created_at` on every plot status change, booking, payment verification, KYC review, partner brokerage calculation, and RBAC role update.
