# MODULE IMPLEMENTATION PLAN

1. **Public Copy Scrub:** Remove remaining `₹10,000` / `₹50,000` editorial copy from `EditorialSections.tsx`, `AboutPage.tsx`, and `HomePage.tsx` (lines 550–552).
2. **Leader Role & Portal (Pending Confirmation):** Clarify whether `LEADER` maps to `ChannelPartner` (`RERA_AGENT`) or requires a separate `LEADER` role & dashboard.
3. **Wire Numeric Sequences:** Connect `id_sequence_service.py` (`next_leader_id`, `next_member_id`) into registration endpoints.
4. **Settings Persistence:** Add `/api/v1/settings` backend endpoint for `SettingsPage.tsx`.
