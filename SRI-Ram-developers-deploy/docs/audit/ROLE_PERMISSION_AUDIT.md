# ROLE & PERMISSION AUDIT

- **Configured Roles (`backend/app/core/roles.py`):** `SUPER_ADMIN`, `ADMIN`, `DIRECTOR`, `STAFF`, `ACCOUNTS`, `SALES_EXEC`, `RERA_AGENT`, `CUSTOMER`.
- **Frontend Enforcement:** `RoleGuard` (`src/routes/RoleGuard.tsx`) wraps `/admin/*`, `/director/*`, `/staff/*`, `/customer/*`.
- **Backend Enforcement:** `require_roles(...)` & `get_current_active_user` enforce RBAC; `GET /api/v1/customers` scopes `CUSTOMER` to own `BuyerProfile`.
- **Gap:** Separate `LEADER` role & dedicated Leader portal routes require business confirmation.
