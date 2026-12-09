# Page Reference Matrix

**Review date:** 2026-12-04. The accessible reference pages were opened and their textual/layout structures reviewed. The two Behance URLs could not be opened by the reference reader. No screenshot capture or local screenshot comparison was performed; visual adaptation status remains **not verified**.

| Page | Reference opened | Layout pattern observed | Existing component | Status/adaptation |
|---|---|---|---|---|
| Planet intro | [NASA Eyes Solar System](https://eyes.nasa.gov/apps/solar-system/#/home), [NASA Eyes overview](https://science.nasa.gov/eyes/) | NASA overview accessible; interactive app content did not expose scene detail to the text reader | `frontend/src/components/3d/PlanetIntro.tsx` | No visual inspection; green/white brand reveal and fallbacks require browser verification. |
| Public home | [SOBHA](https://www.sobha.com/), [Behance real-estate landing](https://www.behance.net/gallery/176015399/Luxury-Realestate-Landing-page-design), [SOBHA Neopolis](https://www.behance.net/gallery/206108271/SOBHA-NEOPOLIS-Real-Estate-Landing-Page) | SOBHA navigation and company/business hierarchy accessible; both Behance references inaccessible | `HomePage.tsx`, `HeroSection.tsx`, `EditorialSections.tsx`, `PropertyShowcaseSection.tsx` | Existing components present; asset authenticity, content claims and responsive comparison not verified. |
| Login | [Authentication blocks](https://ui.shadcn.com/blocks/authentication), [Login blocks](https://ui.shadcn.com/blocks/login) | Simple centered form and two-column cover-image variant | `frontend/src/pages/auth/LoginPage.tsx` | Existing green/white styling; visual, auth and responsive checks outstanding. |
| ERP dashboard | [Dashboard blocks](https://ui.shadcn.com/blocks/dashboard) | Sidebar, charts, cards and data table composition | `AdminPortalLayout.tsx`, dashboard and ERP pages | Existing components are present; role separation and data sourcing require verification. |
| Sidebar | [Sidebar blocks](https://ui.shadcn.com/blocks/sidebar) | Navigation grouped by section with sidebar controls | `frontend/src/components/layout/AdminPortalLayout.tsx` | Existing layout reused; mobile and keyboard interaction not verified. |

The reference URLs inform layout only. No colors were copied from references; the existing CSS variables in `frontend/src/index.css` remain the source for the current green and white palette.
