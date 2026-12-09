# Migration Safety Fix Report

## Change

Revision `7b3c9e1a4f20` no longer drops/recreates legacy membership, hierarchy, commission, land, payment or ledger structures. Its upgrade adds ERP tables, columns, indexes and constraints only; it preserves legacy land columns and makes new financial/booking links nullable where historical records cannot be safely mapped. Schema inspection makes table, column, index, foreign-key and unique-constraint creation safe to retry when a deployment partially completed or the physical schema is ahead of Alembic's recorded revision. Timestamp defaults use portable `CURRENT_TIMESTAMP`.

The downgrade deliberately raises before DDL because reversing the revision could erase business records. This fix updates an existing revision that has not been pushed/deployed from this branch; if any environment already recorded `7b3c9e1a4f20`, Alembic will not rerun the changed body there. Reconcile actual database state and migration stamp first.

## Verification

- `python -m pytest -q backend/tests/test_migration_safety.py`: **3 passed**. The test builds an isolated SQLite fixture from the initial schema, seeds synthetic legacy membership, hierarchy, commission, land, payment and financial rows, applies the upgrade twice, and asserts rows and old columns remain.
- `python -m pytest -q backend/tests`: **28 passed in 109.44s** before the final small test-data extension; the focused migration suite was rerun afterward and still passed.
- `git diff --check`: no whitespace errors after EOF cleanup (line-ending notices on other existing files are informational).
- No production/live database was connected or modified.

## Still pending

No PostgreSQL clone or restore target was available, so PostgreSQL migration behavior, backup restore and existing production physical-schema drift reconciliation remain unverified. The SQLite fixture is meaningful migration regression coverage, but it does not certify production rollout. Browser QA, screenshots, authenticated-language coverage and PDF financial reconciliation are unrelated outstanding project items and remain incomplete.
