# Phase 19 — Privacy & Security Report

**Unexecuted Part 1.** Controls below are implemented in code; items marked *(tested)* have a written test that has **not been run**.

## 1. Sensitive data inventory
| Data | Collected? | Stored as | Shown to |
|---|---|---|---|
| Aadhaar number | only if `COLLECT_AADHAAR=true` (default **false**) | Fernet ciphertext + keyed blind index + last-4 | Leader: **never**. Admin: `XXXX XXXX 1234`. Full value: SUPER_ADMIN reveal endpoint only, audited |
| PAN (applicant) | only if `COLLECT_AADHAAR=true` (see note) | ciphertext + blind index | Leader never; Admin masked (`AB*******F`) |
| Bank account | only if `COLLECT_BANK_DETAILS=true` (default **false**) | ciphertext + last-4 (IFSC/bank name plain) | Leader never; Admin `******7890` |
| Mobile / e-mail | yes (required for OTP) | plain (needed for login/OTP) | Leader: masked. Admin: full |
| Password | yes | Argon2id/scrypt hash only; moved to `users` on approval and cleared from the application | nobody |
| OTP | transient | keyed HMAC only | nobody |
| Consent | yes | notice/terms version, timestamp, IP | Admin |

Note: PAN is currently gated by the Aadhaar flag in `inspect_invitation`; a separate `COLLECT_PAN` flag would be cleaner — open item.

**Legal position (not decided by this phase):** Aadhaar collection by a private real-estate/introducer business is restricted (Aadhaar Act and UIDAI rules; masking/consent obligations). Bank details are a purpose-limited need. Both flags default off; turn them on only on written advice from counsel, and then publish a matching privacy notice. The DPDP Act 2023 consent/notice/retention duties also apply; no retention/deletion job exists yet.

## 2. Controls
| Control | Where |
|---|---|
| Field encryption (Fernet, multi-key rotation) | `core/field_crypto.py` — encrypt/decrypt, rotation, wrong-key and missing-key behaviour **run in isolation: pass** |
| Keys required in production; ephemeral dev key otherwise | `config.py` validator + `field_crypto._keys` (production refusal run in isolation: pass) |
| Masking helpers | `mask_aadhaar/pan/account` (run: pass) |
| Aadhaar format + Verhoeff checksum | `schemas/member_onboarding.py` (checksum run: pass) |
| Leader sees no Aadhaar/PAN/bank at all | `leader_members()` returns name, masked contact, status only *(tested: `test_leader_sees_only_own_records_and_no_sensitive_fields`)* |
| Admin masked by default; reveal SUPER_ADMIN + audit | `admin_view`, `reveal_sensitive` *(tested)* |
| `Cache-Control: no-store` on every Phase 19 response carrying personal data | endpoints |
| Ownership from invitation only; applicant cannot pick a Leader | `start_registration` |
| Invitation/registration tokens: 256-bit random, hashed at rest, generic errors, IP throttle on failures | service |
| Invitation token also stored Fernet-encrypted so a Leader can re-display the link; rotation revokes | `LeaderInvitation.token_enc` |
| Duplicate mobile/e-mail/Aadhaar/PAN | partial unique indexes + service check; one generic message (does not reveal which) |
| Audit trail | started, submitted, approved, rejected, reveal, invitation created/rotated; sensitive values never written to audit (only masked contact / booleans) |
| Production guardrails | local_dev OTP, outbox dir, missing encryption key all refuse startup *(tested, unrun)* |

## 3. Known weaknesses / not yet done
1. **Not executed.** Everything above except the isolated crypto/checksum runs is unverified.
2. Blind index is deterministic: anyone with DB access **and** the key can test guessed Aadhaar numbers; Aadhaar's small keyspace makes the key the only protection. Key custody matters most.
3. Key management: keys live in an environment variable. There is no KMS/HSM, no automated rotation job, and **no re-encryption script** (MultiFernet decrypts old data; re-writing under the new key is not implemented). Losing the key makes stored data unrecoverable — back it up separately.
4. Mobile and e-mail are stored in plain text, and the full e-mail/mobile are visible to Admin.
5. No data-retention/erasure job for rejected applications (DPDP).
6. No CAPTCHA, no reverse-proxy client-IP handling, no SMS-spend cap.
7. The dev ephemeral key means development data written to encrypted columns is lost on restart (intentional, logged).
8. Capacity (128) is app-level; PostgreSQL row lock protects it, SQLite does not.
9. Earlier-phase `referral_commission` code/UI and `BuyerProfile` (which stores plain Aadhaar and has sponsor/placement columns) still exist and were **not reviewed or changed**. They are outside Phase 19 but conflict with "no commission for registrations" and "no recruitment tree" if wired to the new flow. Review in Part 2.
10. Frontend not built: no masking in UI exists yet because no UI exists yet.

## 4. Part 2 security tasks
Run all tests; PostgreSQL migration run; UI that never requests or renders sensitive values for Leaders; QR rendering without leaking the token to third parties (render locally, do not call an external QR API); remove token from the address bar after load (as the Phase 18 activation page does); privacy-notice/terms pages (legal text supplied by the client); `COLLECT_PAN` flag; re-encryption script; withdraw endpoint.

## Part 2 addendum (frontend) - not browser-tested
* Invitation token removed from the URL on load; per-applicant registration token in `sessionStorage` (tab-scoped, cleared with the tab; **a residual XSS risk the project's own auth deliberately avoids for access tokens** - accepted here because the token only drives one draft; say so if you prefer memory-only and accept stranded drafts on reload).
* QR generated locally; the invitation link is never sent to a QR web service.
* Public calls use a separate axios instance (no cookies, no session refresh side-effects). `Cache-Control: no-store` already comes from the API.
* Admin reveal values live in component state only and are cleared on hide/close; the API response is `no-store` and each reveal is audited.
* Leader views show masked mobile/e-mail only; no Aadhaar/PAN/bank field exists in any Leader response or screen.
* **Open:** no CAPTCHA, `X-Forwarded-For` not configured, privacy/terms legal text not supplied, legacy `/membership/apply` still stores plain-text Aadhaar (see PHASE_19_MEMBER_REGISTRATION.md section 11).
