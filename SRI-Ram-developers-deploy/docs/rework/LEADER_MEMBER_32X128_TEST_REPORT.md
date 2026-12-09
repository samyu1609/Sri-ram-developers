# Leader/Member 32 × 128 Test Report

**Status: CORE ISOLATED FIXTURE PASSING; FULL ONBOARDING FLOW PARTIAL.**

The isolated SQLite fixture creates 32 verified LEADER/RERA partner user accounts and 4,096 linked MEMBER/CUSTOMER user accounts, with 128 buyer profiles assigned directly to each partner (4,128 test accounts, excluding the fixture Admin). It verifies unique sequential numeric IDs, role counts, profile-to-user links, direct assignment counts, and empty sponsor fields. It authenticates a Member and a Leader, checks the Member's own profile, confirms a Leader receives only its 128 assigned profiles, and confirms cross-partner access returns 403. It concurrently allocates 32 more member IDs and verifies uniqueness/continuity, then verifies sequence rollback/retry. All data is created only in the disposable SQLite test database. It does not create a binary hierarchy or calculate/pay compensation.

Test: `backend/tests/test_security_rules.py::test_32_verified_partners_with_128_direct_buyer_assignments` (suite passed; SQLite isolated fixture). The records are seeded directly in the test database rather than created through the account-registration API; password setup/reset and full onboarding workflow are not covered.

The source brief's use of “binary” remains unimplemented because existing legal/business clarification documents gate multi-level enrollment. No payout or legacy enrollment rules were activated.
