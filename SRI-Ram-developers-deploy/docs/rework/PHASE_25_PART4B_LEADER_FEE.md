# Phase 25 Part 4B - Leader joining fee (INR 50,000)

Source: user brief ("32 leaders pay 50,000, then we give them order-wise IDs") and `SRI RAM CITY.pdf` ("Directors 50,000 Company Share one time").

## Decisions taken (defaults - confirm with business / legal)
| Question | Default built | Setting |
|---|---|---|
| Online or office-recorded? | Office-recorded (bank transfer / UPI / cash / cheque + reference + date). No gateway. | - |
| Fee before or after activation? | Fee VERIFIED first; activation link is blocked until then (so IDs go out in fee-cleared order). | `LEADER_FEE_REQUIRED=true` |
| Amount | Exactly INR 50,000, no part payment | `LEADER_JOINING_FEE` |
| Verification | Second Admin verifies (maker/checker) | `LEADER_FEE_MAKER_CHECKER` |
| Receipt series | `LDR-RCPT-<year>-<6 digits>`, only for VERIFIED fee, kept after refund | - |
| Refund | Request (reason >= 10 chars) -> different Admin approves with bank reference; Leader is SUSPENDED; row never deleted | - |

## Not changed
Leader ID (`SL-YYYYMM-NNN`) is still allocated when Admin creates the Leader. "Order-wise" therefore equals creation order: create the Leader after the money arrives, or switch to allocate-on-verify (not built).
Reactivating a suspended Leader does not re-check the fee.

## Files
Backend: `models/leader_fee.py`, `services/leader_fee_service.py`, migration `j6k7l8m9n0o1`, endpoints under `/admin/leaders/{id}/fee...` and `/leader/team/fee`.
Frontend: `LeaderFeePanel.tsx` ("Joining fee" tab in Leader detail).
Tests: `test_phase25_leader_fee.py` (6). Also fixed 3 stale tests (migration head x2, lowercase login-ID helper, boolean flag in sensitive-key check).

## Update (Part 5 close-out): reactivation fee gate
Reactivating a SUSPENDED Leader now uses the same check as the first activation link (`require_fee_for_activation`). A plain suspension keeps its verified fee, so reactivation works. A refund removes the verified fee, so reactivation returns 409 `FEE_NOT_VERIFIED` until a new INR 50,000 fee is recorded by one Admin and verified by another. Covered by `test_reactivation_needs_a_verified_fee_after_a_refund`. Follows `LEADER_FEE_REQUIRED`.
