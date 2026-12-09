# FOUR PORTAL VERIFICATION

| Portal | Route Prefix | Current Role(s) | Browser QA | Backend RBAC | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADMIN** | `/admin/*` | `ADMIN`, `SUPER_ADMIN` | 14 Portal + 9 ERP routes PASS | `ADMIN_ROLES` enforced | **COMPLETED** |
| **LEADER** | `/leader/*` | Not yet created (uses `DIRECTOR`/`RERA_AGENT`) | N/A | N/A | **MISSING** |
| **MEMBER** | `/customer/*` | `CUSTOMER` | 8 routes PASS + RoleGuard blocks | `CUSTOMER` scoped to own profile | **COMPLETED** |
| **STAFF** | `/staff/*` | `STAFF` | 4 routes PASS + RoleGuard blocks | `BACKOFFICE_ROLES` enforced | **COMPLETED** |
