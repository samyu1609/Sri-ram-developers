# Sri Ram City Home Developers — RERA-Compliant Real Estate & Managed Farmland ERP

A full-stack **Real Estate Layout, Plot Booking, Stage-Wise Accounting, Single-Level RERA Channel Partner & Managed Farmland Estate ERP** platform built for **Sri Ram City Home Developers** (Perundurai, Erode District, Tamil Nadu — Reg. No. `2012/357`).

---

## Architecture Overview

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS, React Router v6, TanStack Query v5, Axios, Three.js, Lucide Icons |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, Uvicorn |
| **Database & ORM** | PostgreSQL 18 (or SQLite for isolated tests), SQLAlchemy 2.0 (`psycopg`), Alembic Migrations |
| **Auth & Security** | JWT Bearer (HS256), PBKDF2 / Scrypt / Argon2 password hashing, Role-Based Access Control (RBAC), Audit Log Trail |
| **Languages** | Persistent Bilingual UI (`English` / `தமிழ்`, plus Hindi on public landing pages) |

---

## Key Platform Capabilities

1. **Public Portal (`/`):**
   - Statutory Legal & Approval Trust Strip (Company Reg `2012/357`, DTCP, TNRERA badges)
   - Interactive Live Plot Availability Map & Filterable Catalog (`/properties`, `#live-plot-map`) with Estimated Stamp Duty (7%) & Registration (2%) breakdown
   - Plot Cost & EMI Calculator (`#plot-emi-calculator`)
   - Live Enquiries (`POST /api/v1/enquiries`), Site Visits (`POST /api/v1/site-visits`), Soil Guide & Testing (`/soil-info`)

2. **Bilingual Internal ERP Dashboard (`/admin`, `/director`, `/accounts`, `/staff`, `/partner`):**
   - **Persistent `English | தமிழ்` Top-Bar Toggle** across menus, KPI cards, status badges, forms, and receipts
   - **Owner Command Center:** Total Plots Sold, Today's Collection (₹), Pending Customer Dues (₹), Today's Site Visits, recent activity timeline, and one-click Daily Summary CSV / PDF export
   - **Leads & Site Visits CRM:** Manage walk-in/phone enquiries, Hot/Warm/Cold priority board, staff assignment, and site visit completion
   - **Plot Inventory & Booking:** Sanctioned layouts/plots, concurrency-locked blocking with Token Advance (`48h` hold), walk-in Buyer KYC intake, booking -> agreement signed -> registered conveyance lifecycle
   - **Stage-Wise Payments & Receipt PDF:** Cash / UPI / Bank installment entry per milestone (`Token Advance`, `Sale Agreement 30%`, `Development/Registration 70%`, `Completed`), verification ledger, branded A4 Payment Receipt PDF, and one-click WhatsApp share
   - **RERA Channel Partners & Document Vault:** Single-level `2%–5%` brokerage calculation & TDS/UTR payout ledger plus Buyer KYC, Patta/EC, DTCP, TNRERA, Sale Agreement & Sale Deed vault

3. **Customer Self-Service Portal (`/customer/*`):**
   - Booked Plot details (Layout, Plot No., Survey No., Sq.Ft, DTCP & TNRERA)
   - Live Payment Progress Bar (Total Cost, Paid, Pending Balance) + downloadable PDF Receipt per installment
   - Personal KYC & Conveyance Document Vault
   - Managed Farmland / Farmhouse Tracker powered by `/api/v1/soil` (Soil Lab pH/NPK/SBC metrics & Plantation, Drip Irrigation, Solar, and Farmhouse construction progress)

---

## RBAC Roles

| Role | Access Scope |
|---|---|
| `SUPER_ADMIN` / `ADMIN` | Full platform governance, Owner Command Center, layout/plot pricing & status overrides, KYC/deed verification, role assignment, audit trail |
| `DIRECTOR` | Executive oversight on Owner Command Center, plots, payments, CRM & partner ledger |
| `ACCOUNTS` | Payment slip verification/refunds, conveyance registration checks, RERA agent verification, `2%–5%` brokerage payout, audit log inspection |
| `SALES_EXEC` | Walk-in & phone enquiry CRM, site visits, buyer KYC intake, plot blocking/booking, payment slip entry, managed estate coordination |
| `RERA_AGENT` | Own verified TNRERA partner profile, direct attributed bookings, and brokerage payout ledger |
| `CUSTOMER` | Own plot bookings, payment milestones, downloadable receipt PDFs, KYC/document vault, soil test & estate progress tracker |

---

## Local Development Setup

### Prerequisites
- **Python 3.11+** (tested on Python 3.13)
- **Node.js 18+** & **npm**
- **PostgreSQL 16+** (with database e.g. `sriramcity_db`) — or point `DATABASE_URL` to a local SQLite file for evaluation

### 1. Backend Setup (FastAPI + Alembic)

From the repository root:

```powershell
# 1. Create and activate a virtual environment (or use your existing Python environment)
python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1

# 2. Install backend dependencies
pip install -r backend\requirements.txt

# 3. Configure environment variables (copy .env.example if needed and set DATABASE_URL + SECRET_KEY)
copy backend\.env.example backend\.env

# 4. Apply Alembic database migrations
alembic -c backend/alembic.ini upgrade head

# 5. Seed compliant RBAC roles and permissions
python -m backend.scripts.seed_initial_roles

# 6. Create your initial Super Admin account (password >= 12 chars)
python -m backend.scripts.create_super_admin

# 7. Start the FastAPI server on port 8000
uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

- **Swagger API Docs:** `http://localhost:8000/docs`
- **Health Endpoint:** `http://localhost:8000/api/v1/health`

### Run the isolated QA demo on Windows

The supplied demo runner binds both services to your Windows computer's loopback interface. Open the printed URL in a browser running on that same computer; loopback links do not work from a separate browser sandbox. From the extracted project folder, run:

```powershell
.\tools\Start-Local-QADemo.ps1
```

On a fresh source ZIP, the runner installs missing project dependencies and creates the isolated synthetic QA database (32 Leaders × 128 Members); first startup can take several minutes. The demo credentials are written to `backend\qa\phase23\QA_CREDENTIALS_full.csv`. Open `http://127.0.0.1:5174/auth/login` in a browser on that same Windows computer after the script reports both services ready. Stop only the processes started by this helper with:

```powershell
.\tools\Stop-Local-QADemo.ps1
```

This QA demo never uses a production database. Keep the generated credentials and SQLite database out of deployed/public archives.

### 2. Frontend Setup (React + Vite)

In a second terminal from the repository root:

```powershell
cd frontend

# Install dependencies
npm install

# Start the development server (default port 5174; proxies /api -> http://localhost:8000)
npm run dev
```

To start Vite on port `5175` (also whitelisted in `BACKEND_CORS_ORIGINS`):

```powershell
npm run dev -- --port 5175
```

To build the TypeScript + Vite production bundle:

```powershell
npm run build
```

---

## Verification & Automated Tests

Run from the repository root:

```powershell
# 1. Unit, RBAC, Payment Milestone Balance & Concurrent Booking Lock Pytest Suite
python -m pytest backend/tests -v

# 2. Full End-to-End 10-Suite RERA ERP Verification (SQLite isolated DB)
python backend/scripts/verify_all_modules.py --sqlite

# 3. Alembic Offline SQL Migration Verification
alembic -c backend/alembic.ini heads
```
