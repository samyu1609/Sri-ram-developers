"""Phase 19 - OTP lifecycle: issue, throttle, verify.

Guarantees (each covered by tests in tests/test_phase19_otp.py):
  * OTP is random (``secrets``), numeric, ``OTP_LENGTH`` digits; only an HMAC of it is stored.
  * Expires after ``OTP_EXPIRE_MINUTES``; an expired OTP can never verify.
  * Single use: a verified / superseded / burned challenge can never verify again.
  * Issuing a new OTP supersedes every earlier live one for that registration + channel.
  * Brute force: after ``OTP_MAX_VERIFY_ATTEMPTS`` wrong codes the challenge is burned; the applicant
    must request a new OTP, which is itself limited by cooldown, per-destination and per-IP hourly caps.
  * If no provider is configured, NO challenge is created and the caller gets a 503 - the system never
    pretends an OTP was sent.
"""
import hashlib
import hmac
import secrets
from datetime import timedelta
from typing import Optional

from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.exceptions import AppException
from backend.app.models.member_onboarding import MemberRegistration, OtpChallenge
from backend.app.services import otp_providers
from backend.app.services.auth_service import as_aware, now_utc


def _dest_hash(channel: str, destination: str) -> str:
    return hashlib.sha256(f"{channel}|{destination.lower()}".encode()).hexdigest()


def _code_hash(challenge_id: object, code: str) -> str:
    key = hashlib.sha256(b"otp|" + settings.SECRET_KEY.encode()).digest()
    return hmac.new(key, f"{challenge_id}|{code}".encode(), hashlib.sha256).hexdigest()


def _new_code() -> str:
    return "".join(secrets.choice("0123456789") for _ in range(settings.OTP_LENGTH))


def _enforce_send_limits(db: Session, reg: MemberRegistration, channel: str, destination: str, ip: Optional[str]) -> None:
    now = now_utc()
    dest = _dest_hash(channel, destination)
    last = (db.query(OtpChallenge).filter(OtpChallenge.destination_hash == dest)
            .order_by(OtpChallenge.created_at.desc()).first())
    if last is not None:
        wait = settings.OTP_RESEND_COOLDOWN_SECONDS - (now - as_aware(last.created_at)).total_seconds()
        if wait > 0:
            raise AppException(f"Please wait {int(wait) + 1} seconds before requesting another code.", 429, "OTP_COOLDOWN")
    hour_ago = now - timedelta(hours=1)
    if db.query(OtpChallenge).filter(OtpChallenge.destination_hash == dest,
                                     OtpChallenge.created_at >= hour_ago).count() >= settings.OTP_MAX_SENDS_PER_HOUR:
        raise AppException("Too many codes requested for this contact. Try again later.", 429, "OTP_SEND_LIMIT")
    if ip and db.query(OtpChallenge).filter(OtpChallenge.ip_address == ip,
                                            OtpChallenge.created_at >= hour_ago).count() >= settings.OTP_MAX_SENDS_PER_IP_PER_HOUR:
        raise AppException("Too many codes requested from this network. Try again later.", 429, "OTP_IP_LIMIT")


def issue_otp(db: Session, reg: MemberRegistration, channel: str, *, ip: Optional[str]) -> dict:
    if channel not in ("MOBILE", "EMAIL"):
        raise AppException("Unknown verification channel.", 422, "BAD_CHANNEL")
    if reg.status != "DRAFT":
        raise AppException("This registration can no longer be changed.", 409, "REGISTRATION_LOCKED")
    already = reg.mobile_verified_at if channel == "MOBILE" else reg.email_verified_at
    if already is not None:
        raise AppException("This contact is already verified.", 409, "ALREADY_VERIFIED")
    destination = reg.mobile if channel == "MOBILE" else reg.email

    status = otp_providers.provider_status()["sms" if channel == "MOBILE" else "email"]["mode"]
    if status == "NOT_CONFIGURED":
        raise AppException("Verification is temporarily unavailable. Please contact support.", 503, "OTP_PROVIDER_NOT_CONFIGURED")

    _enforce_send_limits(db, reg, channel, destination, ip)

    now = now_utc()
    db.query(OtpChallenge).filter(OtpChallenge.registration_id == reg.id, OtpChallenge.channel == channel,
                                  OtpChallenge.consumed_at.is_(None)).update({"consumed_at": now}, synchronize_session=False)
    code = _new_code()
    ch = OtpChallenge(registration_id=reg.id, channel=channel, destination_hash=_dest_hash(channel, destination),
                      code_hash="pending", provider="pending", expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
                      ip_address=ip)
    db.add(ch)
    db.flush()                                   # need ch.id for the keyed hash
    ch.code_hash = _code_hash(ch.id, code)
    delivery = (otp_providers.send_sms_otp(destination, code) if channel == "MOBILE"
                else otp_providers.send_email_otp(destination, reg.full_name, code))
    ch.provider, ch.delivery_status = delivery.provider, delivery.status
    del code                                     # never retained, logged or returned
    if delivery.status != "SENT":
        ch.consumed_at = now                     # an undelivered OTP must not be guessable
        db.commit()
        raise AppException("We could not send the code. Please try again shortly.", 502, "OTP_DELIVERY_FAILED")
    db.commit()
    return {"channel": channel, "expires_in_seconds": settings.OTP_EXPIRE_MINUTES * 60,
            "resend_after_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS, "mode": status}


def verify_otp(db: Session, reg: MemberRegistration, channel: str, code: str) -> None:
    if reg.status != "DRAFT":
        raise AppException("This registration can no longer be changed.", 409, "REGISTRATION_LOCKED")
    ch = (db.query(OtpChallenge).filter(OtpChallenge.registration_id == reg.id, OtpChallenge.channel == channel,
                                        OtpChallenge.consumed_at.is_(None))
          .order_by(OtpChallenge.created_at.desc()).with_for_update().first())
    generic = AppException("The code is incorrect or has expired. Request a new code.", 400, "OTP_INVALID")
    if ch is None:
        raise generic
    now = now_utc()
    if as_aware(ch.expires_at) <= now:
        ch.consumed_at = now
        db.commit()
        raise generic
    code = (code or "").strip()
    if ch.attempts >= settings.OTP_MAX_VERIFY_ATTEMPTS:
        ch.consumed_at = now
        db.commit()
        raise AppException("Too many incorrect attempts. Request a new code.", 429, "OTP_ATTEMPTS_EXCEEDED")
    if not (code.isdigit() and len(code) == settings.OTP_LENGTH and hmac.compare_digest(ch.code_hash, _code_hash(ch.id, code))):
        ch.attempts += 1
        if ch.attempts >= settings.OTP_MAX_VERIFY_ATTEMPTS:
            ch.consumed_at = now                 # burn it: brute force gets 5 guesses per issued code, ever
        db.commit()
        raise generic
    ch.verified, ch.consumed_at = True, now
    if channel == "MOBILE":
        reg.mobile_verified_at = now
    else:
        reg.email_verified_at = now
    db.commit()
