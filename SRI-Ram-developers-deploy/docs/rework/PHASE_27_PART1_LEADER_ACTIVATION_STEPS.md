# Phase 27 Part 1 - Leader first-login steps

## What changed
First visit via the e-mailed link is now four steps, enforced by the server:
1. Confirm personal details (address can be corrected; name/mobile/e-mail/PAN stay office-controlled).
2. Mobile SMS code.
3. E-mail code (new - before this the e-mailed link alone counted as e-mail proof).
4. Choose password. Later logins: Login ID + password.

## Files
- `backend/app/services/leader_service.py` - generic `_issue_activation_code` / `_verify_activation_code` for MOBILE and EMAIL (same cooldown, hourly and IP limits; per-channel so codes never cross), `confirm_activation_details`, stricter `complete_activation`.
- `backend/app/api/v1/endpoints/leader_activation.py` - `POST /leader-activation/email-code/send`, `/email-code/verify`, `/details/confirm`.
- `backend/app/schemas/leader.py` - `ActivationDetailsConfirm` (extra fields forbidden).
- `backend/app/core/config.py` - `LEADER_ACTIVATION_REQUIRE_EMAIL_CODE`, `LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM` (both default True).
- `frontend/src/pages/auth/LeaderActivationPage.tsx`, `frontend/src/services/leaderService.ts` - 4-step wizard.
- Tests: `backend/tests/test_phase27_leader_activation_steps.py` (8 tests); `phase18_support.py` fixture sets both flags False so the older suites keep their behaviour.

## Design notes
- No DB migration. The "details confirmed" step is stored as a verified marker row in `leader_activation_otp_challenges` (destination hash `DETAILS|<token id>`), tied to one link; a re-sent link asks for confirmation again. A dedicated column would be cleaner if you prefer a migration.
- E-mail code needs `EMAIL_VERIFICATION_PROVIDER` = `smtp` (or `local_dev` in dev/test). Not configured -> 503 `EMAIL_PROVIDER_NOT_CONFIGURED`.
- Error codes: `VERIFY_EMAIL_FIRST`, `CONFIRM_DETAILS_FIRST` (409).

## Test status (honest)
- `py_compile` of every changed Python file: PASS. TypeScript syntax-only parse of the two changed frontend files: PASS (no syntax errors).
- pytest, `npm run build`, type-check, browser: NOT TESTED. The build sandbox had no network, so fastapi/sqlalchemy/pytest and node_modules could not be installed.
- Run on your machine: `pytest backend/tests/test_phase27_leader_activation_steps.py backend/tests/test_phase18_leader_management.py` then `cd frontend && npm run build`.
