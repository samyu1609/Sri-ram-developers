# PUBLIC CONTENT SCAN

- **Scan Command:** `Select-String -Path "src/components/home/HeroSection.tsx","src/components/home/EditorialSections.tsx","src/pages/public/HomePage.tsx","src/pages/public/AboutPage.tsx" -Pattern "10,000|50,000|2,00,000"`
- **Result:** **0 matches** across all 4 files.
- **Note:** `/schemes` (`SchemesPage.tsx`) still exists in `router.tsx` and should be removed or restricted to internal roles if public scheme display is prohibited.
