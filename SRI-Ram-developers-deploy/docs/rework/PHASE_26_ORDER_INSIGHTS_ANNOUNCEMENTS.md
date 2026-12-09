# Phase 26 - Order-wise Leader No., attendance rule, insights, announcements, statement

Status: code written, NOT yet run. Run `pytest backend/tests` (new file `test_phase26_order_insights.py`), `npm run test:i18n`, `npm run build` locally before use.

* Order-wise Leader No. (`leader_accounts.order_no`): given at the first VERIFIED joining fee, 1, 2, 3 ... in verification order. The SL-/SM- IDs are unchanged (created with the Leader). Never changes after a refund.
* Attendance: `LEADER_STAGE_MIN_ATTENDANCE_PERCENT` default 75 -> 100 (every counted meeting; EXCUSED not counted). Commission still stays on hold after a missed meeting.
* Insights (`GET /leader/insights`): payment-due list (stage milestones past due) and team health score = team built 30% + on-time payments 30% + attendance 40%. No returns/profit figures.
* Announcements: Admin `POST/GET /admin/announcements`, `POST .../{id}/withdraw`; Leader `GET /leader/announcements`; Member `GET /member/announcements`.
* Statement: `GET /leader/statement.pdf?year=` month-wise gross / TDS / net. Not a TDS certificate.
* Migration `l8m9n0o1p2q3` (head). Backfills order_no for fees already verified.
* Not done from Part 6: QR/WhatsApp share, meeting agenda/minutes/QR attendance, real SMS/email provider, load test, bundle split, PostgreSQL staging.

## Part 6 additions (also not yet run)
* Meeting minutes: `PUT /admin/meetings/sessions/{id}/minutes` (Admin, after the session starts, audited); Leaders see them in their session data. Columns added to migration `l8m9n0o1p2q3`.
* WhatsApp share of the invitation link on the Leader Members page (QR already existed).
* Bundle split: `vite.config.ts` manualChunks (react, query, charts, 3d). Check `npm run build` output sizes.
* Load check: `PYTHONPATH=. python backend/scripts/load_test_tree.py --db sqlite:///load_test.db` (32 x 128). Use a PostgreSQL URL for staging.
* Still open: real SMS/email OTP provider (needs provider choice + credentials), PostgreSQL staging run, meeting QR attendance.
