# Phase 22 - Report export (PDF / print / Excel): test plan

**Status: built in Part 2 (server side), tests written but NOT yet run** (`test_phase22_meetings_reports.py`; the pure rendering part `test_phase22_report_render.py` WAS run: 9 passed). Cases E1-E12 below map to tests marked with the same E-number. Front-end export buttons are not built yet.
(The existing front-end exports - `exportRowsToExcel`, `printCorporateReport`, `FullScreenReportPreview` - run in the
browser on whatever rows the page already holds and apply no masking or role check; they must not be reused for sensitive data.)

## Rules
1. Exports are produced by the **server** from the same query the screen uses, so a user cannot export more than they can see.
2. Permission per report and per role (`reports:export_<name>`); Admin / Accounts financial reports, Leader own-portfolio
   report only, Member own ledger / receipts only, Staff assigned work only. Director read-only summaries.
3. Masking before rendering: Aadhaar -> last 4, PAN -> `ABCDE****F`, mobile -> last 4, bank account -> last 4;
   full values only where the role has an explicit unmasked permission, and every unmasked export is audited.
4. Every export writes an audit row (who, report, filters, row count, format, IP). Row cap and rate limit per user.
5. Spreadsheet-injection safe: cells starting `= + - @` are prefixed with `'`.
6. Money is formatted from `Decimal`; Indian grouping; dates in IST with the filter range printed on the report.

## Test cases (to write once the endpoints exist)
| # | Case | Expected |
|---|---|---|
| E1 | Member exports own ledger | only own rows; receipts numbers shown; phone masked |
| E2 | Member requests another member's report id | 403/404, nothing generated |
| E3 | Leader exports portfolio | only own 128-cap portfolio; Aadhaar/PAN masked |
| E4 | Staff requests payment report without permission | 403 |
| E5 | Accounts exports collections for a date range | totals equal the SQL sum of VERIFIED minus refunds in range; boundaries inclusive |
| E6 | Admin export with `unmasked=true` without permission | refused; with permission -> audited |
| E7 | Cell `=HYPERLINK(...)` in a name | written as text, not a formula |
| E8 | PDF, Excel, print view show the same rows and totals | identical counts / totals |
| E9 | Empty result | valid file with headers and "No records" |
| E10 | Over the row cap | 413 / clear message, no partial file |
| E11 | Export audit | one audit row per export with filters and row count |
| E12 | Filename | letters, digits, space, `. _ -` only |
