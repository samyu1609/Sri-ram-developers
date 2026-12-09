# Final End-to-End Test Report (working evidence)

| Check | Command/environment | Result |
|---|---|---|
| Frontend TypeScript and production bundle | `npm run build`, frontend directory, local Node/npm | Passed on 2026-12-04. Vite warns the main JS chunk is 2,036.49 kB minified (522.62 kB gzip), above its 500 kB advisory. |
| Backend suite | `python -m pytest -q`, project root, isolated test fixtures | 19 passed in 42.81 seconds on 2026-12-04, including the isolated 32 × 128 direct assignment and STAFF assignment-scope tests. A plain `pytest -q` invocation from the root fails collection because this environment does not put the package root on `sys.path`; `python -m pytest -q` is the verified invocation. |
| Public fake approval fallback audit | Source search and code review | Removed hard-coded approval number fallbacks and fabricated offline plot inventory. Public map now shows API records only; public trust strip shows only returned documents. Browser confirmation remains pending. |
| Additive allocator/staff migration | Alembic against disposable SQLite stamped at `8c4d2e5f1a90` | Passed: `assigned_staff_id`, its FK/index, and `id_sequences` were created. This does not validate the historical migration chain or target PostgreSQL. |
| Website intro-to-home in real browser | Not run | Pending. |
| Four-role login, logout, session expiry and role isolation | Not run end-to-end | Pending; roles/routes implemented, browser journey not verified. |
| Enquiry and site visit | Not run end-to-end | Pending. |
| Payment, property, land, construction workflows | Selected backend tests only | Partial. Full integrated journey pending. |
| 32 verified partners / 4,096 directly assigned buyers | `test_32_verified_partners_with_128_direct_buyer_assignments`, isolated SQLite | Passed; sponsor relationships and payouts are not part of the fixture. |
| Desktop/tablet/mobile and language switching | Not run | Pending. |

The build and backend test results do not establish end-to-end completion. No production data was used or changed.
