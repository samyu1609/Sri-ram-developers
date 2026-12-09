# Phase 28 - Part 1: module navbar colours + ID check + module gap analysis

Status words are literal. WRITTEN = code exists. NOT RUN = no npm/pip/browser in the build sandbox; only a TypeScript syntax parse was run. Nothing here was visually checked in a browser.

## 1. What was built (WRITTEN, NOT RUN)
- `frontend/src/config/moduleNavTheme.ts` - one colour set (solid / deep / tint / border) per module id (21 ids, all covered).
- `frontend/src/components/layout/Header.tsx` - top navbar now takes the colour of the open module: 4px top bar, tinted background, accent line, page title and breadcrumb. Height stays 76px so it lines up with the sidebar logo block.

| Module | Colour | Module | Colour |
|---|---|---|---|
| Dashboard, Profile | Emerald | Land | Orange |
| Leaders, My Leader | Indigo | Payments, My Records, Investments | Blue |
| Member Onboarding, Customers | Teal | Accounts Desk | Cyan |
| Portfolio | Cyan | Verification, Audit | Rose |
| Network, My Downline | Violet | Reports | Indigo |
| Commission, Levels | Amber | Users, Settings | Slate |

To change a colour: edit one line in `MODULE_NAV_THEME`.

## 2. How IDs are created today (read from code, not run)
| ID | Format | When | Code |
|---|---|---|---|
| Leader login ID | `SL-YYYYMM-NNN` | Leader account creation; atomic per-month counter | `leader_id_service.py` |
| Leader reference ID | `SM-YYYYMM-NNN` (same NNN) | Same moment | `leader_id_service.py` |
| Leader order no. | 1, 2, 3 ... | First verified Rs 50,000 fee; never changes after refund | `leader_fee_service._assign_order_no` |
| Member login ID | `MB-YYYYMM-NNNN` | Admin approves the registration | `member_onboarding_service._member_login_id` |
| Referral token | `SRC-L-` / `SRC-M-` + random | Used in invitation links; not guessable | `reference_id_service.py` |

Tree placement: each Leader has 2 first-level slots (more only while an Admin unlock is active); other members fill the next free LEFT/RIGHT slot breadth-first, down to level 7. Capacity is capped at 128 live records per Leader.

Points to decide:
1. A full binary tree with 2 first-level slots has 2+4+...+128 = 254 places by level 7, but the cap is 128. The cap wins, so the tree stops part-way through level 7. Confirm which one you want.
2. "32 Leaders" is not enforced as a hard cap; Phase 27 already lists it as an open owner decision.

## 3. Not built, on purpose
The brief PDF describes payouts that grow with the number of people joined under a member (steps 1-7 doubling, a 10,000 joining amount returning 1,28,500, "10 Cr" claims). Money paid out of newer members' joining amounts, with no sale behind it, is the structure the Prize Chits and Money Circulation Schemes (Banning) Act, 1978 and the BUDS Act, 2019 prohibit. So this part does NOT include: a recruitment-commission calculator, the step-table PDF, or a payment gateway that collects joining amounts for it. The existing engine pays commission only on a real land sale (single level, office sign-off); keep it. Get a written opinion from your advocate before any change here.

## 4. Module ideas by role (not yet built; pick what you want)
Already in the zip are not repeated (announcements, tree, directory, receipts, meetings, stage progress, commission statement).

**Admin**: payout ageing report; plot inventory heat-map; document expiry alerts; announcements scheduler; role-wise permission editor; backup / restore status; login-attempt dashboard.
**Staff**: today's follow-up list; site-visit planner; booking hold timers (48h); receipt reprint queue; KYC pending queue with SLA colours; daily collection close-out.
**Leader**: Today's actions (done in Part 6), commission estimator (done), live plot availability, overdue-member reminders (needs SMS provider), document downloads, support tickets.
**Member**: Getting started checklist (done), payment calendar + due reminders, construction / estate progress photos, document vault, grievance ticket, receipt history download.

## 5. Parts plan
1. Navbar colours + ID/module analysis - this part (WRITTEN, NOT RUN).
2. Staff modules: follow-up list, hold timers, close-out.
3. Admin modules: payout ageing, permission editor, login-attempt view.
4. Leader / Member modules: payment calendar, document vault, tickets.
5. Your machine: `npm install && npm run build`, run the test-suite, check each colour in the browser.
