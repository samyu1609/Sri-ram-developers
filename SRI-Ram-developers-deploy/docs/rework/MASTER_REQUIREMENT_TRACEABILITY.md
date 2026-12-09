# Master Requirement Traceability (working status)

| Requirement group | Source | Implementation evidence | Current result |
|---|---|---|---|
| Company identity and theme | User brief; `frontend/src/index.css` | Green tokens `--brand-50`–`--brand-950`, `--page-bg`, `--card-bg` | Implemented; theme drift and visual verification pending. |
| Intro and public pages | User brief | `PlanetIntro.tsx`, `HomePage.tsx`, `router.tsx`, `pages/public/*` | Partial; browser/route coverage and several requested pages pending. |
| Public financial restriction | User brief; legal clarifications | `/schemes` redirect; `/membership/schemes` admin guard; `test_security_rules.py` | Partial; residual legacy copy/data remains in frontend source/bundle. |
| Four-role portals | User brief; role matrix | `/admin`, `/leader`, `/member`, `/staff` routes; role permissions and seeded roles | Implemented with role-scoped routes; complete browser journeys and endpoint matrix remain unverified. |
| 32 Leaders × 128 Members | User brief; legal clarifications | `test_security_rules.py::test_32_verified_partners_with_128_direct_buyer_assignments` | Passed in isolated SQLite: 32 verified partners × 128 directly assigned buyer profiles; no binary tree or payout logic. |
| Role security | Role matrix | `core/roles.py`, `api/deps.py`, endpoint guards | Partial; role escalation check plus 18 backend tests; full endpoint matrix not run. |
| Payments and stage rules | Scheme and legal docs | `financial.py`, `stages.py`, selected security tests | Partial; full stage/legal reconciliation and workflow evidence pending. |
| Land/property/construction | User brief | `land.py`, `land_allocation.py`, `construction.py`, construction test | Partial; isolated selected tests only. |
| Translation/responsive/accessibility | User brief | public language branches, `i18n/portalMessages.ts`, responsive classes | Not fully verified. |
| Production readiness | User brief | `core/config.py`, `scripts/backup_db.ps1` | Partial; no deployment config, restore drill or production environment verification. |

Classifications use source code and executed evidence. Existing documentation assertions were not treated as proof.
