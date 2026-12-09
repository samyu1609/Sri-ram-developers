# Phase 27 - Leader + Member portal completion: master plan (all requirements, split into parts)

Source: the owner's brief (Tanglish) kept in full. Every sentence of it is mapped below so nothing is dropped.
Status words are literal: DONE-UNTESTED = code written this session, NOT run (no network/pip in the build sandbox);
IN ZIP = already present in the uploaded zip, not re-tested here; PENDING = not built yet.

## Requirement map

| # | Requirement (from the brief) | Status | Part |
|---|---|---|---|
| L1 | Research extra modules for Leader and Member | DONE: research + 3 modules added, rest listed for decision | 6 |
| L2 | Attractive dashboards: charts, graphs, KPI cards (Leader + Member) | Chart/KPI building blocks IN ZIP (`components/charts`, `DashKit`), not yet wired into Leader/Member pages | 4 |
| L3 | 32 Leaders join directly with Rs 50,000; order-wise IDs | IN ZIP (`leader_fee_service`, `order_no`) | 5 (verify) |
| L4 | First visit: personal details, mobile OTP, e-mail code, set password | DONE-UNTESTED (details + mobile + e-mail code + password) | 1 |
| L5 | Next visits: unique ID + password login | IN ZIP (portal login) | 5 (verify) |
| L6 | Reference ID; only 2 direct members; extra needs Admin to open | IN ZIP (`leader_slot_service`, admin unlock) | 5 (verify) |
| L7 | Leader dashboard with own details and reference ID at the side | PARTIAL IN ZIP | 4 |
| L8 | Full tree down to 128 members, binary-tree look, click a node for details | Component `BinaryTeamTree.tsx` IN ZIP but not imported by any Leader page; page has Tree/Payments/Activity tabs only | 2 |
| L9 | All 128 members' full details on one page, correct per Leader | PENDING (directory page + CSV) | 2 |
| L10 | Leader sees member payment amounts and can open the receipt | Amounts IN ZIP; Leader receipt PDF PENDING | 2 |
| L11 | Are members paying correctly / how they joined | IN ZIP (health, activity tab) | 2 (verify) |
| L12 | Commission amount and how it arrives | Dashboard now shows paid / approved / waiting from `/leader/ops/commissions` | 4 (DONE-UNTESTED) |
| L13 | Company land investment held per Leader | Dashboard now shows verified total + entries from `/leader/ops/land` | 4 (DONE-UNTESTED) |
| L14 | Leader moves to next stage when tree is complete | IN ZIP (`leader_stage_service`) | 5 (verify) |
| L15 | Weekly in-person meeting; attendance gates commission | IN ZIP (`meeting_service`) | 5 (verify) |
| M1 | Member: same style analytics dashboard | PENDING | 4 |
| M2 | Member joins with reference ID: details, mobile OTP, e-mail code, Member ID generated, later ID + password | IN ZIP (`member_onboarding_service`) | 3 (verify) |
| M3 | Member sees only own downline tree and its status | PENDING (`/member/downline`) | 3 |
| M4 | Member sees own payments, receipt, commission, land amount | IN ZIP partly | 3-4 |
| M5 | Are my downline members paying | PENDING | 3 |
| X1 | Check code comments/TODOs, complete what is missing | Done for the scan: stale "not shown" notes at `TeamParts.tsx:183`, `LeaderDashboardPage.tsx:319` (+ i18n keys) | 2, 4 |

## Parts
1. **Leader first-login steps** - DONE-UNTESTED. See `PHASE_27_PART1_LEADER_ACTIVATION_STEPS.md`.
2. Leader team: wire binary-tree diagram, All-members directory page (+CSV), Leader receipt PDF button. - DONE-UNTESTED (`PHASE_27_PART2_3_TEAM_AND_MEMBER_DOWNLINE.md`).
3. Member side: `/member/downline`, downline payment status, onboarding parity check. - DONE-UNTESTED (Member ID e-mail gap fixed).
4. Dashboards: Leader + Member KPI cards and charts, commission / land panels, remove stale notes. - DONE-UNTESTED (`PHASE_27_PART4_5_DASHBOARDS_AND_RULE_AUDIT.md`).
5. Rule audit with tests: 2-slot + Admin unlock, order-wise ID, stage progression, attendance gating, 32x128. - DONE-UNTESTED (`backend/tests/test_phase27_rule_audit.py`; one open owner decision on a 32-Leader cap).
6. Extra-module shortlist, final QA run, docs, zip. - Shortlist + 3 modules DONE-UNTESTED (`PHASE_27_PART6_MODULE_RESEARCH.md`). Final QA run NOT DONE: needs your machine.
