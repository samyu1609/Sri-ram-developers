# Database Gap Report

**Audit date:** 2026-12-04  
**Method:** live PostgreSQL via read-only transaction. Database URL and credentials were not printed. No DDL, migration, update, delete, or row-content query was performed.

## Live state

- PostgreSQL version: `18.6`
- `alembic_version`: `250a51d4ed8d`
- Physical table count: **37**
- Checked-in Alembic head: `a5f7c91d2e44` via `250a51d4ed8d → 7b3c9e1a4f20 → 8c4d2e5f1a90 → a5f7c91d2e44`.
- Physical schema contains later ERP structures although revision remains initial; revision metadata and physical schema are inconsistent.

## Aggregate business-data counts

| Table | Rows |
|---|---:|
| `users` | 5 |
| `channel_partners` | 0 |
| `buyer_profiles` | 0 |
| `memberships` | 1 |
| `member_applications` | 7 |
| `hierarchy_relationships` | 1 |
| `member_stage_progress` | 1 |
| `land_allocations` | 0 |
| `plot_bookings` | 0 |
| `payments` | 7 |
| `financial_transactions` | 7 |
| `commission_ledger` | 0 |
| `brokerage_ledger` | 0 |
| `construction_projects` | 0 |
| `enquiries` | 7 |
| `employees` | 0 |

Role-assignment counts (role names only): `admin` 1, `ADMIN` 1, `customer` 1, `CUSTOMER` 1, `DIRECTOR` 1, `member` 1, `STAFF` 1.
User status counts `(active, verified, count)`: `(True,False,5)`.
Stage rule counts `(enabled,count)`: `(False,42)`.

No record values or identifiers were read. Live data has no ChannelPartner or BuyerProfile rows; the test-only 32×128 population is not production data. Role names contain mixed-case duplicates (`admin`/`ADMIN`, `customer`/`CUSTOMER`, `member`/`MEMBER`). Five users are active and unverified according to the flag.

## Schema and migration conflicts

1. The physical schema has 37 tables while current ORM metadata has a different set. Model-only tables: `id_sequences`. DB-only tables: `alembic_version`, `commission_ledger`, `hierarchy_relationships`, `land_allocations`, `member_applications`, `member_stage_progress`, `membership_plans`, `memberships`, `stage_configurations`.
2. Live `buyer_profiles` lacks ORM-required `assigned_staff_id`; current code uses it in staff-scoped endpoints. Live DB lacks ORM/migration table `id_sequences`.
3. Live sequences: `leader_id_seq` last_value=3, is_called=True, `member_id_seq` last_value=5, is_called=True. Sequence state is not represented by current Alembic revision.
4. ORM/physical column drift:
   - `buyer_profiles`: absent in DB `assigned_staff_id`; DB-only `—`.
   - `financial_transactions`: absent in DB `—`; DB-only `balance_after`.
   - `land_records`: absent in DB `—`; DB-only `city, dtcp_approval_number, google_maps_url, layout_image_url, layout_name, location, project_name, rera_approval_number, state, total_area_sqft, total_valuation`.

5. `7b3c9e1a4f20` was replaced in the working tree with additive, existence-checked DDL; existing legacy columns and tables are retained and ERP additions are nullable where legacy data cannot be mapped safely. A SQLite fixture migration test preserves membership, hierarchy, commission, land, payment and ledger records. The actual PostgreSQL physical schema was not changed or tested; reconcile schema drift on a restored clone before production migration.
6. `8c4d2e5f1a90` adds visual sponsor/placement columns and downgrades by dropping them. This is inconsistent with documentation that says all tree data/schema was completely removed.

## Integrity, FK relations, uniqueness, indexes

A read-only anti-join scan found no orphan rows on single-column foreign keys. This does not prove higher-level business invariants. Duplicate group counts (values not emitted): `users.email (case-insensitive)`=0, `channel_partners.partner_code`=0, `buyer_profiles.buyer_code`=0, `payments.transaction_reference`=0.
The catalog has unique indexes on keys such as user email/phone, partner/buyer codes, payment references, booking number and active plot booking. Table-specific indexes/unique constraints and FK edges are listed in the inventory below.

## Full physical table inventory

### `alembic_version` — 1 rows

- Columns: `version_num` VARCHAR(32)
- Primary key: version_num
- Foreign keys: —
- Unique constraints: —
- Indexes: —

