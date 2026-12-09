# Sri Ram City Home Developers – Database Architecture Design

## 1. Overview
The database layer is hosted on PostgreSQL 18. The relational schema is structured into normalized domain entities with UUID primary keys, indexed foreign key relationships, and automated timestamp tracking (`created_at`, `updated_at`).

## 2. Entity-Relationship Schema

### 2.1 Identity, Access Control & User Profiles
- **`users`**: Master user entity containing authentication credentials and status flags.
  - `id`: UUID (Primary Key)
  - `email`: VARCHAR(255) (Unique, Indexed)
  - `phone`: VARCHAR(20) (Unique, Indexed)
  - `hashed_password`: VARCHAR(255) (Argon2 Hash)
  - `full_name`: VARCHAR(150)
  - `is_active`: BOOLEAN (Default: TRUE)
  - `is_verified`: BOOLEAN (Default: FALSE)
  - `created_at`, `updated_at`: TIMESTAMPTZ

- **`roles`**: System and custom roles (`admin`, `staff`, `member`, `guest`).
  - `id`: UUID (Primary Key)
  - `name`: VARCHAR(50) (Unique, Indexed)
  - `display_name`: VARCHAR(100)
  - `description`: VARCHAR(255)
  - `is_system_role`: BOOLEAN

- **`permissions`**: Granular permissions (e.g., `plots:manage`, `financial:read`).
  - `id`: UUID (Primary Key)
  - `code`: VARCHAR(100) (Unique, Indexed)
  - `name`: VARCHAR(150)
  - `module`: VARCHAR(50)

- **`user_roles`**: Many-to-Many association between `users` and `roles`.
- **`role_permissions`**: Many-to-Many association between `roles` and `permissions`.

- **`user_profiles`**: Extended demographic and legal KYC identity details.
  - `id`: UUID (Primary Key)
  - `user_id`: UUID (Foreign Key -> `users.id`, Unique)
  - `avatar_url`: VARCHAR(500)
  - `address_line1`, `address_line2`, `city`, `state`, `postal_code`, `country`
  - `id_proof_type`, `id_proof_number`, `emergency_contact`, `bio`

### 2.2 Memberships & Network Hierarchy
- **`membership_plans`**: Master subscription tiers (Silver, Gold, Platinum).
  - `id`: UUID (Primary Key)
  - `plan_code`: VARCHAR(50) (Unique)
  - `name`: VARCHAR(100), `tier`: VARCHAR(50)
  - `joining_fee`: NUMERIC(12, 2)
  - `validity_days`: INTEGER

- **`memberships`**: Active user enrollment in a membership plan.
  - `id`: UUID (Primary Key)
  - `user_id`: UUID (Foreign Key -> `users.id`)
  - `plan_id`: UUID (Foreign Key -> `membership_plans.id`)
  - `membership_number`: VARCHAR(50) (Unique)
  - `status`: VARCHAR(30) (`ACTIVE`, `PENDING`, `EXPIRED`, `SUSPENDED`)
  - `start_date`, `expiry_date`: DATE

- **`hierarchy_relationships`**: Direct and multi-tier network relationships between investors/agents.
  - `id`: UUID (Primary Key)
  - `parent_user_id`: UUID (Foreign Key -> `users.id`)
  - `child_user_id`: UUID (Foreign Key -> `users.id`)
  - `level`: INTEGER
  - `relationship_type`: VARCHAR(50) (`DIRECT`, `SPONSOR`, `AGENT_BRANCH`)
  - `is_active`: BOOLEAN

### 2.3 Financials, Payments & Commissions
- **`payments`**: Raw incoming/outgoing financial payments.
  - `id`: UUID (Primary Key)
  - `user_id`: UUID (Foreign Key -> `users.id`)
  - `transaction_reference`: VARCHAR(100) (Unique)
  - `amount`: NUMERIC(14, 2)
  - `currency`: VARCHAR(10) (Default: `INR`)
  - `payment_method`: VARCHAR(50) (`UPI`, `NET_BANKING`, `CARD`, `CHEQUE`, `CASH`)
  - `status`: VARCHAR(30) (`PENDING`, `SUCCESS`, `FAILED`, `REFUNDED`)
  - `payment_date`: TIMESTAMPTZ

