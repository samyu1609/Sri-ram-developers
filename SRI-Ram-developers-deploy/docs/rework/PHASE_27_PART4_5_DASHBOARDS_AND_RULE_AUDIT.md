# Phase 27 - Parts 4 and 5: dashboards + rule audit

Status words are literal. WRITTEN = code exists. NOT TESTED = not run (the build sandbox had no network, so no fastapi / pytest / npm packages).
Only `py_compile` (new test file) and a TypeScript syntax parse (changed .tsx / .ts files) were run, and both passed.

## Part 4 - Dashboards (WRITTEN, NOT TESTED)
Most of the Leader and Member dashboards (KPI cards, trend chart, status bars, rings, GrowthSnapshot with stage / attendance / commission / land) was already in the zip. What was missing:
- Leader dashboard, panel "Commission and land investment": the dashed note "not shown yet" is gone. It now shows team commission PAID (after TDS) with approved / waiting amounts, the "commission not active yet" hint when the engine is off, the missed-meeting hold, and verified land total with entry count and sq ft. All from the existing `/leader/ops/commissions` and `/leader/ops/land` calls (no new backend).
- Member dashboard: new panel "Land recorded for me" (the same `LandTable` the Leader uses, from `/member/land`). `MyTeamCard` got a paying / overdue / not-started proportion bar.
- i18n en / ta / hi rows added; the old `portal.dash.ldr2.com.note` row removed.
- Not changed on purpose: `TeamParts.tsx` "Payment amounts ... are not shown" is NOT stale. It shows only when the office turns `LEADER_CAN_SEE_MEMBER_PAYMENTS` off (`money_visible` false).
- Member "commission": the backend has commission for Leaders only (single level, on a real sale). A Member has no commission to show, so none was invented.

## Part 5 - Rule audit (WRITTEN, NOT TESTED)
New: `backend/tests/test_phase27_rule_audit.py`
| Rule | Test |
|---|---|
| Order-wise Leader number follows the first VERIFIED Rs 50,000 fee, not creation order | `test_order_no_follows_fee_verification_order_not_creation_order` |
| 32 Leaders -> numbers 1..32, no gap, no repeat | `test_thirty_two_leaders_get_numbers_one_to_thirty_two_without_gaps_or_repeats` |
| 2 direct slots, spill to level 2, only an Admin opens a slot, new slot is first level | `test_binary_spillover_fills_level_two_before_level_three_and_only_admin_opens_slots` |
| Stage needs level filled AND attendance; one step at a time (1->2->3) | `test_stage_needs_level_filled_and_attendance_and_moves_one_step_at_a_time` |
| 128 members per Leader; teams do not mix | `test_leader_capacity_is_128_and_teams_do_not_mix` |
Already covered elsewhere (unchanged): 2-slot grant / revoke / audit (`test_phase25_leader_slots.py`), fee + receipt + refund (`test_phase25_leader_fee.py`), commission meeting hold, stage top, land (`test_phase25_part4c_part5.py`), 128-capacity invitation refusal (`test_phase19_member_onboarding.py`), Leader first login (`test_phase27_leader_activation_steps.py`).

### Open owner decision (not changed)
Nothing in the code stops a 33rd Leader. "32" appears only as the CSV import size and the demo seed size. Order numbers keep counting 33, 34 ... . If the business wants a hard cap of 32 Leaders, say so and it will be added at fee verification with a test.

## Run on your machine
    pytest backend/tests/test_phase27_rule_audit.py
    pytest backend/tests/test_phase27_leader_team_directory.py backend/tests/test_phase27_member_downline.py backend/tests/test_phase27_leader_activation_steps.py
    cd frontend && npm run build
Send the failures back and they will be fixed. Everything not listed as passed above is NOT TESTED.

## Dev logins (WRITTEN, NOT RUN)
`python -m backend.scripts.seed_dev_login_accounts` (repo root, migrated DB, ENVIRONMENT=development/test/local only).
Admin `admin` / `admin123`; Leader (`SL-YYYYMM-NNN`, printed) / `leader123`; Member (`MB-YYYYMM-NNNN`, printed, under that Leader) / `member123`.
Public passwords: development only; delete these accounts before going live.
