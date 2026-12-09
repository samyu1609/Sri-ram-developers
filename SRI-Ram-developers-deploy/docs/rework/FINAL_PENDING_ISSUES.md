# Final Pending Issues

This is an evidence-based closure list for the supplied master prompt. The project is **not fully complete or release-ready**.

## Legal, company-source, and account blockers

- The original company PDF was not present in the supplied ZIP. Company registration, project approvals, statutory status, property inventory/photos, company history and current operating sectors must be checked against original records before publication. Hard-coded invented approval references and offline example plots were removed from public UI; public availability now depends on API data and the approval strip depends on published verified documents.
- Privacy Policy and Terms need company/legal-approved text and a named data controller/contact. Do not publish invented terms.
- Password reset requires approved email/SMS delivery configuration and a verified recovery policy. No recovery provider is configured.
- Binary/team progression and referral commissions conflict with repository legal clarifications and remain disabled pending written business/legal approval.

## Implementation gaps

- Four distinct operational portal experiences and complete required page sets are still incomplete. Role-aware menus/routes exist, but not every requested module has verified CRUD, history, export, notifications, or authorized reports.
- Public Gallery and full property detail experience are incomplete; project photos and plot inventory require authentic source records.
- Payment milestones, ownership lifecycle, double-booking guarantees and the construction 11-step workflow need complete integrated workflow verification. Existing modules and selected tests do not prove end-to-end operation.
- Translations, accessibility, desktop/tablet/mobile layouts, planet-intro animation/audio/fallbacks, and public enquiry journeys have not been verified in a real browser.
- Authentication journeys for every role, logout/session expiry, brute-force handling, password recovery, private documents and complete API permission matrix remain unverified.

## Environment/production verification

- Migration chain: historical initial migration fails under SQLite because of existing dialect-specific DDL. The new migration passed an isolated SQLite upgrade when stamped at `8c4d2e5f1a90`; verification on target PostgreSQL remains pending because production-like DB credentials/environment are unavailable.
- No isolated backup-and-restore drill was run. Production environment variables, secrets, uploads, CORS, logging, token policy, deployment rollback, and test-account exclusion are not verified.
- Frontend build passes but Vite warns the main minified JS bundle is approximately 2,038 kB, over the 500 kB advisory. Bundle splitting remains.
- End-to-end browser testing was not run. The latest full test evidence is `python -m pytest -q`: 19 passed; `npm run build`: passed.
