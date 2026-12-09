# TESTING CHECKLIST

- [x] `npm run build` (0 TypeScript errors)
- [x] `python -m pytest -q backend/tests` (15 passed)
- [x] Live Chrome QA: Public (10 routes), Admin ERP (9 routes), Admin Portal (14 routes), Director (4 routes), Staff (4 routes), Customer (8 routes)
- [x] Construction & Handover 11-step E2E against `sriramcity_db`
- [x] PostgreSQL `pg_dump` backup + `sriramcity_restore_test` restore drill
- [ ] Scrub remaining `₹10,000` / `₹50,000` editorial copy in `EditorialSections.tsx` & `AboutPage.tsx`