### `audit_logs` — 37 rows

- Columns: `user_id` UUID, `action` VARCHAR(100), `entity_name` VARCHAR(100), `entity_id` VARCHAR(100), `ip_address` VARCHAR(50), `old_values` JSONB, `new_values` JSONB, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: user_id → users.id
- Unique constraints: —
- Indexes: ix_audit_logs_action(action); ix_audit_logs_entity_name(entity_name); ix_audit_logs_id(id); ix_audit_logs_user_id(user_id)

### `booking_milestones` — 0 rows

- Columns: `booking_id` UUID, `stage_order` INTEGER, `stage_code` VARCHAR(50), `milestone_name` VARCHAR(120), `tranche_percent` NUMERIC(5, 2), `cumulative_percent` NUMERIC(5, 2), `due_amount` NUMERIC(14, 2), `paid_amount` NUMERIC(14, 2), `pending_amount` NUMERIC(14, 2), `status` VARCHAR(30), `due_date` DATE, `completed_at` TIMESTAMP, `notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: booking_id → plot_bookings.id
- Unique constraints: uq_booking_milestone_order(booking_id,stage_order)
- Indexes: ix_booking_milestones_booking_id(booking_id); ix_booking_milestones_id(id); ix_booking_milestones_stage_code(stage_code); ix_booking_milestones_status(status); uq_booking_milestone_order(booking_id,stage_order) UNIQUE

### `brokerage_ledger` — 0 rows

- Columns: `channel_partner_id` UUID, `booking_id` UUID, `verified_payment_id` UUID, `sale_value` NUMERIC(14, 2), `brokerage_rate_percent` NUMERIC(4, 2), `gross_brokerage` NUMERIC(12, 2), `tds_rate_percent` NUMERIC(4, 2), `tds_amount` NUMERIC(12, 2), `net_payable` NUMERIC(12, 2), `status` VARCHAR(30), `approved_by` UUID, `payout_reference` VARCHAR(100), `payout_date` TIMESTAMP, `notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: approved_by → users.id; booking_id → plot_bookings.id; channel_partner_id → channel_partners.id; verified_payment_id → payments.id
- Unique constraints: uq_single_brokerage_per_booking(booking_id)
- Indexes: ix_brokerage_ledger_booking_id(booking_id); ix_brokerage_ledger_channel_partner_id(channel_partner_id); ix_brokerage_ledger_id(id); ix_brokerage_ledger_status(status); ix_brokerage_ledger_verified_payment_id(verified_payment_id); uq_single_brokerage_per_booking(booking_id) UNIQUE

### `buyer_profiles` — 0 rows

