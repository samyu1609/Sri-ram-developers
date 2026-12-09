"""Outbound delivery of password-reset links.

If SMTP_HOST is not configured nothing is sent (and the link is NOT logged). That is a
deliberate fail-safe: the reset token must never reach a log file.
"""
import smtplib
from email.message import EmailMessage
from backend.app.core.config import settings
from backend.app.core.logging import logger


def send_password_reset(*, to_email: str, full_name: str, token: str) -> bool:
    """Return True if a message was handed to the SMTP server."""
    if not settings.SMTP_HOST or not settings.SMTP_FROM:
        logger.warning("Password reset requested but SMTP is not configured; no message sent.")
        return False
    link = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/auth/reset-password?token={token}"
    msg = EmailMessage()
    msg["Subject"] = "Reset your Sri Ram City password"
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(
        f"Hello {full_name},\n\nUse the link below to set a new password. It expires in "
        f"{settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes and works once.\n\n{link}\n\n"
        "If you did not ask for this, ignore this message; your password is unchanged.\n"
    )
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
            if settings.SMTP_USE_TLS:
                smtp.starttls()
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return True
    except Exception as exc:  # delivery failure must not reveal whether the account exists
        logger.error(f"Password reset mail delivery failed: {type(exc).__name__}")
        return False


def send_leader_activation(*, to_email: str, full_name: str, login_id: str, token: str, expires_hours: int) -> str:
    """Send the one-time Leader activation link. Returns SENT, NOT_CONFIGURED or FAILED.

    The link is NEVER logged and never returned to the Admin. In development/test only,
    LEADER_QA_OUTBOX_DIR writes the message to a local folder so QA can open the link.
    """
    link = f"{settings.FRONTEND_BASE_URL.rstrip('/')}/auth/leader-activate?token={token}"
    body = (
        f"Hello {full_name},\n\nAn Administrator created a Sri Ram City Leader account for you.\n\n"
        f"Your Login ID: {login_id}\n\n"
        f"Open the link below to confirm your e-mail address and choose your own password. "
        f"The link works once and expires in {expires_hours} hours.\n\n{link}\n\n"
        "Nobody at Sri Ram City will ever ask you for your password. "
        "If you were not expecting this message, ignore it; no account can be used until you set a password.\n"
    )
    if settings.LEADER_QA_OUTBOX_DIR:
        import os
        import re
        os.makedirs(settings.LEADER_QA_OUTBOX_DIR, exist_ok=True)
        safe = re.sub(r"[^A-Za-z0-9_.-]", "_", login_id)
        with open(os.path.join(settings.LEADER_QA_OUTBOX_DIR, f"{safe}.txt"), "w", encoding="utf-8") as fh:
            fh.write(f"To: {to_email}\nSubject: Activate your Sri Ram City Leader account\n\n{body}")
        return "SENT"
    if not settings.SMTP_HOST or not settings.SMTP_FROM:
        logger.warning("Leader activation requested but SMTP is not configured; no message sent.")
        return "NOT_CONFIGURED"
    msg = EmailMessage()
    msg["Subject"] = "Activate your Sri Ram City Leader account"
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
            if settings.SMTP_USE_TLS:
                smtp.starttls()
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return "SENT"
    except Exception as exc:
        logger.error(f"Leader activation mail delivery failed: {type(exc).__name__}")
        return "FAILED"


def send_member_welcome(*, to_email: str, full_name: str, login_id: str) -> str:
    """Phase 27 part 3: tell a newly APPROVED Member their Member ID by e-mail. Returns SENT, NOT_CONFIGURED or FAILED.

    Why: the Member ID is created only when the Admin approves, and the in-app notification can be read only after
    logging in - which needs the Member ID. Without this mail a member who closed the registration page would not
    know their login. The mail carries the Member ID only: never a password, token or link with a secret.
    """
    body = (
        f"Hello {full_name},\n\nYour Sri Ram City Member account has been approved.\n\n"
        f"Your Member ID: {login_id}\n\n"
        "Sign in at the Member portal with this Member ID and the password you chose during registration.\n\n"
        "Nobody at Sri Ram City will ever ask you for your password or a verification code.\n"
    )
    subject = "Your Sri Ram City Member ID"
    if settings.LEADER_QA_OUTBOX_DIR:
        import os
        import re
        os.makedirs(settings.LEADER_QA_OUTBOX_DIR, exist_ok=True)
        safe = re.sub(r"[^A-Za-z0-9_.-]", "_", login_id)
        with open(os.path.join(settings.LEADER_QA_OUTBOX_DIR, f"member-{safe}.txt"), "w", encoding="utf-8") as fh:
            fh.write(f"To: {to_email}\nSubject: {subject}\n\n{body}")
        return "SENT"
    if not settings.SMTP_HOST or not settings.SMTP_FROM:
        logger.warning("Member approved but SMTP is not configured; the Member ID e-mail was not sent.")
        return "NOT_CONFIGURED"
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
            if settings.SMTP_USE_TLS:
                smtp.starttls()
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return "SENT"
    except Exception as exc:
        logger.error(f"Member welcome mail delivery failed: {type(exc).__name__}")
        return "FAILED"
