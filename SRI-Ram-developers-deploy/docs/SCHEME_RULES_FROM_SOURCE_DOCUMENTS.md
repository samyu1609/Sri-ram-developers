# SRI RAM CITY – SCHEME RULES EXTRACTED FROM SOURCE DOCUMENTS

## 1. Document Provenance & Verification

**Source File:** `SRI RAM CITY.pdf` (12 Pages, Extracted into `docs/pdf_extracted_text.txt`)  
**Verified Entity:** SRI RAM CITY HOME DEVELOPERS, Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052  
**Incorporation / Reg:** 2012/357  
**Official Cell / Helpline:** +91 97916 66137  
**Official Digital Portal:** sriramcityhomedevelper.com  

---

## 2. Documented 6 Investment Tiers & Entitlements

From Pages 4 through 9 of the source document, exactly six structured primary investment tiers are documented:

| Tier Level | Membership Amount | Documented Land Entitlement | 1:2 Referral Structure | Max Progression Steps | Ratio: Land / Payout |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tier 1 (Step 1 Primary)** | ₹10,000 | 1,500 Sq.Ft Residential Land | 1:2 Binary | 7 Sequential Steps | 35% Land / 65% Payout |
| **Tier 2 (Step 2 Primary)** | ₹20,000 | 2,000 Sq.Ft Residential Land | 1:2 Binary | 7 Sequential Steps | 35% Land / 65% Payout |
| **Tier 3 (Step 3 Primary / Director)** | ₹50,000 | 2,400 Sq.Ft Residential Land | 1:2 Binary | 7 Sequential Steps | 35% Land / 65% Payout |
| **Tier 4 (Step 4 Primary)** | ₹1,00,000 | 3,000 Sq.Ft Residential Land | 1:2 Binary | 7 Sequential Steps | 35% Land / 65% Payout |
| **Tier 5 (Step 5 Primary)** | ₹1,50,000 | 4,000 Sq.Ft Residential Land | 1:2 Binary | 7 Sequential Steps | 35% Land / 65% Payout |
| **Tier 6 (Step 6 Primary)** | ₹2,00,000 | 5,000 Sq.Ft Residential Land | 1:2 Binary | 7 Sequential Steps | 35% Land / 65% Payout |

---

## 3. Seven Progression Steps Matrix (Page 4 - Tier 1 Sample)

Each tier progresses across 7 sequential qualification stages based on downstream subscriber counts in the 1:2 binary tree:

| Step No. | Qualifying Subscribers | Calculation Basis | Total Commission Value | Land Investment Allocation (35%) | Balance Payout Allocation (65%) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Step 1** | 2 | 2 × ₹750 | ₹1,500 | ₹525 (35%) | ₹975 (65%) |
| **Step 2** | 4 | 4 × ₹750 | ₹3,000 | ₹1,050 (35%) | ₹1,950 (65%) |
| **Step 3** | 8 | 8 × ₹500 | ₹4,000 | ₹1,400 (35%) | ₹2,600 (65%) |
| **Step 4** | 16 | 16 × ₹500 | ₹8,000 | ₹2,800 (35%) | ₹5,200 (65%) |
| **Step 5** | 32 | 32 × ₹500 | ₹16,000 | ₹5,600 (35%) | ₹10,400 (65%) |
| **Step 6** | 64 | 64 × ₹500 | ₹32,000 | ₹11,200 (35%) | ₹20,800 (65%) |
| **Step 7** | 128 | 128 × ₹500 | ₹64,000 | ₹22,400 (35%) | ₹41,600 (65%) |
| **CUMULATIVE**| **254** | — | **₹1,28,500** | **₹43,400** | **₹85,100** |

---

## 4. Source Membership Application Form Fields (Page 12 of PDF)

Page 12 defines the physical application form:
1. **Applicant Name**
2. **Father / Husband Name**
3. **Date of Birth**
4. **Educational Qualification**
5. **Communication Address** (Street, City, Taluk, District, Pincode)
6. **Mobile Number** (10-Digit Indian Mobile)
7. **Aadhaar Number**
8. **PAN Number**
9. **Bank Details:** Bank Name, Account Number, IFSC Code, Branch Name
10. **Nominee Details:** Nominee Name, Nominee Aadhaar Number, Nominee Relationship
11. **Applicant Declaration:** "I hereby declare that all the information above is true to the best of my knowledge..."
12. **Signature, Date & Place**

---

## 5. Statutory Compliance & Legal Safeguard Requirements

### Strict Regulatory Constraint:
Under Indian prize chit, multi-level marketing, and real estate regulatory frameworks (including TNRERA and the Banning of Unregulated Deposit Schemes Act, 2019):
1. **No Automatic Payouts:** Automatic referral commission distributions from joining fees are **strictly prohibited** without formal legal sanction.
2. **Safe Gating Mechanism:** In `stage_configurations`, all 42 matrix rows are flagged with:
   ```sql
   is_rule_enabled = FALSE
   ```
3. **Audit Trail:** Any modification to financial calculations or activation flags requires dual administrative authorization and records a non-deletable entry in `audit_logs`.
4. **Transparent Communication:** Public disclosures must clarify that plot allotment is a separate statutory real estate purchase subject to registration fees, guideline values, and Stamp Duty.