- Columns: `user_id` UUID, `buyer_code` VARCHAR(50), `full_name` VARCHAR(150), `father_or_spouse_name` VARCHAR(150), `dob` DATE, `occupation` VARCHAR(100), `mobile_number` VARCHAR(20), `email` VARCHAR(255), `address` TEXT, `city` VARCHAR(100), `taluk` VARCHAR(100), `district` VARCHAR(100), `state` VARCHAR(100), `pincode` VARCHAR(12), `aadhaar_number` VARCHAR(20), `pan_number` VARCHAR(20), `bank_name` VARCHAR(100), `bank_account_number` VARCHAR(50), `bank_ifsc` VARCHAR(20), `bank_branch` VARCHAR(100), `co_applicant_name` VARCHAR(150), `co_applicant_relationship` VARCHAR(50), `nominee_name` VARCHAR(150), `nominee_relationship` VARCHAR(50), `kyc_status` VARCHAR(30), `profile_status` VARCHAR(30), `assigned_agent_id` UUID, `sponsor_buyer_id` UUID, `sponsor_user_id` UUID, `sponsor_code` VARCHAR(50), `placement_side` VARCHAR(10), `tree_stage` INTEGER, `verified_by` UUID, `verified_at` TIMESTAMP, `kyc_notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: assigned_agent_id → channel_partners.id; sponsor_buyer_id → buyer_profiles.id; sponsor_user_id → users.id; user_id → users.id; verified_by → users.id
- Unique constraints: —
- Indexes: ix_buyer_profiles_aadhaar_number(aadhaar_number); ix_buyer_profiles_assigned_agent_id(assigned_agent_id); ix_buyer_profiles_buyer_code(buyer_code) UNIQUE; ix_buyer_profiles_email(email); ix_buyer_profiles_id(id); ix_buyer_profiles_kyc_status(kyc_status); ix_buyer_profiles_mobile_number(mobile_number) UNIQUE; ix_buyer_profiles_pan_number(pan_number); ix_buyer_profiles_profile_status(profile_status); ix_buyer_profiles_sponsor_buyer_id(sponsor_buyer_id); ix_buyer_profiles_sponsor_code(sponsor_code); ix_buyer_profiles_sponsor_user_id(sponsor_user_id); ix_buyer_profiles_user_id(user_id) UNIQUE

### `channel_partners` — 0 rows

- Columns: `user_id` UUID, `partner_code` VARCHAR(50), `rera_registration_number` VARCHAR(100), `rera_valid_until` DATE, `agency_name` VARCHAR(150), `pan_number` VARCHAR(20), `gst_number` VARCHAR(30), `bank_name` VARCHAR(100), `bank_account_number` VARCHAR(50), `bank_ifsc` VARCHAR(20), `default_brokerage_rate` NUMERIC(4, 2), `verification_status` VARCHAR(30), `verified_by` UUID, `verified_at` TIMESTAMP, `is_active` BOOLEAN, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: user_id → users.id; verified_by → users.id
- Unique constraints: —
- Indexes: ix_channel_partners_id(id); ix_channel_partners_pan_number(pan_number); ix_channel_partners_partner_code(partner_code) UNIQUE; ix_channel_partners_rera_registration_number(rera_registration_number) UNIQUE; ix_channel_partners_user_id(user_id) UNIQUE; ix_channel_partners_verification_status(verification_status)

### `commission_ledger` — 0 rows

- Columns: `transaction_id` UUID, `beneficiary_user_id` UUID, `source_user_id` UUID, `rate_percentage` NUMERIC(5, 2), `commission_amount` NUMERIC(12, 2), `status` VARCHAR(30), `payout_date` TIMESTAMP, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: beneficiary_user_id → users.id; source_user_id → users.id; transaction_id → financial_transactions.id
- Unique constraints: —
- Indexes: ix_commission_ledger_beneficiary_user_id(beneficiary_user_id); ix_commission_ledger_id(id); ix_commission_ledger_source_user_id(source_user_id); ix_commission_ledger_status(status); ix_commission_ledger_transaction_id(transaction_id)

### `construction_expenses` — 0 rows

- Columns: `project_id` UUID, `expense_type` VARCHAR(20), `description` VARCHAR(255), `quantity` NUMERIC(12, 2), `unit_cost` NUMERIC(12, 2), `total_cost` NUMERIC(14, 2), `expense_date` VARCHAR(30), `recorded_by` UUID, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: project_id → construction_projects.id; recorded_by → users.id
- Unique constraints: —
- Indexes: ix_construction_expenses_id(id); ix_construction_expenses_project_id(project_id)

### `construction_milestones` — 0 rows

- Columns: `project_id` UUID, `sequence_no` INTEGER, `title` VARCHAR(160), `planned_date` VARCHAR(30), `actual_date` VARCHAR(30), `progress_percent` INTEGER, `status` VARCHAR(30), `notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: project_id → construction_projects.id
- Unique constraints: —
- Indexes: ix_construction_milestones_id(id); ix_construction_milestones_project_id(project_id)

### `construction_progress_logs` — 0 rows

- Columns: `project_id` UUID, `milestone_id` UUID, `summary` TEXT, `photo_url` TEXT, `document_url` TEXT, `logged_by` UUID, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: logged_by → users.id; milestone_id → construction_milestones.id; project_id → construction_projects.id
- Unique constraints: —
- Indexes: ix_construction_progress_logs_id(id); ix_construction_progress_logs_project_id(project_id)

### `construction_projects` — 0 rows

