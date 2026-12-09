# Phase 8 – Registration Approval Workflow

## Status

**Implemented and locally verified.** The workflow now gates Leader and Member account access on the required review steps and a one-time password activation. No membership-fee payment is required.

## Workflow

### Leader

- Admin creates an invitation through `POST /api/v1/referrals/partners/invite`; the new user and Leader profile start inactive, with no Leader ID or referral reference.
- Admin records the RERA license, identity proof, and address proof against the application. All three documents must be verified before the Leader application can be approved.
- Admin can reject a pending application only with a reason. The reason and each transition are retained in approval history and audit logs.
- On approval, the server assigns the unique Leader ID and reference ID and issues a 24-hour, one-use password setup token. The Leader profile and user remain inactive until the token is consumed successfully.

### Member

- `POST /api/v1/membership/apply` validates the server-issued sponsor reference and active Leader, checks duplicate email/mobile, and creates an inactive pending application with private KYC document records.
- Only the assigned active Leader can approve or reject the application. Rejections require a reason.
- Admin may reject with a reason, or complete final verification after Leader approval and verification of Aadhaar/address documents (and PAN proof when PAN is supplied).
- Admin approval issues a 24-hour, one-use activation token. The account remains inactive until the applicant sets a password. Activation then marks the Member profile active.
- Public password-first `/auth/register` is disabled. The application page and activation page are wired to the server endpoints.

## Implementation files

- `backend/app/api/v1/endpoints/membership.py` – Member application, assigned Leader review, Admin KYC review, activation, and activation-link regeneration.
- `backend/app/api/v1/endpoints/referrals.py` – Leader invitation/application documents, verification/rejection, activation, and approval history.
- `backend/app/api/v1/endpoints/auth.py` – disables legacy password-first registration and provides in-app notifications.
- `backend/app/services/registration_workflow_service.py` – approval history, in-app notifications, and hashed one-time tokens.
- `backend/app/services/customer_hierarchy_service.py` – requires active/verified accounts for referral eligibility.
- `backend/app/schemas/enterprise.py` – application, invite, decision, document, and activation validation.
- `backend/app/models/registration.py`, `backend/app/models/membership.py`, `backend/app/models/channel_partner.py`, `backend/app/models/document_record.py` – workflow state and records.
- `backend/alembic/versions/d8e9f0a1b2c3_registration_approval_and_activation.py` – additive schema migration, based on `c7d8e9f0a1b2`.
- `frontend/src/pages/auth/RegisterPage.tsx`, `frontend/src/pages/auth/ActivationPage.tsx`, `frontend/src/router.tsx` – application and activation screens/routes.
- `frontend/src/pages/erp/ReraPartnersVaultPage.tsx`, `frontend/src/services/api.ts` – Admin Leader invite/document actions and assigned-Leader/Admin Member application review.
- `backend/tests/test_security_rules.py` – approval gate, rejected decisions, duplicate contacts, expiry/replay, activation, and existing compatibility tests.

## Verification evidence

- `python -m pytest backend/tests -q` – **24 passed**.
- `python -m compileall -q backend/app backend/tests backend/alembic` – passed.
- `npm run build` in `frontend/` – passed. Vite reports the existing large JavaScript chunk warning (about 1.96 MB minified).
- `python -m alembic -c backend/alembic.ini heads` – one head: `d8e9f0a1b2c3`.
- `python -m alembic -c backend/alembic.ini history` – confirms the expected parent chain.
- `git diff --check` – passed (Git reported line-ending normalization warnings only).
- Browser testing and screenshot capture were not performed.

## Operational constraints

- The migration is present and is the Alembic head, but was **not applied to a production/live database**.
- No email/SMS delivery integration is configured in this project. The API stores in-app notifications and returns the raw activation link once to the Admin approval response; the Admin UI prompts the operator to copy and deliver it through an approved secure contact channel. A pending applicant cannot read in-app notifications before activation.
- Document submission currently records a private storage URL/reference; this project has no integrated secure file-upload/storage provider. Deployments must provide private storage and deliver only access-controlled URLs.
- Tests use isolated SQLite fixtures. PostgreSQL locking and live concurrent production behavior were not exercised.

## Completion table

| Area | Status | Evidence |
|---|---|---|
| Leader invitation, document gates, rejection reason, delayed IDs and activation | Completed | End-to-end Phase 8 API test |
| Member referral checks, duplicate contact checks, Leader/Admin decisions and rejection history | Completed | End-to-end Phase 8 API test |
| Expiring, hashed, one-use password setup | Completed | Expiry, replay, activation and login assertions |
| Transactional state changes and audit/history records | Completed | API implementation and approval-history assertions |
| Application/activation frontend and Admin review UI | Completed | Production TypeScript/Vite build |
| Production database rollout and external activation delivery | Pending operations | Requires production DB migration and approved email/SMS/storage integration |
| Browser screenshots and manual browser verification | Pending | Not performed |
