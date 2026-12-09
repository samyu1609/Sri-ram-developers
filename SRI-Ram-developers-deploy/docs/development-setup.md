# Sri Ram City Home Developers – Development Setup Guide

## 1. Prerequisites
- **Operating System**: Windows / Linux / macOS
- **Node.js**: v18+ or v20+ (v22.21.0 verified)
- **Python**: 3.10+ (Python 3.13.5 verified)
- **PostgreSQL**: PostgreSQL 14+ (PostgreSQL 18.6 verified on port 5432)

---

## 2. Database Initialization
1. Ensure the PostgreSQL service is active on `localhost:5432`.
2. Connect using `psql` or pgAdmin and create the application database:
   ```sql
   CREATE DATABASE sriramcity_db;
   ```

---

## 3. Backend Setup

### 3.1 Navigate & Activate Virtual Environment
```bash
# In the workspace root:
cd backend
python -m venv .venv

# On Windows:
.venv\Scripts\activate

# On Linux/macOS:
source .venv/bin/activate
```

### 3.2 Install Backend Dependencies
```bash
pip install -r requirements.txt
```

### 3.3 Configure Environment Variables
Copy `.env.example` to `.env` and adjust the PostgreSQL credentials if necessary:
```ini
PROJECT_NAME="Sri Ram City Home Developers"
ENVIRONMENT=development
DEBUG=True
API_V1_PREFIX=/api/v1
POSTGRES_SERVER=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=
POSTGRES_DB=sriramcity_db
DATABASE_URL=postgresql+psycopg://postgres:@localhost:5432/sriramcity_db
SECRET_KEY=sriramcity-super-secret-development-key-change-in-production-2026
```

### 3.4 Run Database Migrations
Execute Alembic migrations from the workspace root:
```bash
# From workspace root:
backend\.venv\Scripts\alembic.exe -c backend/alembic.ini upgrade head
```

### 3.5 Seed Initial Roles & Permissions
```bash
backend\.venv\Scripts\python.exe backend/scripts/seed_initial_roles.py
```

### 3.6 Launch FastAPI Server
```bash
# From workspace root:
backend\.venv\Scripts\uvicorn.exe backend.app.main:app --reload --host 0.0.0.0 --port 8000
```
- API Base URL: `http://localhost:8000`
- Interactive OpenAPI Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/v1/health`

---

## 4. Frontend Setup

### 4.1 Install Frontend Dependencies
```bash
cd frontend
npm install
```

### 4.2 Start Vite Development Server
```bash
npm run dev
```
- Access the web application at `http://localhost:5173`
- The Vite server proxies `/api` requests to `http://localhost:8000`

### 4.3 Production Build & Type Check
```bash
npm run build
```

---

## 5. End-to-End Automated Verification
Run the verification script to validate PostgreSQL connectivity, table creation, Pydantic schemas, Argon2 hashing, and JWT authorization:
```bash
backend\.venv\Scripts\python.exe backend/scripts/verify_system.py
```
Expected output:
```
ALL VERIFICATION CHECKS COMPLETED SUCCESSFULLY WITH 100% PASS RATE
```

