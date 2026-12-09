# Final Security Test Report (working evidence)

Command: `python -m pytest -q` from the supplied repository root. Result: **19 passed** in 42.81 seconds. The suite includes authentication, selected role restrictions, booking/payment and construction coverage, public scheme authorization, LEADER role assignment gating, and direct partner assignment fixture checks.

The new check confirms `/api/v1/membership/schemes`: anonymous 401, CUSTOMER 403, ADMIN 200. The authenticated administrative response intentionally retains legacy tier data and should only be available to authorized staff.

Not run: full API/role matrix, upload security, session expiry/revocation, CORS, rate limits, SQL injection testing, secret scan, migration rollback, production configuration, concurrency stress, backup restore, browser storage/session checks or production DB tests. The direct-assignment 32×128 fixture passed; a binary tree and multi-level payouts remain disabled pending legal/business approval. No claim of production security certification is made.
