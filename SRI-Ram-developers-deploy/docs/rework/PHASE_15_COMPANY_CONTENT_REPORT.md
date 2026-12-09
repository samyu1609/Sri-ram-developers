# Phase 15 — Company Content and Scheme Exclusion

## Source comparison

The supplied `docs/pdf_extracted_text.txt` lists the company name/address/domain, the business areas on PDF page 3 (agriculture, solar plants, wind mills, EV chargers, EV bikes/cars, farm houses, exports), and the `2012/357` reference near the end. `docs/CLIENT_REQUIREMENTS.md` additionally states the phone number and address. The requirements document contains other claims (for example approvals, highway corridor, construction specifics) that were not independently established by the supplied company profile.

## Changes

- Homepage business cards in `frontend/src/components/home/EditorialSections.tsx` now include the listed non-scheme activities and say current projects/services must be confirmed with the office. Images remain illustrative.
- `frontend/src/pages/public/AboutPage.tsx` shows the supplied company name and activity list. It labels `2012/357` as a reference from supplied documents and asks readers to confirm it before treating it as an official registration number.
- Public contact areas now use the supplied website instead of an email address not found in the source documents.
- No membership/scheme prices, joining amounts, referral ratios, commission examples, payout examples, guaranteed earnings, fake project metrics, approvals, or testimonials were added by this change.

**Content check status: PASS for listed company areas; source-verification caveats retained.** Full browser translation/render review remains pending.
