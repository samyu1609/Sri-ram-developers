# Phase 23 - Performance Report (PART 1)

**Phase 23 was split in two. This archive is PART 1 (QA data harness + real data verification + baseline findings). PART 2 (the 18 behaviour checks, performance, DB constraints/backup-restore, frontend build, Chrome UI at 6 widths, screenshots) has NOT been run. Nothing below marked PASS was assumed.**

| Item | Status |
|---|---|
| API performance with 4,096 Members (list/export/dashboard latency) | NOT TESTED |
| 4,096 member logins | NOT TESTED |
| Seeding throughput (4,130 Argon2 accounts, direct ORM) | Measured: 94 s total (not an API benchmark) |
| Test-suite durations | Observed: the 32x128 pytest fixture took 11.3 s |
Note for Part 2: payments table is empty in the seeded data, so finance reports would not be representative at scale.
