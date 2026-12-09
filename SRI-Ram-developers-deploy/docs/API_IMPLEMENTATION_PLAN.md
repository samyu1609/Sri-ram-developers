# SRI RAM CITY – API IMPLEMENTATION PLAN (COMPLIANT RERA ERP)

All endpoints are mounted under `/api/v1` and return `APIResponse[T]`.

## Core API Modules (`backend/app/api/v1/endpoints/`)
- **Auth & RBAC (`/auth` — `auth.py`):** `POST /register`, `POST /login`, `GET /me`, `GET /roles`, `GET /users`, `PATCH /users/{user_id}/role`
- **Layout & Plots (`/land` — `land.py`):** `GET/POST /projects`, `GET/PATCH /projects/{project_id}`, `GET/POST ""`, `GET/PATCH /{record_id}`, `PATCH /{record_id}/status`
- **Plot Bookings & Conveyance (`/land-allocation` — `land_allocation.py`):** `POST /block`, `POST /book`, `GET /my-bookings`, `GET /all`, `GET /{booking_id}`, `PATCH /{booking_id}/status`
- **Payment Milestones (`/stages` — `stages.py`):** `GET /milestones/template`, `GET /bookings/{booking_id}/milestones`, `GET /my-milestones`, `PATCH /milestones/{milestone_id}`
- **Financial & Receipts (`/financial` — `financial.py`):** `POST /payments`, `GET /payments`, `PATCH /payments/{payment_id}/verify`, `GET /transactions`, `GET /bookings/{booking_id}/summary`
- **Single-Level RERA Channel Partners (`/referrals` — `referrals.py`):** `POST /partners/register`, `GET /partners`, `GET /partners/me`, `PATCH /partners/{partner_id}/verify`, `POST /brokerage/calculate`, `GET /brokerage`, `PATCH /brokerage/{brokerage_id}/payout`
- **Buyer Profiles & KYC (`/membership` — `membership.py`):** `POST /buyers`, `GET /buyers/my-profile`, `GET /buyers`, `GET /buyers/{buyer_id}`, `PATCH /buyers/{buyer_id}/kyc-status`
- **Documents & KYC Vault (`/documents` — `documents.py`):** `GET /public-approvals`, `POST /vault`, `GET /vault`, `PATCH /vault/{doc_id}/verify`
- **Soil & Managed Estate Add-ons (`/soil` — `soil.py`):** `GET /types`, `POST /test-request`, `GET /test-requests`, `PATCH /test-requests/{request_id}`, `POST /estate-addons`, `GET /estate-addons`, `PATCH /estate-addons/{addon_id}`
- **CRM & Operations:** `/enquiries` (`enquiries.py`), `/site-visits` (`site_visits.py`), `/employees` (`employees.py`), `/audit` (`audit.py`), `/health` (`health.py`)