- Columns: `project_code` VARCHAR(40), `buyer_id` UUID, `plot_id` UUID, `booking_id` UUID, `assigned_engineer_id` UUID, `status` VARCHAR(40), `requirements` TEXT, `supporting_doc_url` TEXT, `inspection_date` TIMESTAMP, `inspection_findings` TEXT, `site_photo_url` TEXT, `estimate_amount` NUMERIC(14, 2), `estimate_items` JSONB, `approved_amount` NUMERIC(14, 2), `approval_remarks` TEXT, `agreement_number` VARCHAR(60), `agreement_date` TIMESTAMP, `signed_agreement_url` TEXT, `quality_checklist` JSONB, `defects_notes` TEXT, `completion_certificate_no` VARCHAR(60), `completion_date` TIMESTAMP, `handover_date` TIMESTAMP, `handover_acknowledged_by` VARCHAR(120), `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: assigned_engineer_id → users.id; booking_id → plot_bookings.id; buyer_id → buyer_profiles.id; plot_id → land_records.id
- Unique constraints: —
- Indexes: ix_construction_projects_assigned_engineer_id(assigned_engineer_id); ix_construction_projects_booking_id(booking_id); ix_construction_projects_buyer_id(buyer_id); ix_construction_projects_id(id); ix_construction_projects_plot_id(plot_id); ix_construction_projects_project_code(project_code) UNIQUE; ix_construction_projects_status(status)

### `document_records` — 4 rows

- Columns: `title` VARCHAR(200), `document_type` VARCHAR(50), `project_name` VARCHAR(150), `approval_number` VARCHAR(100), `issuing_authority` VARCHAR(150), `file_url` VARCHAR(500), `file_size_bytes` INTEGER, `is_verified` BOOLEAN, `verified_by` UUID, `description` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `layout_project_id` UUID, `buyer_id` UUID, `booking_id` UUID, `uploaded_by` UUID, `document_date` DATE, `is_public` BOOLEAN, `verification_status` VARCHAR(30)
- Primary key: id
- Foreign keys: verified_by → users.id
- Unique constraints: —
- Indexes: ix_document_records_approval_number(approval_number); ix_document_records_document_type(document_type); ix_document_records_id(id)

### `employees` — 0 rows

- Columns: `user_id` UUID, `employee_id_code` VARCHAR(50), `department` VARCHAR(100), `designation` VARCHAR(100), `joining_date` DATE, `assigned_territory` VARCHAR(150), `is_active` BOOLEAN, `emergency_contact` VARCHAR(20), `notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: user_id → users.id
- Unique constraints: —
- Indexes: ix_employees_employee_id_code(employee_id_code) UNIQUE; ix_employees_id(id); ix_employees_user_id(user_id) UNIQUE

### `enquiries` — 7 rows

- Columns: `prospect_name` VARCHAR(150), `prospect_phone` VARCHAR(20), `prospect_email` VARCHAR(255), `interested_project` VARCHAR(150), `preferred_budget` NUMERIC(14, 2), `status` VARCHAR(50), `assigned_staff_id` UUID, `notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: assigned_staff_id → users.id
- Unique constraints: —
- Indexes: ix_enquiries_assigned_staff_id(assigned_staff_id); ix_enquiries_id(id); ix_enquiries_prospect_phone(prospect_phone); ix_enquiries_status(status)

### `estate_addon_projects` — 0 rows

- Columns: `addon_code` VARCHAR(50), `booking_id` UUID, `plot_id` UUID, `buyer_user_id` UUID, `latest_soil_report_id` UUID, `assigned_supervisor_id` UUID, `addon_type` VARCHAR(50), `package_title` VARCHAR(150), `scope_details` JSONB, `estimated_cost` NUMERIC(12, 2), `milestone_status` VARCHAR(40), `completion_percent` INTEGER, `target_completion_date` DATE, `maintenance_notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: assigned_supervisor_id → users.id; booking_id → plot_bookings.id; buyer_user_id → users.id; latest_soil_report_id → soil_test_requests.id; plot_id → land_records.id
- Unique constraints: —
- Indexes: ix_estate_addon_projects_addon_code(addon_code) UNIQUE; ix_estate_addon_projects_addon_type(addon_type); ix_estate_addon_projects_booking_id(booking_id); ix_estate_addon_projects_buyer_user_id(buyer_user_id); ix_estate_addon_projects_id(id); ix_estate_addon_projects_latest_soil_report_id(latest_soil_report_id); ix_estate_addon_projects_milestone_status(milestone_status); ix_estate_addon_projects_plot_id(plot_id)

### `financial_transactions` — 7 rows

