# Phase 22 - Notification centre: tests and status

## Built in this batch (backend only)
| Requirement | State |
|---|---|
| In-app notification centre, read / unread | **Built.** `GET /api/v1/notifications` (filters: `unread_only`, `notification_type`, `date_from`, `date_to` inclusive; `page`, `page_size` <= 100; `meta.unread_count`), `GET /notifications/unread-count`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`. The older `GET /auth/notifications` still works. |
| Privacy | A user can only list / change their own notifications. Another user's id answers 404. |
| No duplicate notifications from retries | **Built.** `notifications.dedupe_key` + UNIQUE `(user_id, dedupe_key)` (migration `b3d4e5f6a7c9`). `notify_user` / `notify_admins` accept `dedupe_key`; insert runs in a SAVEPOINT so losing a race never aborts the caller's transaction. |
| Events wired with a key | payment VERIFIED, payment REJECTED, refund requested / decided (requester and customer), member registration approved (to the Leader). |
| Registration submitted / rejected, Leader application events, payment submitted + pending, booking created / status changed | **Built (Part 1).** Keys: `registration:<id>:SUBMITTED`, `registration:<id>:REJECTED:leader`, `leader_application:<id>:<STATE>`, `payment:<id>:SUBMITTED` / `PENDING`, `booking:<id>:<STATUS>`. A member rejection tells the Leader THAT it happened, never the reason. |
| Document requests, meeting schedules | **Not built.** No document-request notification exists yet; meeting schedules need the meetings module (Part 2). |
| E-mail / SMS / push | **Not built.** Only password-reset and Leader-activation mail exist (SMTP). No provider is configured for notifications, so nothing is sent; the rule "only when a real provider is configured" is satisfied by sending nothing. |
| Notification bell / centre screen in the UI | **Not built.** API client `notificationsApi` is in `frontend/src/services/api.ts`. |

## Tests (run in Part 1 - all pass)
File: `backend/tests/test_phase22_notifications.py` (9 tests). One wrong assertion from the earlier batch was fixed: a repeated verify answers 409, not 400.
| Test | Proves |
|---|---|
| `test_same_event_key_creates_one_notification_per_user` | same key twice -> one row; same key for another user and another key for the same user are allowed; no key = no de-dup |
| `test_database_itself_refuses_a_duplicate_key` | the UNIQUE constraint holds even if code is bypassed; many NULL keys are fine |
| `test_a_payment_verification_notifies_the_buyer_exactly_once` | a retried verify is refused (400) and the buyer still has exactly one "verified" notice; reject path notifies |
| `test_list_is_paginated_filtered_and_private` | pages, totals, newest first, type / unread filters, 422 on bad input, no cross-user leak, 401/403 unauthenticated |
| `test_date_range_is_inclusive_of_the_end_day` | `date_to` includes the whole last day |
| `test_mark_one_and_mark_all_read_and_unread_count` | read is idempotent, other users' ids -> 404, read-all only touches own rows |
| `test_legacy_auth_notifications_route_still_works` | backwards compatibility |

Run: `pytest backend/tests/test_phase22_notifications.py`, then the full `pytest backend/tests` (the signature change of
`notify_user` / `notify_admins` is backward compatible, but only a full run proves it).

## Manual checks
1. `alembic upgrade head` then `alembic downgrade -1` then `upgrade head` on a copy of the database.
2. Verify one payment, then repeat the PATCH quickly twice: the buyer's bell shows one new item.
3. Two browsers, two users: each sees only their own list; read-all in one does not change the other.

## Added in Part 1
| Test | Proves |
|---|---|
| `test_payment_submission_and_booking_notify_the_buyer_once_each` | one "Booking update" and one "payment pending verification" notice |
| `test_member_rejection_notifies_the_leader_once_without_the_reason` | retried reject refused (409); the Leader has one notice and it does not contain the reason |

Alembic head is now `b3d4e5f6a7c9`; two older tests that hard-coded the previous head were updated.
