# DATABASE STRUCTURE AUDIT

- **Engine:** PostgreSQL 18.6 (`sriramcity_db`).
- **Core Tables:** `users`, `roles`, `user_roles`, `buyer_profiles`, `channel_partners`, `brokerage_ledger`, `layout_projects`, `land_records`, `plot_bookings`, `booking_milestones`, `payments`, `financial_transactions`, `document_records`, `soil_types_master`, `soil_test_requests`, `estate_addon_projects`, `enquiries`, `site_visits`, `employees`, `audit_logs`, `notifications`, `construction_projects`, `construction_milestones`, `construction_expenses`, `construction_progress_logs`.
- **Sequences:** `leader_id_seq`, `member_id_seq` (independent, atomic).
- **Integrity:** 0 duplicate `buyer_code`, 0 duplicate UTRs, 0 orphan `plot_bookings`, 0 orphan `construction_projects`.