- **`financial_transactions`**: Double-entry financial events and wallet balances.
  - `id`: UUID (Primary Key)
  - `payment_id`: UUID (Foreign Key -> `payments.id`, Nullable)
  - `user_id`: UUID (Foreign Key -> `users.id`)
  - `transaction_type`: VARCHAR(50) (`CREDIT`, `DEBIT`, `COMMISSION`, `BOOKING_DEPOSIT`)
  - `amount`: NUMERIC(14, 2)
  - `balance_after`: NUMERIC(14, 2)
  - `reference_number`: VARCHAR(100) (Unique)

- **`commission_ledger`**: Distribution ledger tracking referral payouts per transaction.
  - `id`: UUID (Primary Key)
  - `transaction_id`: UUID (Foreign Key -> `financial_transactions.id`)
  - `beneficiary_user_id`: UUID (Foreign Key -> `users.id`)
  - `source_user_id`: UUID (Foreign Key -> `users.id`)
  - `rate_percentage`: NUMERIC(5, 2)
  - `commission_amount`: NUMERIC(12, 2)
  - `status`: VARCHAR(30) (`ACCRUED`, `APPROVED`, `PAID`, `REVERSED`)

### 2.4 Land Records & Customer Enquiries
- **`land_records`**: Real estate plot registry with survey coordinates.
  - `id`: UUID (Primary Key)
  - `survey_number`: VARCHAR(100)
  - `plot_number`: VARCHAR(50)
  - `layout_name`: VARCHAR(150)
  - `location`, `city`, `state`: VARCHAR
  - `total_area_sqft`: NUMERIC(12, 2)
  - `price_per_sqft`: NUMERIC(10, 2)
  - `total_valuation`: NUMERIC(14, 2)
  - `status`: VARCHAR(50) (`AVAILABLE`, `RESERVED`, `BOOKED`, `REGISTERED`)
  - `legal_clearance_status`: VARCHAR(50) (`VERIFIED`, `IN_PROGRESS`)

- **`enquiries`**: Lead inquiries submitted via public portal or consultations.
  - `id`: UUID (Primary Key)
  - `prospect_name`: VARCHAR(150)
  - `prospect_phone`: VARCHAR(20)
  - `prospect_email`: VARCHAR(255)
  - `interested_project`: VARCHAR(150)
  - `preferred_budget`: NUMERIC(14, 2)
  - `status`: VARCHAR(50) (`NEW`, `CONTACTED`, `SITE_VISIT_SCHEDULED`, `CLOSED`)
  - `assigned_staff_id`: UUID (Foreign Key -> `users.id`, Nullable)

### 2.5 System Governance, Notifications & Audit Logs
- **`notifications`**: Targeted user notification alerts.
  - `id`: UUID (Primary Key)
  - `user_id`: UUID (Foreign Key -> `users.id`)
  - `title`: VARCHAR(200), `message`: TEXT
  - `notification_type`: VARCHAR(50), `is_read`: BOOLEAN

- **`audit_logs`**: Tamper-evident activity logs for sensitive system operations.
  - `id`: UUID (Primary Key)
  - `user_id`: UUID (Foreign Key -> `users.id`, Nullable)
  - `action`: VARCHAR(100)
  - `entity_name`: VARCHAR(100)
  - `entity_id`: VARCHAR(100)
  - `old_values`: JSONB, `new_values`: JSONB
  - `ip_address`: VARCHAR(50)

## 3. Migration Management
Database migrations are strictly versioned using **Alembic**. The initial baseline revision `250a51d4ed8d_initial_schema.py` establishes all 17 tables, indexes, and primary/foreign keys.

