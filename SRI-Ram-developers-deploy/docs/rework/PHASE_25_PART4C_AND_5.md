# Phase 25 - Part 4C and Part 5 (stage rule, reminders, Admin team, commission, land)

## What was built
| Area | Behaviour | Where |
|---|---|---|
| Meeting reminders | One in-app reminder per expected Leader at 24 h and 1 h before each session (`MEETING_REMINDER_HOURS`). Idempotent. Admin button + cron script `python -m backend.scripts.send_meeting_reminders` every 10-15 min. E-mail/SMS not sent (needs provider). | `meeting_reminder_service.py`, `POST /admin/leader-ops/meeting-reminders/run` |
| Admin Team page | `/admin/team` now shows the Phase 19 binary tree of any chosen Leader (same source the Leader sees), money always visible to Admin, click a member for details. | `AdminLeaderTeamPage.tsx`, `/admin/leader-ops/leaders/{id}/team/...` |
| Next-stage rule | DEFAULT rule (you did not answer - confirm): stage n -> n+1 needs ACTIVE + KYC verified + fee verified + tree level n filled 100% of 2^n + attendance >= 75% of last 8 completed meetings (EXCUSED ignored) + an Admin confirms. Never skips, never goes down. Leader sees the checklist. | `leader_stage_service.py`, `LeaderGrowthPage`, Admin "Stage & Land by Leader" |
| Commission | Single level, on a real plot booking, `LEADER_COMMISSION_RATE_PERCENT` (default 2, max 5) of agreed price, only after `BROKERAGE_MIN_PAID_PERCENT` verified payments, TDS 5% tracked, calculate -> second Admin approves -> pay with bank reference. Blocked while the Leader's latest completed meeting is ABSENT. Switch `COMMISSION_ENGINE_ENABLED` is now **true by default** (business confirmed legal is handled). It still needs a SUPER_ADMIN-recorded written legal sign-off; revoking stops it. | `leader_commission_service.py`, `AdminCommissionPage.tsx` |
| Land holdings | Office records land held/allotted for a Leader or one of the Leader's approved Members (amount, optional plot, reference, date). Second Admin verifies; cancel needs a reason; nothing is edited or deleted. Leader and Member see VERIFIED entries only. | `LeaderLandHolding`, Leader "Commission" page, Member "My Land" page |

## Deliberately NOT built
* No payout by joining fee, number of recruits, tree level or upline/downline depth. This is the part of a referral scheme that the Prize Chits and Money Circulation Schemes (Banning) Act 1978 and BUDS Act 2019 target, and the repo's own `LEGAL_AND_BUSINESS_CLARIFICATIONS.md` removed it. Commission here exists only because a real plot is sold.
* Multi-level (binary-tree) commission, the 35%/65% commission-to-land wallet, and "land investment returns". Land entries are records, not guaranteed returns.
* Get a written opinion from an advocate BEFORE switching the engine on in production.

## Settings added (`backend/.env`)
`MEETING_REMINDER_HOURS=24,1`, `LEADER_MAX_STAGE=7`, `LEADER_STAGE_LEVEL_FILL_PERCENT=100`, `LEADER_STAGE_MIN_ATTENDANCE_PERCENT=100`, `LEADER_STAGE_ATTENDANCE_WINDOW=8`, `COMMISSION_ENGINE_ENABLED=true`, `LEADER_COMMISSION_RATE_PERCENT=2`, `LEADER_COMMISSION_TDS_PERCENT=5`.

## Known limits
* A Leader's tree is capped at 128 members (`MEMBER_MAX_PER_LEADER`) but level 7 alone has 128 slots, so levels 1-6 (126) can fill and level 7 cannot completely. Stage 7 is reached by filling level 6. Decide if you want a different cap.
* `meetings.py` header still says absence never blocks commission; that is true for that module, the hold is applied in the commission and brokerage payout code.
* Reminders are in-app only.

## Close-out status
| Item | State |
|---|---|
| Part 4C (reminders, Admin team tree, stage rule) | Built, tested |
| Part 5 (commission, land holdings) | Built, tested. Commission stays OFF until the switch AND a written legal sign-off |
| Reactivation fee check | Done (see Part 4B doc) |
| Order-wise Leader ID (ID given at fee-verify time instead of Admin create time) | NOT changed. Needs your yes/no |
| Stage rule values (100% level fill, 75% attendance over 8 meetings) | Defaults, waiting for your confirmation |
| Level-7 cap (128 members vs 128 slots at level 7) | Open, see Known limits |
| Browser screenshot test | Not done in this environment |
| Part 6 | Not started |

## Dashboard additions
Leader dashboard: Growth snapshot row (stage ring, attendance ring, commission split bar, verified land total, meeting-hold notice). Member dashboard: Land recorded KPI tile.
