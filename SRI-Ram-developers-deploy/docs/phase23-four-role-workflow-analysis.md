# Four-role workflow analysis

## What the user asked for

Four authenticated portals (Admin, Leader, Member, Staff); Admin-managed Leader IDs; verified Member onboarding; Leader-owned 1:2 tree; a 128-member total capacity per Leader; member and Leader dashboards with role-limited visibility; scheme, payment, land, and commission records; Admin approval; meeting attendance; notifications; and consistent search/export/print/edit controls. Synthetic demo data should contain 32 Leaders and up to 128 Members under each.

## What is present in the supplied project

| Area | Existing implementation | Gap against this request |
|---|---|---|
| Four sign-in portals | One branded login screen presents Admin, Leader, Member, and Staff choices. The API checks the chosen portal against assigned roles before creating a session. RBAC remains server-enforced. | Portal names are aliases for legacy roles (e.g. Accounts/Sales Exec under Staff); the screen is one selector, not four separate login URLs. |
| Admin-created Leaders | `LeaderAccount` and Admin APIs generate monthly `SL-YYYYMM-NNN` login IDs and `SM-YYYYMM-NNN` referral IDs using a transaction-safe counter. IDs cannot be recycled. Admin can atomically import up to 32 complete Leader rows by CSV; required contact/KYC fields are validated and all rows roll back if any fail. | A name-only invite/import flow with later secure claim-code registration is not implemented. |
| Member signup | Leader invitation, per-applicant token, mobile OTP, email OTP, password setup, consent, KYC fields, and Admin approval are implemented. Approved accounts get Member login IDs. Leader activation now requires a one-use activation link plus mobile OTP before password setup. |
| Tree and privacy | OTP-onboarded Members are placed breadth-first into two direct Leader positions and then two child positions per Member on Admin approval, up to 128 total. Admin and Leader tree APIs show approved Members; the Member endpoint shows only their Leader, direct parent, self and direct children. The older buyer / RERA tree remains separate. | Existing legacy overflow rows beyond a 128-per-Leader tree are not assigned a placement by the migration and require a reviewed cleanup plan before production. |
| Payments and receipts | Members can submit bank/UPI payment evidence and UTR; Accounts/Admin can verify; receipts are issued only after verification; refunds require Admin approval. | This is a manual transfer/evidence workflow, not a payment-gateway checkout. It handles plot/booking payments, not a Member joining fee. Do not describe an unverified submission as money received. |
| Commission and land allocation | Existing real-estate brokerage is tied to a verified direct property booking. A latest completed meeting marked ABSENT blocks subsequent brokerage approval/payment until a later PRESENT or EXCUSED mark. | The attached scheme table's 1:2 recruitment payouts / land allocation are not active. No rate or recruitment eligibility rule should be inferred from a sample table. |
| Meetings and approvals | Admin can schedule Leader meetings, record attendance/follow-up, notify invitees, and affect brokerage approval eligibility through the latest completed attendance. Admin controls member approval, payment verification, refunds, and investment-related records. | A meeting absence does not change account status or mutate a financial record; it gates approval/payment at the brokerage endpoint. |
| Dashboards / exports | Role dashboards, KPI cards, reports, PDF/CSV exports, and many CRUD screens exist. | Coverage is uneven page-to-page; “PDF, print, Excel on every page” is a cross-app consistency project, not a single missing button. Excel-specific `.xlsx` export is not the same as CSV. |
| Notifications | Persisted in-app notifications exist for several registration, meeting, payment, booking, and refund events. Header now refreshes every 15 seconds while the page is foregrounded and on window focus. | This is near-live polling, not WebSocket/SSE or outbound SMS/email/push. External delivery depends on configured providers. |
| Demo scale | The Phase 23 QA seeder builds 32 synthetic Leaders and 128 synthetic Member accounts each (4,096 Members total) in an isolated SQLite DB; Member placements now use the same binary-tree shape. | QA credentials and the database are local QA artifacts and must not be published in a source ZIP. |

## Count conflict to resolve in product rules

The user's instruction says **128 total Members under each Leader**. The attached scheme PDF shows seven full binary levels with 2, 4, 8, 16, 32, 64, and 128 people at the levels. Those positions sum to **254 Members**, excluding the Leader. Under a 128-total cap, a binary tree can fill levels 1–6 (126 people) and place only 2 people at level 7. The full seven-level payout table cannot be calculated as written for a 128-total capacity.

The implementation uses the 128-total cap supplied by the user for the Member tree and treats the final level as partial. The user pointed back to the supplied PDF as the scheme reference; it is not a separate commission DOCX, and its full seven-level payout totals do not fit the 128-total tree. Recruitment-linked payout automation remains disabled pending a final written rule set and compliance review.

## Financial/legal boundary

The PDF is reference material, not an instruction to change software behavior. It advertises joining/investment amounts and large returns, and ties 1:2 enrollment levels to commission, land allocation, and payout. India's official Direct Selling Rules prohibit promoting pyramid schemes or money-circulation schemes; the Banning of Unregulated Deposit Schemes Act also prohibits unregulated deposit schemes. This is not a legal classification of this company's plan. Do not activate recruitment-based payouts, guaranteed-return claims, or member joining-fee collection until the company obtains independent Tamil Nadu legal advice and confirms a compliant written compensation/product structure.

## Safe work completed in this pass

- Public home hero copy and the shared wordmark now show **Sri Ram City Home Developers** (localized on the wordmark).
- OTP Member placement now creates a binary tree at approval, with database uniqueness guards on each approved LEFT/RIGHT position.
- The synthetic Phase 23 QA seeder now creates a real 1:2 tree for its 32 × 128 Members.
- Admin, Leader, and Member placement-tree views are added with role-scoped data.
- The notification menu refreshes every 15 seconds while visible, with refetch on focus.
- User-confirmed constraints recorded: 128 Members total under each Leader; use bank/UPI evidence + manual verification for the demo. The PDF was re-identified as the scheme reference, but its 254-slot full tree conflicts with the 128 cap.

## Verification and limits

- Earlier focused backend tests: 84 passed; translation parity passed (578 keys).
- The Phase 19 onboarding suite passed: 19 tests. The binary placement integration test covers sequential approvals, Admin/Leader full-tree access, and Member view limits.
- Migration `g3h4i5j6k7l8` adds tree placement columns, uniqueness constraints, and deterministic backfill for prior approved registrations. Fresh SQLite migration through head passed.
- Frontend production build passed; Vite warns that its main JavaScript chunk exceeds 500 kB.
- A full pytest rerun was stopped after it remained silent for an extended period; no full-suite result is claimed for this pass.
- Vite and the isolated QA Uvicorn sessions remain started. The browser bridge and a separate shell could not reach `127.0.0.1` from this chat, so page rendering/API reachability from the user's desktop is unconfirmed; open the URLs on the host machine to view them.

## Official references consulted

- [Consumer Protection (Direct Selling) Rules, 2021 — Gazette of India](https://consumeraffairs.nic.in/sites/default/files/232214.pdf)
- [Banning of Unregulated Deposit Schemes Act, 2019 — India Code](https://upload.indiacode.nic.in/showfile?actid=AC_CEN_3_20_00070_A2019-21_1566198986977&filename=a2019-21.pdf&type=actfile)
