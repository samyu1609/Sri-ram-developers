# EXISTING VS REQUIRED

| Requirement | Status | Evidence / Notes |
| :--- | :--- | :--- |
| **A. Public Website & Planet Intro** | PARTIAL | `PlanetIntro.tsx` + `SKIP` + `HeroSection.tsx` work; `EditorialSections.tsx` / `AboutPage.tsx` still contain `₹10,000` / `₹50,000` editorial copy. |
| **B. Authentication** | COMPLETED | `LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordModal.tsx`, JWT `/api/v1/auth/login` verified. |
| **C. Admin Portal** | COMPLETED | 14 Admin Portal routes + 9 ERP routes verified in Chrome (0 console/500 errors). |
| **D. Leader Role** | PARTIAL | `ChannelPartner` + `leader_id_seq` exist; dedicated `LEADER` role & Leader-only portal routes not yet separated from `RERA_AGENT` / `DIRECTOR`. |
| **E. Member / Customer Portal** | COMPLETED | 8 `/customer/*` routes + `CUSTOMER` DB scoping verified (`CUSTOMER_SCOPED_COUNT: 0` for unlinked user). |
| **F. Staff Portal** | COMPLETED | 4 `/staff/*` routes + `RoleGuard` verified in Chrome. |
| **G. Referral Workflow** | PARTIAL | Single-level `ChannelPartner` brokerage exists; legacy 1:2 binary tree UI (`TeamReferralPage`, `CustomerTeamPage`) is illustrative only. |
| **H. Financial, Land & Construction** | COMPLETED | Payments, Land Inventory/Booking, and 11-step Construction & Handover E2E verified against `sriramcity_db`. |
