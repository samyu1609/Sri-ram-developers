# Phase 27 - Part 6: extra-module research and what was added

Status words are literal. WRITTEN = code exists, NOT TESTED = not run (no network / packages in the build sandbox; only a TypeScript syntax parse was run).

## What other real-estate channel-partner portals offer (web research, Dec 2026)
Sources: sell.do channel-partner pages and 2026 buyer's guide, meon.co.in, Microsoft sales-performance material, Salesforce partner material.
Common modules: own payout / TDS status without calling anyone; dashboard of registrations, site visits, bookings, conversion and payout ageing; automatic commission calculation with expected earnings visible up front; overdue follow-up list; live inventory (available / blocked / sold); project and construction updates; secure document sharing; mobile alerts; leaderboard and what-if commission calculator in sales-performance tools.

## Already in the zip (not rebuilt)
Announcements, team health score, payment-due list, commission statement PDF, invitation link + QR, stage progress, attendance ring, meetings + reminders, commission list / hold, land holdings, team tree, All-members directory + CSV, receipts, member downline.

## Added in this part (WRITTEN, NOT TESTED) - `components/dashboard/ExtraModules.tsx`
1. Leader "Today's actions": missed-meeting hold, reviews waiting, overdue members + amount, next meeting, free first-level slots, next stage to-do. Each row links to the page where it is done.
2. Leader "Commission estimator": sale value x the office's current rate, minus TDS. Marked as an estimate; shows "not active" when the engine is off.
3. Member "Getting started" checklist: KYC, booking linked, first verified payment, documents verified. Hides itself when all are done.
All three use data the dashboards already load. No new backend call. en / ta / hi texts added.

## Shortlist for later (needs your decision or new backend)
| Module | Why | Needs |
|---|---|---|
| Payout ageing + expected-payment date on commission | Leaders see payout status without calling | backend field for expected pay date |
| Overdue reminder by SMS / WhatsApp to members | Leaders spend less time chasing | SMS provider template + consent |
| Live plot inventory (available / blocked / sold) | Leaders answer buyers | inventory API for Leader role |
| Project / construction progress for Members | Members trust and keep paying | office posts updates |
| Document vault + downloads (sale agreement, brochure) | Fewer WhatsApp requests | Leader-visible document type |
| Support tickets / grievance | Tracks complaints | new table |
| Leaderboard | Motivation | business decision: shows others' performance; privacy and fairness |

## One caution (not changed)
The brief describes a binary tree. The existing business / legal notes gate multi-level enrolment, and the code pays commission only on a real sale (single level, 10 percent paid rule, office sign-off). Keep that gate until your advocate confirms the plan.
