# Final Role Permission Report (working audit)

Backend canonical roles from `backend/app/core/roles.py` and `backend/scripts/seed_initial_roles.py`: `SUPER_ADMIN`, `ADMIN`, `LEADER`, `MEMBER`, `STAFF`, `DIRECTOR`, `ACCOUNTS`, `SALES_EXEC`, `RERA_AGENT`, `CUSTOMER`. Public self-registration receives customer/member roles; LEADER assignment requires an active verified RERA partner. The full current backend suite passes 19 tests. A focused test verifies STAFF customer/site-visit assignment scoping and denies the cross-staff request; the whole endpoint-by-role matrix is still not covered.

Portal route mismatches:

- `/leader/*` is scoped to LEADER/RERA_AGENT plus ADMIN; the dashboard uses the current user's partner endpoint.
- `/member/*` has guarded dashboard/profile/land/payments routes; `/customer/*` remains a restricted compatibility route.
- `/staff/*` and `/director/*` roles are seeded; staff and director menus/routes exclude the old referral tree modules.

No new legacy tree permissions or enrollment were enabled. The full endpoint-by-role matrix, private document access tests, route-level browser checks and user lifecycle tests remain pending.
