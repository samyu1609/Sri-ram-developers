"""Manual OTP delivery test. Run with REAL provider settings in backend/.env, from the repo root:

    python -m backend.scripts.test_otp_delivery sms   +91XXXXXXXXXX
    python -m backend.scripts.test_otp_delivery email you@example.com

It sends one real message containing a throw-away code, then asks you to confirm it arrived.
Only a human answering "y" here records a delivery as proven; paste the printed evidence line into
docs/rework/PHASE_19_OTP_VERIFICATION_REPORT.md. Refuses local_dev (that tests nothing real).
"""
import sys
from datetime import datetime, timezone

from backend.app.core.config import settings
from backend.app.services import otp_providers


def main() -> int:
    if len(sys.argv) != 3 or sys.argv[1] not in ("sms", "email"):
        print(__doc__)
        return 2
    kind, dest = sys.argv[1], sys.argv[2]
    prov = (settings.SMS_PROVIDER if kind == "sms" else settings.EMAIL_VERIFICATION_PROVIDER).lower()
    if prov in ("", "local_dev"):
        print(f"Refusing: provider is '{prov or 'not configured'}'. Configure a REAL provider first.")
        return 1
    code = "482915"
    res = otp_providers.send_sms_otp(dest, code) if kind == "sms" else otp_providers.send_email_otp(dest, "Delivery Test", code)
    print(f"Provider={res.provider} status={res.status} detail={res.detail}")
    if res.status != "SENT":
        return 1
    ok = input("Did the message arrive on the real handset/mailbox with code 482915? [y/N] ").strip().lower() == "y"
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    print(f"EVIDENCE {stamp} channel={kind} provider={res.provider} delivered_confirmed_by_human={ok}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
