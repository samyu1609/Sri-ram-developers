# DATABASE MIGRATION PLAN (ADDITIVE ONLY)

1. **Preserve Existing Data:** Never drop tables or truncate `buyer_profiles`, `land_records`, `payments`, or `financial_transactions`.
2. **Sequences:** `leader_id_seq` and `member_id_seq` are already created; wire `next_leader_id(db)` / `next_member_id(db)` into `referrals.py` and `membership.py` / `customers.py` for all new registrations.
3. **Settings Table (Optional):** Add `system_settings` table if server-side settings persistence is required to replace `localStorage` in `settingsService.ts`.
