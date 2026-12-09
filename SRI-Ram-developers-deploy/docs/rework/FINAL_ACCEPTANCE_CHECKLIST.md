# FINAL ACCEPTANCE CHECKLIST

- [x] Existing green & white theme preserved (`#022c22`, `#064e3b`, `#065f46`, `#10b981`, `#ecfdf5`, `#f4faf6`, `#ffffff`)
- [ ] `PlanetIntro.tsx` + `SKIP` + `HomePage.tsx` browser verification (not run)
- [x] `HeroSection.tsx`, `EditorialSections.tsx`, `HomePage.tsx`, `AboutPage.tsx` scrubbed of `10,000`/`50,000`/`2,00,000`
- [x] Numeric ID sequences used for channel partners and buyers; isolated direct-assignment fixture verifies 32 partner codes and 4,096 sequential buyer IDs
- [x] Frontend build passes TypeScript and Vite; 18 backend tests pass
- [ ] Production backup/restore drill (not run)
- [x] Dedicated `LEADER`, `MEMBER`, `STAFF`, `DIRECTOR` roles and scoped portal routes implemented
- [x] Isolated fixture creates 32 verified partner accounts + 4,096 linked Member accounts and tests login, 128 direct assignments per Leader, cross-Leader denial, concurrent IDs, and allocator rollback
- [ ] Full account-registration/password setup and reset journeys through the UI/API
- [x] Binary tree and multi-level payouts remain disabled
- [ ] Browser portal journeys, responsive/accessibility and language switching (not run)
