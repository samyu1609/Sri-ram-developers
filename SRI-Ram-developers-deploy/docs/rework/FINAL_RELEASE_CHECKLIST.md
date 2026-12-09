# Final Release Checklist

**Decision: NO-GO**

## Verified in this run

- [x] Frontend production build passes from the source checkout and fresh extracted ZIP (large chunk warning remains).
- [x] Fresh extracted ZIP `npm ci`; 177 packages installed and npm reported 0 vulnerabilities.
- [x] Backend unit/API suite: 27 passed.
- [x] Comprehensive isolated SQLite verification: all 10 ERP suites pass.
- [x] Backend runtime smoke: health, docs and OpenAPI return HTTP 200 using in-memory SQLite.
- [x] Vite frontend smoke: homepage returns HTTP 200.
- [x] Python compile check and diff whitespace check pass.
- [x] No production data or live schema was changed.
- [x] Upgrade migration is additive, existence-checked and covered by isolated SQLite legacy-row/repeatability tests; downgrade fails closed.
- [x] Final ZIP excludes actual `.env` and SQL/database backup files.

## Still required before release

- [ ] Validate the additive `7b3c9e1a4f20` upgrade and restore drill on a restored PostgreSQL clone; reconcile existing physical schema drift before production use.
- [ ] Verify actual production schema drift and migration state on an approved read-only connection; do not apply migrations until reconciliation is signed off.
- [ ] Complete Chrome desktop/mobile role journeys, console/network checks, and save before/after/responsive screenshots.
- [ ] Complete remaining authenticated Tamil/Hindi translations and route-by-route layout review.


- [ ] Run a repository secret scan and rotate any deployed shared credentials.
- [ ] Reconcile source PDF financial tables when the PDF is available.
- [ ] Review all role/API ownership combinations and ERP button flows.

No deploy or push was performed in this run.