- Columns: `payment_id` UUID, `user_id` UUID, `transaction_type` VARCHAR(50), `amount` NUMERIC(14, 2), `balance_after` NUMERIC(14, 2), `status` VARCHAR(30), `reference_number` VARCHAR(100), `description` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `booking_id` UUID, `milestone_id` UUID, `booking_paid_after` NUMERIC(14, 2), `booking_balance_after` NUMERIC(14, 2), `receipt_number` VARCHAR(60)
- Primary key: id
- Foreign keys: payment_id → payments.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_financial_transactions_id(id); ix_financial_transactions_payment_id(payment_id); ix_financial_transactions_reference_number(reference_number) UNIQUE; ix_financial_transactions_status(status); ix_financial_transactions_user_id(user_id)

### `hierarchy_relationships` — 1 rows

- Columns: `parent_user_id` UUID, `child_user_id` UUID, `level` INTEGER, `relationship_type` VARCHAR(50), `is_active` BOOLEAN, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `placement_side` VARCHAR(10), `sponsor_code` VARCHAR(50)
- Primary key: id
- Foreign keys: child_user_id → users.id; parent_user_id → users.id
- Unique constraints: —
- Indexes: ix_hierarchy_relationships_child_user_id(child_user_id); ix_hierarchy_relationships_id(id); ix_hierarchy_relationships_parent_user_id(parent_user_id)

### `land_allocations` — 0 rows

- Columns: `user_id` UUID, `plot_id` UUID, `membership_id` UUID, `allocation_status` VARCHAR(50), `allocated_area_sqft` NUMERIC(12, 2), `survey_number` VARCHAR(100), `plot_number` VARCHAR(50), `layout_name` VARCHAR(150), `patta_number` VARCHAR(100), `chitta_extract_ref` VARCHAR(100), `adangal_ref` VARCHAR(100), `fmb_sketch_ref` VARCHAR(100), `ec_document_ref` VARCHAR(100), `sale_deed_number` VARCHAR(100), `sub_registrar_office` VARCHAR(150), `registration_date` DATE, `document_attachments` JSONB, `legal_officer_id` UUID, `legal_clearance_notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: legal_officer_id → users.id; membership_id → memberships.id; plot_id → land_records.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_land_allocations_allocation_status(allocation_status); ix_land_allocations_id(id); ix_land_allocations_membership_id(membership_id); ix_land_allocations_plot_id(plot_id); ix_land_allocations_user_id(user_id)

### `land_records` — 9 rows

- Columns: `survey_number` VARCHAR(100), `plot_number` VARCHAR(50), `layout_name` VARCHAR(150), `location` VARCHAR(255), `city` VARCHAR(100), `state` VARCHAR(100), `total_area_sqft` NUMERIC(12, 2), `price_per_sqft` NUMERIC(10, 2), `total_valuation` NUMERIC(14, 2), `status` VARCHAR(50), `legal_clearance_status` VARCHAR(50), `boundaries` TEXT, `description` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `project_name` VARCHAR(150), `plot_dimensions` VARCHAR(100), `road_width_ft` NUMERIC(5, 2), `water_facility` BOOLEAN, `electricity_facility` BOOLEAN, `nearby_landmarks` TEXT, `dtcp_approval_number` VARCHAR(100), `rera_approval_number` VARCHAR(100), `layout_image_url` VARCHAR(500), `site_photo_url` VARCHAR(500), `google_maps_url` VARCHAR(500), `latitude` NUMERIC(9, 6), `longitude` NUMERIC(9, 6), `is_featured` BOOLEAN, `layout_project_id` UUID, `area_sqft` NUMERIC(12, 2), `facing_direction` VARCHAR(30), `total_price` NUMERIC(14, 2)
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_land_records_id(id); ix_land_records_layout_name(layout_name); ix_land_records_plot_number(plot_number); ix_land_records_status(status); ix_land_records_survey_number(survey_number)

### `layout_projects` — 0 rows

- Columns: `project_code` VARCHAR(50), `name` VARCHAR(150), `project_type` VARCHAR(50), `dtcp_approval_number` VARCHAR(100), `tnrera_registration_number` VARCHAR(100), `village` VARCHAR(120), `taluk` VARCHAR(100), `district` VARCHAR(100), `state` VARCHAR(100), `survey_numbers` VARCHAR(255), `location` VARCHAR(255), `total_extent_acres` NUMERIC(8, 2), `layout_plan_url` VARCHAR(500), `google_maps_url` VARCHAR(500), `description` TEXT, `is_active` BOOLEAN, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_layout_projects_dtcp_approval_number(dtcp_approval_number); ix_layout_projects_id(id); ix_layout_projects_name(name) UNIQUE; ix_layout_projects_project_code(project_code) UNIQUE; ix_layout_projects_tnrera_registration_number(tnrera_registration_number); ix_layout_projects_village(village)

### `member_applications` — 7 rows

- Columns: `user_id` UUID, `application_number` VARCHAR(50), `full_name` VARCHAR(150), `father_or_husband_name` VARCHAR(150), `dob` DATE, `education` VARCHAR(100), `address` TEXT, `mobile_number` VARCHAR(20), `aadhar_number` VARCHAR(20), `pan_number` VARCHAR(20), `bank_name` VARCHAR(100), `bank_account_number` VARCHAR(50), `bank_ifsc` VARCHAR(20), `bank_branch` VARCHAR(100), `nominee_name` VARCHAR(150), `nominee_aadhar` VARCHAR(20), `nominee_relationship` VARCHAR(50), `plan_id` UUID, `selected_tier_amount` NUMERIC(12, 2), `sponsor_member_id` UUID, `sponsor_code` VARCHAR(50), `declaration_agreed` BOOLEAN, `status` VARCHAR(50), `reviewed_by` UUID, `review_notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: plan_id → membership_plans.id; reviewed_by → users.id; sponsor_member_id → users.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_member_applications_aadhar_number(aadhar_number); ix_member_applications_application_number(application_number) UNIQUE; ix_member_applications_id(id); ix_member_applications_mobile_number(mobile_number); ix_member_applications_pan_number(pan_number); ix_member_applications_plan_id(plan_id); ix_member_applications_sponsor_member_id(sponsor_member_id); ix_member_applications_status(status); ix_member_applications_user_id(user_id)

