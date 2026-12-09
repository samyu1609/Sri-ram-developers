# Phase 27 - Parts 2 and 3: Leader team + Member downline

Status words are literal. WRITTEN = code exists. NOT TESTED = not run (the build sandbox had no network, so no fastapi/pytest/npm packages).
Only `py_compile` (all changed backend files) and a TypeScript syntax parse (all changed frontend files) were run, and both passed.

## Part 2 - Leader team (WRITTEN, NOT TESTED)
Backend (`leader_team_service.py`, `endpoints/leader_team.py`)
- `GET /leader/team/directory` - all members (<=128), filters q/health/level/side, sort level|name|joined|health. Contact data masked.
- `GET /leader/team/directory.csv` - same filters; every cell through `csv_safe`; UTF-8 BOM; no-store.
- `GET /leader/team/payment-list` - recent member payments with `receipt_available`.
- `GET /leader/team/payments/{id}/receipt.pdf` - own members only (foreign/unknown -> same 404); 403 when `LEADER_CAN_SEE_MEMBER_PAYMENTS` is false; 409 until the payment is verified. Reuses `receipt_service` / `receipt_pdf`.
Frontend
- `LeaderTeamPage` tabs: Diagram / List / All members / Member payments / Activity.
- `components/leader/LeaderTeamDiagram.tsx` wires `BinaryTeamTree` (new optional props `compactHeader`, `accentFor`, `rootSponsorLabel`). Node click opens the member drawer. Overdue = red ring.
- `components/leader/TeamDirectory.tsx` (search, filters, sort, CSV button), `ReceiptButton` in the payments table and the member drawer.
- Known limit: when the Admin opens extra root slots (3rd+ direct member) the diagram draws the first LEFT and RIGHT only and shows a "N more" note; List and All members show everyone.
Tests: `backend/tests/test_phase27_leader_team_directory.py`.

## Part 3 - Member side (WRITTEN, NOT TESTED)
- `GET /member/downline` (`member_downline_service.py`, route in `endpoints/member_onboarding.py`): own subtree only, nested tree, per-level counts, status PAYING / OVERDUE / NOT_STARTED. No amounts, mobile, e-mail, registration id, or any other branch.
- Frontend: `MyTeamCard` on `MemberDashboard`, page `/member/downline` (`MemberDownlinePage`), nav module `myDownline`, i18n en/ta/hi.
- Onboarding audit (reference ID -> details -> mobile OTP -> e-mail code -> password -> Admin approval -> Member ID -> ID + password login): all steps exist and are covered by `test_phase19_member_onboarding.py`.
  One gap found and fixed: the Member ID was told to the member only through an in-app notification, which needs the ID to log in. `notification_delivery.send_member_welcome` now e-mails the Member ID after approval (no password/token/link). Best effort after commit: a mail failure never undoes an approval. Dev/test outbox: `LEADER_QA_OUTBOX_DIR` -> `member-<ID>.txt`.
Tests: `backend/tests/test_phase27_member_downline.py`.

## Run on your machine
    pytest backend/tests/test_phase27_leader_team_directory.py backend/tests/test_phase27_member_downline.py
    pytest backend/tests/test_phase25_leader_team.py backend/tests/test_phase19_member_onboarding.py backend/tests/test_phase27_leader_activation_steps.py
    cd frontend && npm run build
Send the failures back and they will be fixed. Everything not listed as passed above is NOT TESTED.
