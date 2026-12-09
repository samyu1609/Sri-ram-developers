# Step 1 – API lock-down (applied)

## Fixed
- **Privilege escalation**: `/auth/register` accepted `role_names` (anyone could self-register as admin). Roles are now ignored from the client; every new account is `customer`.
- `GET /enquiries` (customer names/phones) was public -> now staff/manager/admin only. Plain staff see only enquiries assigned to them.
- `POST /land` was public -> back-office roles only. Valuation computed server-side with Decimal (client value no longer trusted).
- New: `PATCH /enquiries/{id}` (status / notes / assignment, row-locked), `PATCH /land/{id}/status`.
- Strict validation: Indian mobile numbers, status whitelists, limit<=100, positive area.
- Land defaults Perundurai / Tamil Nadu; legal clearance defaults to PENDING (was VERIFIED).
- Production guard: app refuses to start outside development with a weak SECRET_KEY or DEBUG=True.
- Roles seed now: super_admin, admin, manager, staff, member, customer.
- `.env` added to .gitignore; `.env.example` has a placeholder key.
- Tests: `pytest backend/tests` (8 passing). Frontend `tsc` + `vite build` pass.

## You must do
1. **Rotate SECRET_KEY** (old one was in the zip) and the DB password if it was ever real.
2. `python backend/scripts/seed_initial_roles.py` (adds new roles), then `python -m backend.scripts.create_super_admin`.
3. Existing users registered earlier may hold admin roles via the old hole – review the `user_roles` table.
4. Existing land rows keep their old city/state/legal status values; review them.

## Not done yet (next steps)
Enquiry follow-up notes / site visits tables, plots & reservations, i18n (Tamil/English), remaining public pages,
Earth intro, financial services. Commission/hierarchy tables are intentionally left unused pending legal clearance.
