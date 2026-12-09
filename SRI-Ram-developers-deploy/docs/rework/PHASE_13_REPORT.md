# Phase 13 – Multilingual and Responsive QA

## Static checks and fixes

- Compared the public `LanguageContext` dictionaries: English, Tamil and Hindi each contain 116 keys with matching key sets; no Unicode replacement character (`U+FFFD`) was found in those entries.
- Verified font stacks include Tamil and Devanagari fallbacks (`Noto Sans Tamil`, `Noto Serif Tamil`, `Noto Sans Devanagari`, `Noto Serif Devanagari`). Styles include reduced-motion handling and horizontal overflow support for wide tables.
- Corrected public copy with empty company-registration parentheses, a malformed English sentence, unsupported 30-year/title-check claims, and 100% loan-feasibility promises. Updated English, Tamil and Hindi versions to state that lending depends on lender criteria and records should be reviewed.
- Removed unsupported investment/commission/level menu entries from the authenticated navigation. Renamed the network page label to “Authorized Network” to match the approved hierarchy model.

## Findings and uncompleted verification

- Authenticated portal code has 240 distinct `pt()` translation keys while `portalMessages.ts` defines only 73 keys. The remaining portal strings fall back to English; a fully translated portal in Tamil/Hindi is therefore incomplete. Hard-coded copy also exists in role dashboards and operational pages.
- No public/authenticated route-by-route language or layout test was run. Chrome device emulation at 360, 390, 768, 1024, 1440 and 1920 px was not performed because the local preview timed out in the in-app browser.
- No responsive screenshots were captured. No assertion is made about overflow, tree/chart layout, planet animation, image loading, or the keyboard/focus experience at those viewports.

## Status

| Check | Status | Evidence |
|---|---|---|
| Public translation key parity and Unicode scan | PASS (static) | 116 matching keys in each language; no replacement characters. |
| Public malformed/unsupported claims | PASS (targeted fixes) | English, Tamil and Hindi content corrected in `LanguageContext.tsx`. |
| Authenticated portal language completeness | FAIL | 167 of 240 portal keys lack a Tamil/Hindi dictionary entry and fall back to English. |
| Tamil font fallback | PASS (static) | Noto Sans/Serif Tamil and Devanagari stacks present. |
| Six viewport sizes in Chrome | BLOCKED | Local preview returned `ERR_CONNECTION_TIMED_OUT`. |
| Responsive screenshots | BLOCKED | No browser page was available to capture. |
