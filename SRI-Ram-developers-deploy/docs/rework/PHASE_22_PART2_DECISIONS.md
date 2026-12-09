# Phase 22 part 2 - decisions taken for the two open questions

The product owner said "do everything" without answering the two questions at the end of Part 1, so these are **working
defaults chosen by the developer**. Each is one place in code to change. Confirm or correct them.

## 1. Meetings
| Question | Default built | Where to change |
|---|---|---|
| One-off or weekly? | **Both.** `recurrence = NONE` (one session) or `WEEKLY` until `repeat_until`, max 52 sessions. No daily / monthly. | `meeting_schedule.py` |
| Who is invited? | **`ALL_ACTIVE`** (every ACTIVE Leader at that moment) or **`SELECTED`** (chosen ACTIVE Leaders, max 500). No groups: no Leader-group concept exists in the data model. | `meeting_service.create_meeting` |
| Who creates / marks attendance? | ADMIN / SUPER_ADMIN with `meetings:manage`. Leaders see only their own invitations and own attendance (`meetings:read_own`). | `core/roles.py` |
| Attendance | PRESENT / ABSENT / EXCUSED, only after the session has started. A Leader who is not marked stays **unmarked**; nobody is auto-marked absent. | `mark_attendance` |
| Absence follow-up | ABSENT rows get a follow-up trail OPEN -> CONTACTED -> CLOSED with a note. Admin queue at `GET /admin/meetings/followups`. | `update_followup` |
| **Commission** | **Absence has no effect on commission, brokerage, customers or account status.** The service imports nothing from those modules (a test checks the imports). | - |

## 2. Report export matrix (permission `reports:export_<name>`, checked on every call)
| Report | Roles | Scope |
|---|---|---|
| `collections` (verified collections, approved refunds, net) | ADMIN, SUPER_ADMIN, ACCOUNTS | company-wide, date range |
| `member-ledger` | MEMBER (and CUSTOMER) | **own rows only**, from the token |
| `meeting-attendance` | ADMIN, SUPER_ADMIN | all sessions in range |
| Leader customer portfolio | LEADER (`portfolio:export_own`), ADMIN (`portfolio:export`) | already existed (Phase 20) |
| STAFF / SALES_EXEC | none | no export of their own |
| DIRECTOR | none | read-only dashboards only; no export |

**Unmasked values: nobody.** Aadhaar, PAN and bank numbers are not in any report; mobile numbers are last-4. `unmasked=true`
is refused with 403. If the business later needs an unmasked export it must be a new permission with its own audit rule.
Every export writes one `REPORT_EXPORTED` audit row (report, format, row count, date range, IP). Limits: 10,000 rows
(CSV/Excel), 2,000 (PDF / print view) -> 413; 30 exports per user per hour -> 429 (`REPORT_EXPORT_*` settings).