### `member_stage_progress` — 1 rows

- Columns: `membership_id` UUID, `user_id` UUID, `stage_number` INTEGER, `status` VARCHAR(50), `subscribers_completed` INTEGER, `achieved_at` TIMESTAMP, `authorized_by` UUID, `authorized_at` TIMESTAMP, `verification_notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: authorized_by → users.id; membership_id → memberships.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_member_stage_progress_id(id); ix_member_stage_progress_membership_id(membership_id); ix_member_stage_progress_user_id(user_id)

### `membership_plans` — 6 rows

- Columns: `plan_code` VARCHAR(50), `name` VARCHAR(100), `tier` VARCHAR(50), `joining_fee` NUMERIC(12, 2), `validity_days` INTEGER, `description` TEXT, `is_active` BOOLEAN, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `land_allocation_sqft` NUMERIC(10, 2), `land_investment_percent` NUMERIC(5, 2), `payout_balance_percent` NUMERIC(5, 2), `max_steps` INTEGER
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_membership_plans_id(id); ix_membership_plans_plan_code(plan_code) UNIQUE

### `memberships` — 1 rows

- Columns: `user_id` UUID, `plan_id` UUID, `membership_number` VARCHAR(50), `status` VARCHAR(30), `start_date` DATE, `expiry_date` DATE, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `current_stage` INTEGER, `sponsor_id` UUID
- Primary key: id
- Foreign keys: plan_id → membership_plans.id; sponsor_id → users.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_memberships_id(id); ix_memberships_membership_number(membership_number) UNIQUE; ix_memberships_plan_id(plan_id); ix_memberships_status(status); ix_memberships_user_id(user_id)

### `notifications` — 0 rows

- Columns: `user_id` UUID, `title` VARCHAR(200), `message` TEXT, `notification_type` VARCHAR(50), `is_read` BOOLEAN, `read_at` TIMESTAMP, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: user_id → users.id
- Unique constraints: —
- Indexes: ix_notifications_id(id); ix_notifications_is_read(is_read); ix_notifications_notification_type(notification_type); ix_notifications_user_id(user_id)

### `payments` — 7 rows

- Columns: `user_id` UUID, `transaction_reference` VARCHAR(100), `amount` NUMERIC(14, 2), `currency` VARCHAR(10), `payment_method` VARCHAR(50), `payment_gateway` VARCHAR(50), `status` VARCHAR(30), `payment_date` TIMESTAMP, `notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `booking_id` UUID, `milestone_id` UUID, `receipt_number` VARCHAR(60), `payment_stage` VARCHAR(50), `bank_name` VARCHAR(100), `branch_name` VARCHAR(100), `verified_at` TIMESTAMP, `verified_by` UUID
- Primary key: id
- Foreign keys: user_id → users.id
- Unique constraints: —
- Indexes: ix_payments_id(id); ix_payments_status(status); ix_payments_transaction_reference(transaction_reference) UNIQUE; ix_payments_user_id(user_id)

