"""Phase 19 - OTP delivery providers.

REAL providers
  * MSG91 (SMS, India / DLT)  - ``SMS_PROVIDER=msg91`` + ``MSG91_AUTH_KEY`` + ``MSG91_TEMPLATE_ID``
  * SMTP  (e-mail)            - ``EMAIL_VERIFICATION_PROVIDER=smtp`` + SMTP_* settings

DEVELOPMENT-ONLY provider
  * ``local_dev`` writes the OTP to ``OTP_LOCAL_DEV_OUTBOX_DIR`` instead of sending anything.
    It is refused at settings-validation time and again here whenever ENVIRONMENT is not development/test.

Nothing in this module may be described as "working" until ``backend/scripts/test_otp_delivery.py`` has
been run against the real provider with a real handset / mailbox. Code existing is not delivery proof.
The OTP value is NEVER logged.
"""
import os
import re
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage
from typing import Optional

from backend.app.core.config import settings
from backend.app.core.logging import logger

DEV_ENVS = ("development", "dev", "local", "test")


@dataclass(frozen=True)
class Delivery:
    status: str                 # SENT | FAILED | NOT_CONFIGURED
    provider: str               # msg91 | smtp | local_dev | none
    detail: Optional[str] = None


def _is_dev_env() -> bool:
    return settings.ENVIRONMENT.lower() in DEV_ENVS


def _local_dev_allowed() -> bool:
    return _is_dev_env() and bool(settings.OTP_LOCAL_DEV_OUTBOX_DIR)


def _write_dev_outbox(channel: str, destination: str, code: str) -> Delivery:
    if not _local_dev_allowed():               # defence in depth: config validation already blocks this
        return Delivery("NOT_CONFIGURED", "local_dev", "local_dev is only available in development/test")
    os.makedirs(settings.OTP_LOCAL_DEV_OUTBOX_DIR, exist_ok=True)
    safe = re.sub(r"[^A-Za-z0-9_.-]", "_", destination)
    path = os.path.join(settings.OTP_LOCAL_DEV_OUTBOX_DIR, f"{channel}_{safe}.txt")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("*** LOCAL DEVELOPMENT OTP - NOT SENT TO ANY REAL PHONE OR MAILBOX ***\n"
                 f"channel={channel}\nto={destination}\notp={code}\n")
    return Delivery("SENT", "local_dev", "written to local dev outbox")


# ------------------------------------------------------------------ status (what the UI/admin may truthfully show)
def provider_status() -> dict:
    sms = settings.SMS_PROVIDER.strip().lower()
    mail = settings.EMAIL_VERIFICATION_PROVIDER.strip().lower()

    def _mode(name: str, configured_real: bool) -> str:
        if name == "local_dev":
            return "LOCAL_DEV" if _local_dev_allowed() else "NOT_CONFIGURED"
        return "REAL_CONFIGURED_UNTESTED" if configured_real else "NOT_CONFIGURED"

    sms_real = sms == "msg91" and bool(settings.MSG91_AUTH_KEY and settings.MSG91_TEMPLATE_ID)
    mail_real = mail == "smtp" and bool(settings.SMTP_HOST and settings.SMTP_FROM)
    return {
        "sms": {"provider": sms or None, "mode": _mode(sms, sms_real)},
        "email": {"provider": mail or None, "mode": _mode(mail, mail_real)},
        # Deliberately constant: delivery can only be proven by a human running the delivery test script.
        "delivery_verified": False,
        "note": "REAL_CONFIGURED_UNTESTED means credentials are present, not that a message was ever delivered.",
    }


# ------------------------------------------------------------------ SMS
def send_sms_otp(mobile_e164: str, code: str) -> Delivery:
    provider = settings.SMS_PROVIDER.strip().lower()
    if provider == "local_dev":
        return _write_dev_outbox("MOBILE", mobile_e164, code)
    if provider == "msg91":
        if not (settings.MSG91_AUTH_KEY and settings.MSG91_TEMPLATE_ID):
            return Delivery("NOT_CONFIGURED", "msg91", "MSG91 credentials missing")
        try:
            import httpx
            resp = httpx.post(
                "https://control.msg91.com/api/v5/otp",
                params={"template_id": settings.MSG91_TEMPLATE_ID,
                        "mobile": mobile_e164.lstrip("+"),
                        "otp": code,
                        "otp_expiry": settings.OTP_EXPIRE_MINUTES},
                headers={"authkey": settings.MSG91_AUTH_KEY, "accept": "application/json"},
                timeout=10,
            )
            body = {}
            try:
                body = resp.json()
            except Exception:
                pass
            if resp.status_code == 200 and str(body.get("type", "")).lower() == "success":
                return Delivery("SENT", "msg91", "accepted by provider")   # accepted != delivered to handset
            logger.error(f"MSG91 rejected OTP request: http={resp.status_code}")
            return Delivery("FAILED", "msg91", f"provider http {resp.status_code}")
        except Exception as exc:
            logger.error(f"MSG91 OTP request failed: {type(exc).__name__}")
            return Delivery("FAILED", "msg91", type(exc).__name__)
    return Delivery("NOT_CONFIGURED", "none", "SMS provider not configured")


# ------------------------------------------------------------------ e-mail
def send_email_otp(to_email: str, full_name: str, code: str) -> Delivery:
    provider = settings.EMAIL_VERIFICATION_PROVIDER.strip().lower()
    if provider == "local_dev":
        return _write_dev_outbox("EMAIL", to_email, code)
    if provider == "smtp":
        if not (settings.SMTP_HOST and settings.SMTP_FROM):
            return Delivery("NOT_CONFIGURED", "smtp", "SMTP_HOST / SMTP_FROM missing")
        msg = EmailMessage()
        msg["Subject"] = "Your Sri Ram City verification code"
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to_email
        msg.set_content(
            f"Hello {full_name},\n\nYour e-mail verification code is {code}. It expires in "
            f"{settings.OTP_EXPIRE_MINUTES} minutes and can be used once.\n\n"
            "Nobody at Sri Ram City will ever ask you for this code. If you did not request it, ignore this message.\n")
        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
                if settings.SMTP_USE_TLS:
                    smtp.starttls()
                if settings.SMTP_USERNAME:
                    smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                smtp.send_message(msg)
            return Delivery("SENT", "smtp", "handed to SMTP server")
        except Exception as exc:
            logger.error(f"E-mail OTP delivery failed: {type(exc).__name__}")
            return Delivery("FAILED", "smtp", type(exc).__name__)
    return Delivery("NOT_CONFIGURED", "none", "E-mail verification provider not configured")
