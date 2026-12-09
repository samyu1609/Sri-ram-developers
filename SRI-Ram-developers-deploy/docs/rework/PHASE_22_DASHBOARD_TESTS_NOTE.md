# Phase 22 part 1 - dashboard tests
File `backend/tests/test_phase22_dashboards.py` - 18 tests, all passing: access control per role + anonymous, no role switch,
no-store header, date-range validation / IST boundaries, Admin KPIs equal the rows inserted (including out-of-range
exclusion, refunds, pending queue, plots), wide-range inclusion, paginated / searchable Leader portfolio, audit alert
rules and value hiding, Leader own-data / 128 capacity / OTP-verified contact matching / authorised-only own bookings,
Member own-money-only ledger + receipt only after verification, Staff assigned-only work, payment queue for ACCOUNTS only,
masked registration queue.
Run: `pytest backend/tests/test_phase22_dashboards.py`
