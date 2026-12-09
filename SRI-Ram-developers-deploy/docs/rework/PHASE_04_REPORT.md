# Phase 4 — Premium Real Estate Homepage Rework

## Status

**Partial.** The homepage rework and production build are complete. Chrome CTA/form verification and requested screenshots remain pending because the local preview was unreachable in the browser session and the native Chrome window reported concurrent user input during navigation. No browser pass or screenshot capture is claimed.

## Changes made

- Recreated `frontend/src/components/home/HeroSection.tsx` with a full-bleed architectural hero, a local property image, responsive layout, green overlays, English/Tamil/Hindi copy, an API-backed properties route, a site-visit callback, and the existing replay-intro action. The hero labels the architectural photograph as illustrative.
- Reordered the homepage in `frontend/src/pages/public/HomePage.tsx`: hero, company introduction, company profile, published property records, live inventory discovery, business areas, construction services, and published credentials. Existing enquiry, plot-reservation and site-visit mutations remain connected to `enquiryApi`, `landApi`, and `siteVisitsApi`.
- Removed invented property defaults from home enquiry/site-visit flows. General site visits use a generic label; property enquiry notes include only fields returned by the property API.
- Updated `frontend/src/components/home/PropertyShowcaseSection.tsx` to display only API-returned property details and images. Missing image/location/area/road-width values are no longer filled with stock photos or assumed values. Facility badges require an explicit API `true` value. The Enquire action now opens the homepage enquiry flow, which submits through the backend enquiry API.
- Replaced `frontend/src/components/home/EditorialSections.tsx` with company heritage and construction/service-area sections using the supplied company identity and address, without unsupported project, certification or operational claims.
- Replaced the old 8-vertical promotional grid in `frontend/src/components/home/SixStepSchemesSection.tsx` with six neutral activity areas: property development, construction, agriculture/farm projects, solar, wind and EV mobility. Copy explicitly avoids claiming specific completed projects.
- Removed the local-only newsletter subscription UI and redirected the footer enquiry links to the API-backed enquiry form in `frontend/src/components/layout/MainLayout.tsx`.
- Removed the legacy engineering knowledge hub and plot-cost/EMI calculator from this homepage composition so the page stays focused on the requested property-development story. Their separate pages/components remain available outside this homepage.
- Removed the footer link to the deleted `/schemes` page.

## Backend/API wiring

- Property discovery continues to fetch through `landApi.getLands` and routes to `/properties`; the live plot map remains API-backed.
- Enquiry CTA flows use `enquiryApi.submitEnquiry` from the existing homepage mutation.
- Site visit CTA flows use `siteVisitsApi.bookSiteVisit` through the existing modal workflow.
- Reservation actions retain the existing authenticated reserve endpoint or unauthenticated enquiry request.
- No API contract or backend code was changed in this phase.
- No test enquiry, reservation or site-visit records were submitted.

## Verification

| Check | Result | Evidence |
|---|---|---|
| TypeScript + Vite production build | Passed | Final `npm run build` — 1,841 modules transformed; Vite build completed in 13.89s. |
| Bundle size | Warning | Main minified JS bundle is about 1.95 MB (501.46 KB gzip), above Vite’s 500 KB advisory threshold. |
| Chrome visual inspection | Pending | In-app preview tabs returned connection failure/refusal. The native Chrome window showed user input during navigation, so the browser interaction was stopped. |
| CTA and form interaction checks in Chrome | Pending | No form was submitted and no end-to-end interaction result is claimed. |
| Screenshots / recording | Pending | No usable browser screenshot or recording was captured in this run. |
| Responsive/mobile Chrome check | Pending | Browser preview unavailable. |

## Remaining work

1. Open the project preview in Chrome from a reachable local origin and inspect desktop/mobile rendering.
2. Exercise the Properties link, property enquiry entry point, hero site-visit modal, contact form validation and live property discovery in Chrome. Avoid submitting business-record forms unless a safe test environment is used.
3. Capture and save desktop and mobile screenshots; attach the paths here after capture.
4. Consider splitting the existing large frontend bundle if desired; this is an advisory and did not fail the build.

## Completion table

| Requirement | Status |
|---|---|
| Premium homepage redesign and section sequence | Completed |
| Existing green theme preserved | Completed |
| No invented property records or unsupported credentials in revised homepage content | Completed |
| Property discovery, enquiry and site-visit actions use existing API flows | Completed in source; browser verification pending |
| Chrome CTA/form testing | Pending |
| Screenshot deliverables | Pending |
