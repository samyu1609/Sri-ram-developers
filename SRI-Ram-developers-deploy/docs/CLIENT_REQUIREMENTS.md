# SRI RAM CITY – CLIENT BUSINESS REQUIREMENTS SPECIFICATION

## 1. Executive Summary & Company Profile

**Company Name:** SRI RAM CITY HOME DEVELOPERS (ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்)
**Incorporation / Government Registration:** Reg: 2012/357
**Registered Corporate Office:** Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Erode District, Tamil Nadu
**Direct Contact / Mobile Desk:** +91 97916 66137
**Official Digital Portal:** sriramcityhomedevelper.com
**Core Enterprise Sectors:**
1. Residential Plotted Gated Townships (DTCP & TNRERA Sanctioned)
2. Eco-Friendly Farm Houses & Managed Agricultural Groves
3. Renewable Energy Projects (Commercial Solar Plants & Wind Energy Allocations)
4. Turnkey Civil Construction & Structural Engineering
5. EV Mobility Plazas along the NH-544 Salem-Cochin Highway Corridor

---

## 2. Business Objectives & System Architecture

The client requires a unified, production-ready, enterprise-grade platform serving two distinct operations:

```
+-----------------------------------------------------------------------------------------+
|                                    SRI RAM CITY PLATFORM                                |
+--------------------------------------------+--------------------------------------------+
|        1. PUBLIC DISCOVERY PLATFORM        |     2. ENTERPRISE OPERATIONS & MEMBERSHIP  |
|  - 3D Cinematic Solar System Introduction  |  - Lead & Walk-in Company Visit CRM        |
|  - 16-Section Story-Driven Company Showcase|  - Staff-Assisted Member Registration      |
|  - Geotechnical Soil Information Centre    |  - 6-Tier Scheme Lifecycle Governance      |
|  - 15-Stage Civil Construction Guide       |  - 1:2 Binary Referral Tree & Placement    |
|  - Statutory Land Buying Title Audit Guide |  - Double-Entry Payment & Passbook Ledger  |
|  - DTCP / TNRERA Verified Documents Center |  - 7-Step Progression Matrix Tracking      |
|  - Interactive Plot Layout Map & Enquiries |  - Statutory 5-Stage Plot Allocation       |
|  - Full Tamil & English Bilingual Switch   |  - Role-Based Consoles (Admin/Staff/Member)|
+--------------------------------------------+--------------------------------------------+
```

---

## 3. Detailed Customer Journey & Operational Flows

### Flow 1: Public Website Discovery & Lead Capture
1. **Solar System Arrival:** Visitor arrives and experiences a WebGL 3D Solar System (Sun + 8 planets orbiting and rotating).
2. **Smooth Transition:** Camera focuses on Earth, zooms into Tamil Nadu/Perundurai, reveals the company credentials, and presents an "Explore Our World" CTA (or allows skipping).
3. **Educational Exploration:** Visitor learns about soil types, civil construction checklists, land documentation (Patta, Chitta, EC, FMB), and verifies genuine DTCP/RERA approvals.
4. **Interactive Property Search:** Explores real plots via Card Grid or Masterplan Layout Map.
5. **Enquiry / Site Visit Booking:** Submits inquiry with contact details and optional free transit pickup request from Perundurai Bus Stand / Railway Station.

### Flow 2: Company Visit & Member Onboarding
1. **Walk-in Consultation:** Visitor visits Kumaran Building, Perundurai.
2. **Staff Presentation:** Authorized staff explains the 6 documented tiers (₹10,000 to ₹2,00,000) and 1500 sqft residential land entitlement.
3. **Consent & Verification:** Customer fills out the physical Membership Application (Page 12 of PDF).
4. **System Enrollment:** Staff enters KYC details (Aadhaar, PAN, Bank IFSC, Nominee) and registers the customer in PostgreSQL.
5. **Admin Approval & Activation:** Admin verifies KYC and payment receipt, generating a unique Member ID (`SRC-MEM-XXXX`) and credentials.

### Flow 3: Referral Hierarchy & Stage Progression
1. **Binary Placement:** Member is placed under their sponsor in the 1:2 binary tree (`LEFT` or `RIGHT` branch).
2. **Verified Contribution:** Payments are entered into the double-entry financial ledger and verified by accounts staff.
3. **Stage Tracking:** Member progresses across the 7 documented steps.
4. **Compliance Safeguard:** Referral payouts and land allocation guarantees remain governed by `is_rule_enabled = False` until authorized by Indian legal/financial counsel.

### Flow 4: Land Allocation Lifecycle
When ready for property purchase, plots transition through 5 strictly defined statutory states:
`ENQUIRY` → `RESERVED` (48-hour hold) → `PROVISIONAL_ALLOCATION` → `PURCHASE_COMPLETED` (Payment cleared) → `REGISTERED_OWNERSHIP` (Patta & Sub-Registrar Sale Deed execution).

---

## 4. Key Actor Roles & Access Governance

| Role | Responsibilities | Security Boundaries |
| :--- | :--- | :--- |
| **Public Visitor** | Browses educational guides, searches plots, books site visits, submits inquiries. | Read-only public endpoints; rate-limited inquiry submission. |
| **Member** | Tracks active membership tier, 7-step progression, personal 1:2 tree, passbook ledger, and allocated plots. | Restricted strictly to own records (`user_id = current_user.id`). |
| **Staff / Relationship Executive** | Manages inquiries, logs customer call notes, coordinates site visits, registers new walk-in members. | Cannot approve membership activations, edit financial ledgers, or modify system roles. |
| **Admin / Compliance Officer** | Approves member applications, verifies payment receipts, oversees plot inventory, inspects audit logs, manages employees. | Full administrative privileges with immutable audit trail. |

