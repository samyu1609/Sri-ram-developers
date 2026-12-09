# Phase 19 — OTP Verification Report

## 1. Headline (read this first)
| Claim | Status |
|---|---|
| Real SMS OTP (MSG91) is **working** | **NO. Not claimed.** Code is written; never run against MSG91. No credentials, no DLT template, no handset test. |
| Real e-mail verification (SMTP) is **working** | **NO. Not claimed.** Code is written; never run against a mail server. |
| Local development OTP mode exists and cannot run in production | Implemented; the production refusal is covered by a written test that has **not been run**. |
| OTP lifecycle rules (expiry, single use, brute force) | Implemented; covered by written tests that have **not been run**. |

`GET /member-registration/provider-status` reports `NOT_CONFIGURED`, `LOCAL_DEV` or `REAL_CONFIGURED_UNTESTED` and a constant `delivery_verified: false`. The system will not report delivery as verified; only a human running `scripts/test_otp_delivery.py` and recording the evidence line below can establish it.

## 2. Providers
| Channel | Real provider | Settings | Dev-only provider |
|---|---|---|---|
| SMS | MSG91 `POST https://control.msg91.com/api/v5/otp` | `SMS_PROVIDER=msg91`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` (DLT-approved template mandatory in India) | `local_dev` |
| E-mail | SMTP (existing `SMTP_*` settings) | `EMAIL_VERIFICATION_PROVIDER=smtp` | `local_dev` |

The MSG91 request shape was written from knowledge of its v5 OTP API **without being able to call or re-read it here**; confirm parameters/headers/response format against MSG91's current documentation. "Accepted by provider" is recorded as `SENT` but is **not** proof that the handset received it (DLT/operator filtering is common).

## 3. Local development mode
`SMS_PROVIDER=local_dev` / `EMAIL_VERIFICATION_PROVIDER=local_dev` plus `OTP_LOCAL_DEV_OUTBOX_DIR` writes the code to a file headed "LOCAL DEVELOPMENT OTP - NOT SENT". Three guards: (1) `Settings` refuses to start if `ENVIRONMENT` is not development/dev/local/test and either provider is `local_dev` or the outbox dir is set; (2) the provider itself re-checks the environment; (3) `provider-status` shows `LOCAL_DEV` so the UI (Part 2) can show a visible banner. It has no bypass code and does not accept a fixed OTP.

## 4. OTP rules and where they are enforced (`services/otp_service.py`)
| Rule | Implementation | Test (written, unrun) |
|---|---|---|
| Random code | `secrets.choice`, 6 digits | — |
| Stored safely | keyed HMAC of `challenge_id|code`; code never stored, logged or returned | — |
| Expiry | 5 min (`OTP_EXPIRE_MINUTES`); expired → rejected and consumed | `test_otp_expired_and_reuse_rejected` |
| Single use | verified/superseded/burned rows have `consumed_at`; never match again | same |
| New code supersedes old | earlier live challenges consumed on issue | `test_new_otp_supersedes_old` |
| Brute force | 5 wrong guesses (`OTP_MAX_VERIFY_ATTEMPTS`) burn the challenge | `test_otp_wrong_code_burns_after_5…` |
| Send flooding | 45 s cooldown, 5/hour per destination, 20/hour per IP | `test_send_rate_limit_per_destination` |
| Undelivered code | if the provider fails the challenge is consumed immediately and a 502 returned | — |
| Not configured | HTTP 503, **no challenge created** | `test_provider_not_configured_never_pretends` |
| Constant-time compare | `hmac.compare_digest` | — |
| Generic errors | wrong / expired / used all return the same message | — |
| Duplicates | partial unique indexes + service checks on mobile/e-mail | `test_duplicate_mobile_and_email_blocked` |

Known gaps: limits are per destination and per IP, **not per registration**, and there is no CAPTCHA; an attacker with many IPs and many fresh mobile numbers can still cost SMS credits. Cap SMS spend at the provider.

## 5. Delivery test evidence — **EMPTY (nothing has been tested)**
After running `python -m backend.scripts.test_otp_delivery sms|email <destination>` paste the printed `EVIDENCE …` line here, one per channel. Until both lines exist this report must keep saying "not verified".

| Date (UTC) | Channel | Provider | Delivered (human-confirmed) | Evidence line |
|---|---|---|---|---|
| — | SMS | MSG91 | not tested | — |
| — | E-mail | SMTP | not tested | — |

## 6. What was actually run
Nothing end-to-end. Syntax-checked all new Python files. Ran in isolation (no DB/web stack): Fernet encrypt/decrypt, key rotation, wrong-key failure, production-without-key refusal, masking, blind-index determinism, Aadhaar Verhoeff checksum. The OTP service, providers, API and tests are unexecuted.