### `permissions` — 9 rows

- Columns: `code` VARCHAR(100), `name` VARCHAR(150), `module` VARCHAR(50), `description` VARCHAR(255), `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_permissions_code(code) UNIQUE; ix_permissions_id(id)

### `plot_bookings` — 0 rows

- Columns: `booking_number` VARCHAR(50), `plot_id` UUID, `buyer_id` UUID, `buyer_user_id` UUID, `channel_partner_id` UUID, `sales_exec_id` UUID, `booking_status` VARCHAR(40), `blocked_until` TIMESTAMP, `booking_date` TIMESTAMP, `agreed_total_price` NUMERIC(14, 2), `total_paid_amount` NUMERIC(14, 2), `pending_balance` NUMERIC(14, 2), `sale_agreement_number` VARCHAR(100), `sale_agreement_date` DATE, `patta_number` VARCHAR(100), `chitta_extract_ref` VARCHAR(100), `fmb_sketch_ref` VARCHAR(100), `ec_document_ref` VARCHAR(100), `sale_deed_number` VARCHAR(100), `sub_registrar_office` VARCHAR(150), `registration_date` DATE, `document_attachments` JSONB, `legal_officer_id` UUID, `legal_clearance_notes` TEXT, `cancellation_reason` TEXT, `cancelled_at` TIMESTAMP, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: buyer_id → buyer_profiles.id; buyer_user_id → users.id; channel_partner_id → channel_partners.id; legal_officer_id → users.id; plot_id → land_records.id; sales_exec_id → users.id
- Unique constraints: —
- Indexes: ix_plot_bookings_booking_number(booking_number) UNIQUE; ix_plot_bookings_booking_status(booking_status); ix_plot_bookings_buyer_id(buyer_id); ix_plot_bookings_buyer_user_id(buyer_user_id); ix_plot_bookings_channel_partner_id(channel_partner_id); ix_plot_bookings_id(id); ix_plot_bookings_plot_id(plot_id); ix_plot_bookings_sales_exec_id(sales_exec_id); uq_active_booking_per_plot(plot_id) UNIQUE

### `role_permissions` — 0 rows

- Columns: `role_id` UUID, `permission_id` UUID
- Primary key: role_id, permission_id
- Foreign keys: permission_id → permissions.id; role_id → roles.id
- Unique constraints: —
- Indexes: —

### `roles` — 11 rows

- Columns: `name` VARCHAR(50), `display_name` VARCHAR(100), `description` VARCHAR(255), `is_system_role` BOOLEAN, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_roles_id(id); ix_roles_name(name) UNIQUE

### `site_visits` — 7 rows

- Columns: `user_id` UUID, `enquiry_id` UUID, `plot_id` UUID, `customer_name` VARCHAR(150), `customer_phone` VARCHAR(20), `customer_email` VARCHAR(255), `project_name` VARCHAR(150), `scheduled_datetime` TIMESTAMP, `pickup_required` BOOLEAN, `pickup_location` VARCHAR(255), `status` VARCHAR(50), `assigned_staff_id` UUID, `feedback` TEXT, `staff_notes` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: assigned_staff_id → users.id; enquiry_id → enquiries.id; plot_id → land_records.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_site_visits_assigned_staff_id(assigned_staff_id); ix_site_visits_customer_phone(customer_phone); ix_site_visits_enquiry_id(enquiry_id); ix_site_visits_id(id); ix_site_visits_plot_id(plot_id); ix_site_visits_status(status); ix_site_visits_user_id(user_id)

### `soil_test_requests` — 7 rows

- Columns: `user_id` UUID, `customer_name` VARCHAR(150), `customer_phone` VARCHAR(20), `customer_email` VARCHAR(255), `site_location` VARCHAR(255), `survey_number` VARCHAR(100), `district` VARCHAR(100), `preferred_test_date` DATE, `suspected_soil_type` VARCHAR(100), `purpose` VARCHAR(100), `status` VARCHAR(50), `assigned_engineer_id` UUID, `report_pdf_url` VARCHAR(500), `bearing_capacity_measured` VARCHAR(100), `engineer_recommendations` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `plot_id` UUID, `booking_id` UUID, `test_category` VARCHAR(40), `ph_level` NUMERIC(4, 2), `organic_carbon_percent` NUMERIC(5, 2), `nitrogen_kg_ha` NUMERIC(7, 2), `phosphorus_kg_ha` NUMERIC(7, 2), `potassium_kg_ha` NUMERIC(7, 2), `electrical_conductivity` NUMERIC(6, 2), `soil_health_grade` VARCHAR(30), `recommended_crops` TEXT
- Primary key: id
- Foreign keys: assigned_engineer_id → users.id; user_id → users.id
- Unique constraints: —
- Indexes: ix_soil_test_requests_customer_phone(customer_phone); ix_soil_test_requests_id(id); ix_soil_test_requests_status(status); ix_soil_test_requests_user_id(user_id)

### `soil_types_master` — 8 rows

- Columns: `code` VARCHAR(50), `name_en` VARCHAR(100), `name_ta` VARCHAR(100), `characteristics` TEXT, `water_retention` VARCHAR(100), `drainage` VARCHAR(100), `construction_suitability` VARCHAR(150), `advantages` TEXT, `limitations` TEXT, `recommended_testing` TEXT, `bearing_capacity_range` VARCHAR(100), `image_url` VARCHAR(500), `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP, `name_hi` VARCHAR(100)
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_soil_types_master_code(code) UNIQUE; ix_soil_types_master_id(id)

