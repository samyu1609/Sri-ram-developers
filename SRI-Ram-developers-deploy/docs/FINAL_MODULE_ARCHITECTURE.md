# SRI RAM CITY – FINAL MODULE ARCHITECTURE (RERA REAL ESTATE & MANAGED ESTATE ERP)

## 1. High-Level Enterprise Architecture

```
+-----------------------------------------------------------------------------------------+
|                                    CLIENT APPLICATION LAYER                             |
|  - React 18 / Vite 6 / TypeScript   - Bilingual Support (English / Tamil / Hindi)      |
|  - Public Discovery Portal          - Layout Inventory & DTCP/TNRERA Sanctions          |
|  - Buyer Conveyance Vault           - Accounts Escrow, RERA Agent & Admin Consoles      |
+--------------------------------------------+--------------------------------------------+
                                             |  Axios HTTP / JWT Bearer Tokens
                                             v
+-----------------------------------------------------------------------------------------+
|                                    API ROUTING LAYER (FastAPI)                          |
|  /health            /auth                /land (/projects)       /land-allocation       |
|  /stages            /financial           /referrals (partners)   /membership (buyers)   |
|  /documents (vault) /soil (/estate-addons) /site-visits          /enquiries             |
|  /employees         /audit                                                              |
+--------------------------------------------+--------------------------------------------+
                                             |  SQLAlchemy 2.0 ORM / Psycopg 3
                                             v
+-----------------------------------------------------------------------------------------+
|                           RELATIONAL PERSISTENCE LAYER (PostgreSQL 18 / SQLite)         |
|  - 24 Normalized Relational Tables (Zero MLM / Deposit / Binary-Tree Tables)            |
|  - Row-Level Locking (FOR UPDATE) & Partial Unique Index for Concurrent Plot Booking    |
|  - Stage-Wise Booking Milestones (Token, Agreement 30%, Development/Reg 70%, Completed) |
|  - Immutable Regulatory Audit Trail with Old/New JSONB State Diffs                      |
+-----------------------------------------------------------------------------------------+
```

---

## 2. Backend Service & Model Architecture (`backend/app/`)

```
backend/app/
├── api/
│   ├── deps.py                    # JWT decoding, UUID sub normalization, require_roles() & require_permissions()
│   └── v1/
│       ├── api.py                 # Central APIRouter mounting all 14 compliant ERP routers
│       └── endpoints/
│           ├── auth.py            # Registration (CUSTOMER), JWT login (+LOGIN audit), role governance (/roles, /users)
│           ├── land.py            # LayoutProject (DTCP, TNRERA, village, survey) & LandRecord plot inventory CRUD
│           ├── land_allocation.py # Direct Plot Booking & blocking (/block, /book) with FOR UPDATE concurrency lock
│           ├── stages.py          # 4-stage real estate milestone templates & per-booking milestone schedules
│           ├── financial.py       # Milestone payment receipts (SRC-RCPT-*), Accounts verification, pending balance & refunds
│           ├── referrals.py       # Single-level TNRERA Channel Partner onboarding & flat 2%-5% brokerage post-verification
│           ├── membership.py      # Plot Buyer Profile & Aadhaar/PAN KYC onboarding (SRC-BUY-*)
│           ├── documents.py       # Public statutory approvals vs. private Buyer KYC / Sale Agreement / Patta / EC / Deed Vault
│           ├── soil.py            # Geotechnical soil types, agro soil health tests (pH/NPK/EC) & Estate Add-on tracking
│           ├── site_visits.py     # Property site visit scheduling & transit pickup CRM
│           ├── enquiries.py       # Public customer enquiries & sales executive pipeline
│           ├── employees.py       # Staff directory & SALES_EXEC / ACCOUNTS department onboarding
│           ├── audit.py           # Immutable regulatory audit trail queries & entity history
│           └── health.py          # Database engine connectivity & status probe
├── core/
│   ├── config.py                  # Pydantic Settings (.env, JWT, CORS)
│   ├── database.py                # SQLAlchemy engine factory (PostgreSQL 18 / SQLite), SessionLocal, Base
│   ├── exceptions.py              # AppException hierarchy with Decimal-safe jsonable_encoder validation details
│   ├── logging.py                 # Structured application logging
│   ├── roles.py                   # 6 RBAC roles (SUPER_ADMIN, ADMIN, ACCOUNTS, SALES_EXEC, RERA_AGENT, CUSTOMER)
│   └── security.py                # Argon2id (stdlib scrypt fallback) hashing & PyJWT HS256 bearer tokens
├── models/                        # SQLAlchemy 2.0 Declarative Models (24 Tables)
│   ├── base.py                    # PortableUUID & PortableJSON (PostgreSQL native UUID/JSONB, SQLite compatible)
│   ├── auth.py                    # User, Role, Permission, UserProfile, user_roles, role_permissions
│   ├── land.py                    # LayoutProject, LandRecord
│   ├── membership.py              # BuyerProfile
│   ├── channel_partner.py         # ChannelPartner, BrokerageRecord
│   ├── land_allocation.py         # PlotBooking
│   ├── stage.py                   # BookingMilestone
│   ├── financial.py               # Payment, FinancialTransaction
│   ├── soil.py                    # SoilTypeMaster, SoilTestRequest, EstateAddonProject
│   ├── site_visit.py              # SiteVisit
│   ├── document_record.py         # DocumentRecord
│   ├── enquiry.py                 # Enquiry
│   ├── employee.py                # Employee
│   └── system.py                  # Notification, AuditLog
├── schemas/                       # Pydantic v2 Validation Schemas
│   ├── base.py, user.py, enquiry.py, land.py, enterprise.py, health.py
└── services/
    ├── audit_service.py           # Shared Decimal/UUID/datetime-safe log_audit_event() helper
    ├── booking_service.py         # Atomic plot locking, milestone generation & payment allocation helpers
    ├── health_service.py          # Engine probe wrapper
    └── user_service.py            # Authentication & CUSTOMER self-registration service
```
