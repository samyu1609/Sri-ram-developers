# SECURITY AUDIT

- **Production Secret Guard (`backend/app/core/config.py`):** COMPLETED — rejects weak/default `SECRET_KEY` when `ENVIRONMENT=production`.
- **RBAC & IDOR (`customers.py`, `referrals_tree.py`):** COMPLETED — `CUSTOMER` scoped to own `BuyerProfile`; `DIRECTOR` allowed on `referrals_tree.py`; `CUSTOMER` blocked (401/403) on `/auth/users`, `/construction/projects`, `/audit/`.
- **Password Hashing:** `pwdlib` / `passlib` hashed passwords in `users.hashed_password`.
- **Backup & Restore:** `backend/scripts/backup_db.ps1` + `sriramcity_restore_test` drill verified.
