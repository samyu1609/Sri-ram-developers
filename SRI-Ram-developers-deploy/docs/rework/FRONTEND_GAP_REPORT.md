# Frontend Gap Report

**Status:** Static source audit. Browser execution was attempted but did not reach the local site; no screenshot, browser console, network panel or role journey is claimed.

## Public pages and homepage

- `frontend/src/router.tsx:101-115`: public routes are Home, Properties, About, Contact, Soil Info, Construction Guide, Land Buying Guide, Approvals, Schemes redirect, Unauthorized and 404. Missing requested routes: Gallery, individual property detail, Privacy Policy and Terms.
- `frontend/src/pages/public/HomePage.tsx` composes imported home sections, enquiry form and footer. It is a large component; source review cannot verify displayed order, responsiveness, duplicate content, live API status, or CTA outcomes.
- Home component families coexist in `components/home/` (`EditorialSections`, `SixStepSchemesSection`, `SocialProofAndTeamSection`, `WelcomeMessageSection`, `EngineeringKnowledgeHub`, `PropertyShowcaseSection`, `LegalApprovalTrustStrip`, `LivePlotAvailabilityMap`) plus content in `frontend/src/data/homeContent.ts`. No single documented canonical content source is established.
- `LivePlotAvailabilityMap.tsx` / `PropertyShowcaseSection.tsx` depend on land APIs. Their success/error/empty states, layout data and action buttons were not clicked or network-verified.
- Old `commission`, `tree`, membership and stage modules remain in the route/import graph. Public `/schemes` redirects, but source strings in portal modules remain part of the client application; a browser bundle/network exposure audit was not performed.
- Legacy extracted PDF financial language conflicts with `LEGAL_AND_BUSINESS_CLARIFICATIONS.md`; do not render it as a current approved offer or guarantee.

## Planet intro

- `frontend/src/components/3d/PlanetIntro.tsx:302-305` detects `prefers-reduced-motion` and auto-completes/skips unless forced replay. The source contains a multi-planet scene, phase/camera motion, Skip, audio unlock/mute, mobile pixel-ratio handling, resize handling and cleanup (`:1022-1045`, including animation cancel, event removal and renderer disposal).
- `solarAmbient888.ts` is the local audio source; playback, fade behavior, browser gesture restrictions and licensing were not tested/verified.
- A WebGL renderer is constructed around `PlanetIntro.tsx:352`; no explicit construction exception/context-loss fallback is evident in that initialization path. Failure may interrupt intro mount.
- No planet animation, texture loading, Earth approach, company reveal, skip/replay, mobile, reduced-motion or cleanup behavior was run in a browser.

## Login and role routes

- `LoginPage.tsx` uses `AuthContext.login`; `authService.ts:27-55,142-260` has backend auth and also local configured account/local credential branches. That creates a UI-only authentication path and conflicts with backend-only authentication. Exact credential literals are omitted.
- `ForgotPasswordModal.tsx:14-23,38-59` uses a client timeout and then claims a reset token was dispatched. `backend/app/api/v1/endpoints/auth.py` has no reset endpoint.
- `router.tsx:139-247` uses `PortalLayout` for Admin, Leader, Director, Staff, Customer and Member. Current coverage: Leader dashboard/land; Member dashboard/profile/land/payments; Staff dashboard/customers/payments/verification/land; Director dashboard/land/reports. Admin has substantially more routes. This is partial coverage of requested portals.
- `RoleGuard.tsx:16-51` is a frontend redirect/role check and does not secure APIs. Admin is allowed into several non-admin portal roots; clarify whether that is intentional.
- Parallel layout components include `AdminLayout`, `AdminPortalLayout`, `PortalLayout`, `PortalShell`, `DashboardLayout`, `MainLayout` and `AuthLayout`. Their responsibilities and design contract are not consolidated.
- Frontend `permissionService.ts` does not match backend `core/roles.py` exactly; frontend STAFF rights include broad payment/team capabilities. API security must be authoritative.

## Theme, translations, responsive and accessibility

- `frontend/src/index.css` has `--brand-50`…`--brand-950`, `--page-bg`, `--card-bg`, `--border`; `frontend/tailwind.config.js` maps them. It also defines action colors blue/dark/red and legacy aliases. Many components use hard-coded colors, so a green/white page-wide visual guarantee is not established by tokens alone.
- `LanguageContext.tsx` includes English, Tamil and Hindi dictionaries/fallbacks. Full route/error/form/notification/report key coverage, language switch state preservation and Tamil/Hindi rendering are unverified.
- Responsive utility classes and a mobile planet pixel ratio exist, but no viewport was visually inspected. Keyboard focus, contrast, semantics, screen-reader labels, table overflow and mobile dialog behavior remain unverified.
- Dead button/link checks require interaction; no `onClick`, API action, modal, download, or error state was exercised. Static source inspection is not proof that buttons work.

## Recommended corrections (not applied; audit-only)

1. Remove frontend local credential authentication; only accept backend-issued sessions. Implement real password recovery with rate limiting and verified delivery.
2. Create one authoritative role/permission matrix and add server-side coverage for every sensitive action.
3. Add legal pages only from approved legal copy and authentic property/gallery data; remove dead CTAs.
4. Add WebGL/context-loss fallback and browser-test audio, skip/replay, reduced-motion, mobile and Earth/company reveal.
5. Consolidate redundant layouts/content; consider route-level code splitting; test responsive/accessibility in browser.
6. Use a dedicated Chrome window to record screenshots, console errors and network/API failures for public and authorized role journeys.
