# Phase 12 – Role-Specific Portals

## Implemented

- Member and legacy Customer dashboard routes now render a real buyer portal backed by the current user’s buyer profile, own bookings, own payment history and scoped sponsor/tree API. Removed sample tier, joining amount, land-entitlement promise, binary recruitment and earnings display from that dashboard. Loading, API error and empty states are present.
- Leader dashboard now displays the actual Leader ID/reference ID from the verified channel-partner API, assigned direct booking and brokerage data, Leader-scoped network results, and assigned member applications. Review actions use the existing server-side Leader review API; Admin still performs final KYC approval.
- Staff dashboard now uses assigned enquiry/site-visit APIs and the employee assignment endpoint, with loading and error states. Added the missing `/staff/enquiries` route so its existing enquiry CRM link resolves.
- Member dashboard links navigate to the existing profile, land, payment and permitted network routes. Legacy customer paths with sample investment/level/commission dashboards are no longer exposed and redirect to the property portal.
- Portal backend APIs were left as the authorization boundary; browser role selection is not treated as authorization.

## Verification and limitations

- `npm run build` — passed (TypeScript + Vite production build); Vite reports a large JavaScript chunk warning.
- `python -m pytest backend/tests -q` — **25 passed**. This includes existing authorization and booking/payment coverage, but does not exercise every role endpoint directly.
- The local preview could not be opened in the in-app browser (`net::ERR_CONNECTION_TIMED_OUT`); no Chrome portal walkthrough, screenshots, or screen recordings were captured.
- Role dashboard components compile, but direct live testing of Leader, Member and Staff credentials, cross-Leader IDOR, unrelated Member access, staff financial boundaries, expired sessions, and every page action remains pending. The existing member profile/land subpages and the broader legacy route set were not fully redesigned or individually audited in this phase.

## Status

| Requirement | Status | Evidence / remaining work |
|---|---|---|
| Leader experience | Partial | Real Leader profile, scoped network, assigned review list and bookings wired; needs browser and direct API security verification. |
| Member experience | Partial | Buyer-scoped profile/bookings/payments/sponsor view; profile, document, notifications and support subpages need end-to-end validation. |
| Staff experience | Partial | Assigned CRM and employee assignment views; property task/report workflow still needs full implementation and testing. |
| API ownership and data exposure | Pending verification | Existing scoped endpoints used; no direct IDOR/cross-account test suite was run for all portals. |
| Chrome screenshots / mobile visual test | Pending | Browser preview was unreachable; no screenshots captured. |
