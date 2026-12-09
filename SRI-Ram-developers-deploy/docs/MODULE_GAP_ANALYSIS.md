# SRI RAM CITY – MODULE GAP ANALYSIS

## 1. Complete Module Evaluation Matrix

| Business Module | Functional Requirement | Current Implementation State | Classification |
| :--- | :--- | :--- | :--- |
| **1. 3D Planetary Intro** | WebGL solar system with Sun + 8 planets, axial rotation, orbits, zoom into Earth, and static brand card with next/right-click navigation. | Implemented in `PlanetIntro.tsx` using Three.js with pure-white lighting, emissive shaders, 3,500 stars, and static company card. | **Fully Implemented & Verified** |
| **2. Public Presentation** | 16-section story-driven corporate showcase in English & Tamil with authentic Perundurai credentials. | Implemented in `HomePage.tsx` with all 16 sequential sections and bilingual `LanguageContext.tsx`. | **Fully Implemented & Verified** |
| **3. Geotechnical Soil Center** | 8 soil classifications with allowable bearing pressure, drainage, testing guidelines, and test booking form. | Implemented in `SoilInfoPage.tsx` and homepage section, backed by `/api/v1/soil`. | **Fully Implemented & Verified** |
| **4. Civil Construction Guide**| 15 civil engineering stages from land audit to handover + 11 building material specs. | Implemented in `ConstructionGuidePage.tsx` and homepage section. | **Fully Implemented & Verified** |
| **5. Land Buying Guide** | Revenue records checklist (Patta, Chitta, A-Register, FMB, EC, Parent Deeds) + legal opinion warning. | Implemented in `LandBuyingGuidePage.tsx` and homepage section. | **Fully Implemented & Verified** |
| **6. Statutory Approvals** | Transparent public disclosure of DTCP (`DTCP/TN/ERD/2022/481`), TNRERA (`TN/10/Layout/2023/1029`), and Panchayat NOC. | Implemented in `ApprovalsPage.tsx`, backed by `/api/v1/documents/public-approvals`. | **Fully Implemented & Verified** |
| **7. Customer Enquiry CRM** | Public inquiry submission with instant reference generation and staff lead dashboard. | Implemented on homepage, contact page, and staff console, backed by `/api/v1/enquiries`. | **Fully Implemented & Verified** |
| **8. Free Site Visit Booking** | Booking with preferred date/slot and Perundurai Bus/Train transit pickup. | Implemented in property modals and homepage, backed by `/api/v1/site-visits`. | **Fully Implemented & Verified** |
| **9. Walk-in Registration** | Form based on PDF Page 12 capturing biographics, KYC, Bank IFSC, and Nominee details. | Implemented in `SchemesPage.tsx` and admin queue, backed by `/api/v1/membership/apply`. | **Fully Implemented & Verified** |
| **10. Scheme Tier Management**| 6 documented tiers (₹10k to ₹200k) with 1500 sqft residential land entitlement and 7 progression steps. | Configured in `membership_plans` and `stage_configurations` (42 records), backed by `/api/v1/membership/schemes`. | **Fully Implemented & Verified** |
| **11. Referral Binary Tree** | 1:2 binary tree with `LEFT` and `RIGHT` branch placement, sponsor verification, and genealogy visualization. | Implemented in `MemberDashboard.tsx`, backed by `/api/v1/referrals/tree`. | **Fully Implemented & Verified** |
| **12. Financial Passbook** | Double-entry ledger with payment receipt submission and administrative verification into `financial_transactions`. | Implemented in `Financials.tsx`, backed by `/api/v1/financial`. | **Fully Implemented & Verified** |
| **13. Statutory Plot Allocation**| 5 distinct ownership states (`ENQUIRY`, `RESERVED`, `PROVISIONAL_ALLOCATION`, `PURCHASE_COMPLETED`, `REGISTERED_OWNERSHIP`). | Implemented in `MyPlots.tsx` and `LandManagement.tsx`, backed by `/api/v1/land-allocation`. | **Fully Implemented & Verified** |
| **14. Staff Governance** | Workforce directory with employee codes, designations, monthly salary, and lead allocations. | Implemented in `EmployeeManagement.tsx`, backed by `/api/v1/employees`. | **Fully Implemented & Verified** |
| **15. Regulatory Audit Trail** | Immutable row-level audit trail tracking action, user, IP, and JSON delta values. | Implemented in `AuditLogManagement.tsx`, backed by `/api/v1/audit`. | **Fully Implemented & Verified** |
| **16. Legal Safeguard Engine** | Automatic guaranteed returns and multi-tier payout distribution. | **Safely Gated.** Configured with `is_rule_enabled = False` in all 42 stage records until Indian legal/financial approval. | **Compliance Enforced** |

---

## 2. Identified Functional Gaps & Enhancements

1. **Enhanced Interactive Visual Hierarchy Tree:**
   - While the tree endpoint `/api/v1/referrals/tree` correctly generates the 1:2 binary hierarchy, we can enhance the visual frontend component in the Admin console (`/admin/referrals` or modal) with pan, zoom, expand/collapse, and detailed member inspector cards (showing verified payments, KYC status, and sponsor).
2. **Company Visit Registration Direct Form:**
   - Authorized staff can benefit from a dedicated "Walk-in Customer Registration" action within `/staff` and `/admin` allowing instant in-person onboarding.
3. **Stage Transition Approval Workflow:**
   - When a member meets the 1:2 qualifying direct referrals, provide a one-click "Approve Stage Qualification" action in the admin console.