### `stage_configurations` — 42 rows

- Columns: `tier_code` VARCHAR(50), `tier_amount` NUMERIC(12, 2), `step_number` INTEGER, `step_name` VARCHAR(100), `subscribers_required` INTEGER, `unit_commission` NUMERIC(12, 2), `total_commission` NUMERIC(12, 2), `land_investment_portion` NUMERIC(12, 2), `balance_payout` NUMERIC(12, 2), `total_subscribers_amount` NUMERIC(14, 2), `is_rule_enabled` BOOLEAN, `legal_disclaimer` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_stage_configurations_id(id); ix_stage_configurations_tier_code(tier_code)

### `user_profiles` — 1 rows

- Columns: `user_id` UUID, `avatar_url` VARCHAR(500), `address_line1` VARCHAR(255), `address_line2` VARCHAR(255), `city` VARCHAR(100), `state` VARCHAR(100), `postal_code` VARCHAR(20), `country` VARCHAR(100), `id_proof_type` VARCHAR(50), `id_proof_number` VARCHAR(100), `emergency_contact` VARCHAR(20), `bio` TEXT, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: user_id → users.id
- Unique constraints: —
- Indexes: ix_user_profiles_id(id); ix_user_profiles_user_id(user_id) UNIQUE

### `user_roles` — 7 rows

- Columns: `user_id` UUID, `role_id` UUID
- Primary key: user_id, role_id
- Foreign keys: role_id → roles.id; user_id → users.id
- Unique constraints: —
- Indexes: —

### `users` — 5 rows

- Columns: `email` VARCHAR(255), `phone` VARCHAR(20), `hashed_password` VARCHAR(255), `full_name` VARCHAR(150), `is_active` BOOLEAN, `is_verified` BOOLEAN, `id` UUID, `created_at` TIMESTAMP, `updated_at` TIMESTAMP
- Primary key: id
- Foreign keys: —
- Unique constraints: —
- Indexes: ix_users_email(email) UNIQUE; ix_users_id(id); ix_users_phone(phone) UNIQUE

## Follow-up (not performed)

1. Freeze live migrations until a DBA-reviewed clone is restored and fully compared.
2. Reconcile physical schema, ORM metadata and migration version without dropping legacy data.
3. Test proposed additive migration on a fresh restored clone; compare row counts, indexes, FKs and checksums before production deployment.
4. Add durable checks for uniqueness, orphan data, role aliases and business state transitions.
