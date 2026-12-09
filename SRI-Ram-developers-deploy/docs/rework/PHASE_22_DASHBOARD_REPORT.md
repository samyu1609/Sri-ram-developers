# Phase 22 - Role dashboards, meetings, reporting: status report

The task was split in two. **Part 1 (this delivery)** = role dashboard APIs on real data + remaining notification events.
**Part 2 (next delivery)** = meetings / attendance, PDF / print / Excel exports, dashboard screens (charts, filters, bell).

## Part 1 - built and tested
`GET /api/v1/dashboard/{admin|leader|member|staff}` - one endpoint per role, each with its own role check (no `?role=` switch).
Responses are `Cache-Control: no-store`. Range: `date_from`, `date_to` (inclusive, **IST calendar days**, default last 30 days,
max 366, bad input -> 422). Queue KPIs (pending registrations / KYC / payment verification) are always "right now".
Every number is a SQL aggregate; money is a 2-decimal string. Source: `services/dashboard_service.py`, `endpoints/dashboard.py`.

| Role | Delivered |
|---|---|
| ADMIN (and read-only DIRECTOR) | total / active Leaders, Leaders at the 128 cap, assigned customers, pending registrations, pending Leader KYC, pending buyer KYC, pending documents, enquiries / site visits / bookings in range (by status), pending payment verification (count + amount), verified collections, approved refunds, net, refunds awaiting approval, plot availability (overall + per project), recent activity, audit alerts, **paginated + searchable Leader-wise portfolio summary**, chart series (collections / refunds by day, zero-filled; registrations, bookings, plots by status) |
| LEADER | own profile + reference ID, **"n / 128"**, pending registrations / KYC, customers' enquiries and site visits (matched only on OTP-verified contacts, same rule as Phase 20), upcoming visits, customer activity, own direct bookings **only if `bookings:read_own`**, notifications |
| MEMBER | profile / KYC / Leader, own bookings (agreed / paid / balance), own payment ledger (receipt number only after verification), document status, site visits, service requests (soil / estate / construction), notifications |
| STAFF / SALES_EXEC / ACCOUNTS | assigned enquiries + follow-ups (longest waiting first), assigned site visits, registration queue (needs `buyers:read`), KYC / document tasks for assigned buyers (needs `documents:read`), booking support (needs `bookings:read`), **payment verification queue only with `payments:verify`** (otherwise `{"authorized": false}` and it is never queried), daily work summary (today, IST) |

### Rules that are enforced (and tested)
* Scope comes from the token: no id from the client can widen it; extra query parameters are ignored.
* No Aadhaar / PAN / bank / password / token / document file location in any dashboard response; mobile numbers masked;
  audit rows return action / entity / actor / time only - never old or new values.
* **Audit alert rule** (it was undefined before): the fixed list `AUDIT_ALERT_RULES` in `dashboard_service.py`
  (failed login, refresh-token reuse, sensitive-data reveal, bank detail change, role change, refund request, reassignment,
  rejection, payout, export) with LOW / MEDIUM / HIGH severity. Change that list to change the rule.

### Not built yet (Part 2) - reported honestly, not faked
* **Meetings, attendance, absence follow-up** - no table / API yet. The Leader dashboard returns
  `meetings: {"available": false}` and `reports: {"available": false}`. Hard rule for Part 2: no code path may block,
  reduce or confiscate commission because of absence.
* **PDF / print / Excel export** with masking - see `PHASE_22_REPORT_EXPORT_TESTS.md` (test plan only).
* **Dashboard screens**: the existing React dashboard pages still use their older data; only the typed client
  `dashboardApi` (`frontend/src/services/api.ts`) was added. KPI cards, charts, date-range / filter UI and the
  switch-over are Part 2. The header bell still reads the older `/auth/notifications`; moving it to `notificationsApi` is Part 2.
* E-mail / SMS / push: still not built (no provider configured -> nothing is sent).

### Known limits
* Chart series by day are grouped in Python from rows inside the range (<= 366 days). Fine at this size; move to SQL
  `GROUP BY` if collections reach hundreds of thousands per year.
* `/notifications` `date_to` still uses UTC days; dashboards use IST days. Align in Part 2.
* Frontend was not compiled or opened in a browser in this delivery.

## Questions for Part 2
1. Meetings: one-off or recurring weekly? Which Leaders are invited (all active, or groups)?
2. Which roles may export which report, and who may see unmasked values?

## Part 2 status (see PHASE_22_PART2_REPORT.md)
Built (backend): meetings / attendance / absence follow-up, server-side report export, Leader dashboard `meetings` and `reports` blocks now real.
Still not built: dashboard screens (KPI cards, charts, filters), header bell switch-over, report/meeting UI pages, e-mail / SMS / push.
