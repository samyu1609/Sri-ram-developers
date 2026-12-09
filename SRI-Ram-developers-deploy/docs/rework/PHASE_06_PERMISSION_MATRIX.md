# Phase 6 – Permission Matrix

This matrix describes the implemented runtime policy. Every API still applies endpoint checks and object scope; a role mapping alone never grants access to another person’s records.

| Role | Portal / broad access | Data scope and key restrictions |
|---|---|---|
| `SUPER_ADMIN` | Protected system governance; all permissions | Only a `SUPER_ADMIN` may grant or remove `SUPER_ADMIN`. Role/verification changes are audited. |
| `ADMIN` | Governance, user/role administration, company operations, audit | Company-wide operational scope; cannot assign `SUPER_ADMIN`. |
| `LEADER` | Leader portal; partner and brokerage views | Requires active, verified channel partner; direct attributed bookings and assigned network only; cannot view other leaders’ trees or customer KYC. |
| `MEMBER` | Member portal; own bookings, payments, documents, profile | Own records only; hierarchy endpoint hides children and downline counts; unverified members cannot use authenticated APIs. |
| `STAFF` | Staff operational workflows | Assigned customers, enquiries, visits, soil/estate work and bookings only as defined per endpoint; no buyer KYC vault files, bulk KYC, cross-staff reads, governance, or finance approval. |
| `DIRECTOR` | Legacy Director portal | Retained distinct role; operational read and selected workflow access as currently defined. Portal mapping to Admin is presentation only and does not make Director an Admin. |
| `ACCOUNTS` | Accounts portal | Retained distinct finance role; payment/brokerage/reconciliation capabilities per permission matrix. Portal mapping to Staff is presentation only and does not make Accounts assigned-work Staff. |
| `SALES_EXEC` | Staff portal | Legacy compatibility alias for Staff’s assigned-work boundary; removed from broad back-office authorization. |
| `RERA_AGENT` | Leader portal | Retained database role; authorization compatibility with Leader, requiring active verified partner and direct/assigned ownership. |
| `CUSTOMER` | Member portal | Retained database role; authorization compatibility with Member and own-record restrictions. |

## Permission families

The source of truth is `backend/app/core/roles.py` (`ROLE_PERMISSIONS`, role groups, `normalize_roles`, and `has_permission`). Endpoint-level object scope is enforced in `customers.py`, `referrals_tree.py`, `land_allocation.py`, `financial.py`, `documents.py`, `soil.py`, `enquiries.py`, and other API modules. Frontend module visibility and route entry are defined in `frontend/src/config/modules.ts`, `frontend/src/router.tsx`, and `frontend/src/services/permissionService.ts`; these are navigation controls, not security boundaries.

| Capability | SUPER_ADMIN | ADMIN | LEADER / RERA_AGENT | MEMBER / CUSTOMER | STAFF / SALES_EXEC | DIRECTOR | ACCOUNTS |
|---|---:|---:|---:|---:|---:|---:|---:|
| System role governance | Yes | Yes, except SUPER_ADMIN grant | No | No | No | No | No |
| Company-wide customer operations | Yes | Yes | No | No | No | Read-limited | Finance-limited |
| Own buyer data | Yes | Yes | Assigned network only | Own only | Assigned only | Existing read scope | Existing read scope |
| Other leader’s network | Yes | Yes | No | No | No | Existing read scope | Existing read scope |
| Customer KYC review | Yes | Yes | No | Own submission only | No bulk/retrieval | Existing read scope | Per finance/verification endpoints |
| Payment approval/refund | Yes | Yes | No | No | No | No | Yes |
| Operational enquiry/site visit | Yes | Yes | No | Submit own enquiry | Assigned scope | Existing scope | CRM role where endpoint permits |

## Compatibility rules

- No stored role name is renamed or deleted.
- `RERA_AGENT` ↔ `LEADER`, `CUSTOMER` ↔ `MEMBER`, and `SALES_EXEC` ↔ `STAFF` are runtime authorization compatibility pairs.
- `DIRECTOR` and `ACCOUNTS` remain distinct roles. Their portal entry mapping is not a privilege alias.
- New Leader assignment retains the legacy role and adds its compatibility counterpart; role updates write an audit event.
- `SUPER_ADMIN` is excluded from ordinary Admin role assignment.
