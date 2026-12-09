# Phase 15 — Translation Check

**Status: PASS for the added portal-message scope; full-route language QA remains NOT TESTED.**

- Added 240 literal portal message entries in Tamil and Hindi in `frontend/src/i18n/portalMessages.ts`.
- Added `frontend/scripts/check-translation-parity.mjs` and the `test:i18n` script.
- Evidence: `npm run test:i18n` passed with 240 English fallbacks and Tamil/Hindi entries, no empty values, and no replacement characters.
- The checker covers literal `pt()` references. It does not prove every dynamically-selected translation or every public/authenticated route is translated correctly. Chrome route/language visual review is pending.
