# Sri Ram City Home Developers – System Architecture

## 1. Architectural Philosophy & Overview
Sri Ram City Home Developers is an enterprise real estate layout development and relationship management platform. The platform is architected around strict separation of concerns, high transaction integrity, and robust security standards.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PRESENTATION TIER (Frontend)                    │
│   React 18 + Vite + TypeScript + Tailwind CSS (Luxury Palette)         │
│   • Public Portal (Home, Properties, About, Contact, Inquiries)        │
│   • Investor Member Portal (Holdings, Passbook, Commission Ledger)     │
│   • Staff Operations CRM (Lead Pipeline, Follow-ups, Plots)            │
│   • Admin Command Console (Governance, Auditing, Access Control)       │
│   • TanStack Query (Server State Cache) + Axios HTTP Interceptors      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS / REST JSON (/api/v1)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        APPLICATION TIER (FastAPI Backend)              │
│   Python 3.13 + FastAPI + Pydantic v2                                  │
│   • Routing Layer: Versioned routers (/api/v1)                         │
│   • Middleware: CORS, Request Timing, Logging, Global Exception Trap   │
│   • Security Layer: Argon2 Password Hashes + HS256 JWT Bearer Tokens   │
│   • Service Layer: Business logic isolated from controllers & storage  │
│   • ORM / Data Access: SQLAlchemy 2.0 with connection pooling          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ psycopg3 Connection Pool
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        DATA PERSISTENCE TIER                           │
│   PostgreSQL 18 Database Engine                                        │
│   • 17 Normalized Relational Tables with Foreign Key Constraints       │
│   • Schema Versioning & Migrations via Alembic                         │
│   • Audit Logging & Notification Event Storage                         │
└────────────────────────────────────────────────────────────────────────┘
```

## 2. Directory Separation & Organization

### Backend (`/backend`)
- **`app/core/`**: Configuration management (`BaseSettings`), database engine initialization, Argon2 & JWT security utilities, centralized exception handlers, and structured logging.
- **`app/models/`**: Normalized SQLAlchemy 2.0 ORM models split by domain:
  - `auth.py`: Users, Roles, Permissions, UserProfile, UserRoles, RolePermissions.
  - `membership.py`: MembershipPlans, Memberships, HierarchyRelationships.
  - `financial.py`: Payments, FinancialTransactions, CommissionLedger.
  - `land.py`: LandRecords.
  - `enquiry.py`: Enquiries.
  - `system.py`: Notifications, AuditLogs.
- **`app/schemas/`**: Pydantic v2 schemas for strict request/response data contracts.
- **`app/services/`**: Encapsulated business logic services (HealthService, UserService).
- **`app/api/`**: Dependency injection (`deps.py`) and versioned endpoints (`/api/v1`).
- **`alembic/`**: Migration scripts tracking schema history.

### Frontend (`/frontend`)
- **`src/components/ui/`**: Reusable design primitives (Button, Input, Modal, Table, Alert, Loading, PageHeader).
- **`src/components/layout/`**: Distinct responsive layouts for public (`MainLayout`), authentication (`AuthLayout`), and administrative dashboards (`DashboardLayout`).
- **`src/pages/`**: Modular page views segregated into `public/`, `auth/`, `admin/`, `member/`, and `staff/`.
- **`src/services/`**: Centralized Axios client (`api.ts`) with request/response interceptors and typed API endpoints.
- **`src/router.tsx`**: Declarative routing with code splitting, Suspense loading states, and Error Boundaries.

## 3. Security Architecture
- **Password Hashing**: Argon2id hashing algorithm configured with standard memory and iteration parameters (`argon2-cffi`), eliminating rainbow-table attacks.
- **Token Authorization**: RFC 7519 compliant JSON Web Tokens (JWT) signed with HMAC-SHA256 (`pyjwt`), carrying user identity, issued timestamp, expiration time, and role claims.
- **Role-Based Access Control (RBAC)**: Fine-grained permissions mapped from roles to protected API routes via FastAPI dependencies (`require_roles`).
- **Environment Isolation**: No secrets or connection strings hardcoded; loaded strictly via `.env` files with validation.

