from decimal import Decimal
from typing import List, Union
from pydantic import AnyHttpUrl, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Sri Ram City Home Developers"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # PostgreSQL Database
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = ""
    POSTGRES_DB: str = "sriramcity_db"
    DATABASE_URL: str = ""

    # Security
    SECRET_KEY: str = "sriramcity-enterprise-secure-jwt-key-32bytes-min-2026-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30  # short-lived; renewed through /auth/refresh
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    LOGIN_MAX_FAILED_ATTEMPTS: int = 5       # per identifier within the window
    LOGIN_MAX_FAILED_PER_IP: int = 30        # per client IP within the window
    LOGIN_LOCKOUT_WINDOW_MINUTES: int = 15
    # Refresh-token cookie (browser transport). The token never reaches JavaScript.
    REFRESH_COOKIE_NAME: str = "sr_refresh"
    REFRESH_COOKIE_PATH: str = "/api/v1/auth"
    REFRESH_COOKIE_SECURE: bool = False      # set True in production (HTTPS)
    REFRESH_COOKIE_SAMESITE: str = "strict"
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    PASSWORD_RESET_MAX_REQUESTS: int = 5     # per identifier within the window
    FRONTEND_BASE_URL: str = "http://localhost:5173"
    # Optional SMTP delivery for password-reset mail. When SMTP_HOST is empty nothing is sent.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_USE_TLS: bool = True

    # Phase 18 - Leader management
    LEADER_ID_TIMEZONE: str = "Asia/Kolkata"       # business calendar used for the YYYYMM in generated IDs
    LEADER_ACTIVATION_EXPIRE_HOURS: int = 24       # lifetime of a single-use activation link
    LEADER_RESEND_COOLDOWN_SECONDS: int = 60       # minimum gap between two activation e-mails
    LEADER_RESEND_MAX_PER_DAY: int = 5
    LEADER_EXPORT_MAX_ROWS: int = 10000
    # First-login steps for a Leader: confirm personal details, verify mobile (SMS code) AND e-mail (code).
    # Production default ON; older test suites switch them OFF in their fixture.
    LEADER_ACTIVATION_REQUIRE_EMAIL_CODE: bool = True
    LEADER_ACTIVATION_REQUIRE_DETAILS_CONFIRM: bool = True
    # Synthetic demo Leaders: refused unless explicitly enabled AND ENVIRONMENT is development/test.
    LEADER_DEMO_SEED_ENABLED: bool = False
    # Development/test only: write activation e-mails to this folder instead of SMTP.
    LEADER_QA_OUTBOX_DIR: str = ""

    # Phase 19 - Member onboarding, OTP and sensitive-data protection
    LEADER_MAX_COUNT: int = 32                    # hard limit on Leader accounts (excluding REJECTED)
    MEMBER_MAX_PER_LEADER: int = 128               # directly assigned customer/member records per Leader
    # Phase 25 part 3: a Leader may see payment amounts / receipt numbers of OWN members in the team drill-down.
    # Set to false to hide every money figure from the Leader team views (the office can still see them).
    LEADER_CAN_SEE_MEMBER_PAYMENTS: bool = True
    # Phase 25 part 4: every Leader has 2 direct (first-level) slots; Admin may unlock extra ones, never beyond this total.
    LEADER_BASE_DIRECT_SLOTS: int = 2
    LEADER_MAX_EXTRA_DIRECT_SLOTS: int = 6
    # Phase 25 part 4B - one-time Leader joining fee, recorded by the office (no online gateway).
    LEADER_FEE_REQUIRED: bool = True               # activation link is blocked until the fee is VERIFIED
    LEADER_JOINING_FEE: int = 50000                # INR, exact amount only (no part payments)
    LEADER_FEE_MAKER_CHECKER: bool = True          # the Admin who verifies must differ from the one who recorded
    # Phase 25 part 4C - meeting reminders and Leader stage progression.
    MEETING_REMINDER_HOURS: str = "24,1"           # reminders go out this many hours before a session starts
    LEADER_MAX_STAGE: int = 7                      # stage 1..7; stage n+1 needs tree level n filled
    LEADER_STAGE_ATTENDANCE_WINDOW: int = 8          # attendance report window only; never gates stage or money
    # Phase 25 part 5 - sales commission on real plot sales (single level, never on joining fees or recruiting).
    # Switch is ON (business confirmed legal is handled). Nothing is calculated until a SUPER_ADMIN records the
    # written legal sign-off reference in Admin > Commission; revoking it stops the engine again.
    COMMISSION_ENGINE_ENABLED: bool = False   # recruitment-linked payouts stay off unless the business and counsel approve
    LEADER_COMMISSION_RATE_PERCENT: Decimal = Decimal("2")   # of the agreed plot price, 0 < rate <= 5
    LEADER_COMMISSION_TDS_PERCENT: Decimal = Decimal("5")    # Section 194H, tracked per record
    PORTFOLIO_EXPORT_MAX_ROWS: int = 10000         # hard cap per CSV/Excel export (PDF is capped at 2000)
    REPORT_EXPORT_MAX_ROWS: int = 10000            # Phase 22 part 2: hard cap per report export (PDF / print view: 2000)
    REPORT_EXPORT_PER_HOUR: int = 30               # exports per user per rolling hour (429 above this)
    INVITATION_TOKEN_EXPIRE_DAYS: int = 30
    OTP_LENGTH: int = 6
    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_VERIFY_ATTEMPTS: int = 5               # wrong codes before the OTP is burned
    OTP_MAX_SENDS_PER_HOUR: int = 5                # per destination
    OTP_MAX_SENDS_PER_IP_PER_HOUR: int = 20
    OTP_RESEND_COOLDOWN_SECONDS: int = 45
    # SMS provider: "" (not configured) | "msg91" | "local_dev"   (local_dev is refused in production)
    SMS_PROVIDER: str = ""
    MSG91_AUTH_KEY: str = ""
    MSG91_TEMPLATE_ID: str = ""                    # DLT-approved template is mandatory for Indian SMS
    # E-mail verification uses SMTP (SMTP_HOST etc. above) or "local_dev".
    EMAIL_VERIFICATION_PROVIDER: str = ""          # "" | "smtp" | "local_dev"
    # Development ONLY: OTPs are written to this folder instead of being sent. Refused in production.
    OTP_LOCAL_DEV_OUTBOX_DIR: str = ""
    # Base64 url-safe 32-byte Fernet key(s), comma separated, newest first (rotation). Required in production.
    FIELD_ENCRYPTION_KEYS: str = ""
    # Aadhaar / bank data are collected ONLY if legal counsel confirms a legal requirement.
    COLLECT_AADHAAR: bool = False
    COLLECT_BANK_DETAILS: bool = False

    # ---- Phase 21 part 3: payment evidence, gateway callbacks, brokerage rules --------------------------------
    # Gateway callbacks are accepted ONLY from a provider that has a secret configured here. The callback is
    # EVIDENCE for Accounts; it never verifies a payment, issues a receipt or moves money by itself.
    # Format: JSON object {"<provider>": "<webhook secret>"} e.g. {"razorpay": "whsec_..."}. Empty = callbacks disabled.
    GATEWAY_WEBHOOK_SECRETS: str = ""
    GATEWAY_WEBHOOK_TOLERANCE_SECONDS: int = 600   # reject callbacks whose timestamp is older/newer than this
    # When True, Accounts can VERIFY a payment only if the bank statement or a signed gateway callback matches it
    # (same UTR and exact amount), or the caller supplies an override reason (>= 10 chars) that is audited.
    REQUIRE_PAYMENT_EVIDENCE: bool = False
    # Brokerage is calculated only once the buyer has paid at least this percent of the agreed price (verified).
    BROKERAGE_MIN_PAID_PERCENT: Decimal = Decimal("10")
    BANK_STATEMENT_MAX_BYTES: int = 2_000_000

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:3000",
        "http://localhost:8000",
    ]

    model_config = SettingsConfigDict(
        env_file=("backend/.env", ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def assemble_db_connection(cls, v: Union[str, None], info) -> str:
        if isinstance(v, str) and v.strip():
            return v.strip()
        data = info.data
        user = data.get("POSTGRES_USER", "postgres")
        pwd = data.get("POSTGRES_PASSWORD", "")
        server = data.get("POSTGRES_SERVER", "localhost")
        port = data.get("POSTGRES_PORT", 5432)
        db = data.get("POSTGRES_DB", "sriramcity_db")
        auth = f"{user}:{pwd}" if pwd else user
        return f"postgresql+psycopg://{auth}@{server}:{port}/{db}"

    @model_validator(mode="after")
    def validate_gateway_settings(self):
        raw = (self.GATEWAY_WEBHOOK_SECRETS or "").strip()
        if raw:
            import json
            try:
                data = json.loads(raw)
            except ValueError as exc:
                raise ValueError('GATEWAY_WEBHOOK_SECRETS must be JSON like {"razorpay": "<secret>"}') from exc
            if not isinstance(data, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in data.items()):
                raise ValueError('GATEWAY_WEBHOOK_SECRETS must be a JSON object of provider -> secret strings')
            if self.ENVIRONMENT.lower() not in ("development", "dev", "local", "test") and any(len(v) < 16 for v in data.values()):
                raise ValueError("Each gateway webhook secret must be at least 16 characters outside development")
        if not (Decimal("0") <= self.BROKERAGE_MIN_PAID_PERCENT <= Decimal("100")):
            raise ValueError("BROKERAGE_MIN_PAID_PERCENT must be between 0 and 100")
        if not (Decimal("0") < self.LEADER_COMMISSION_RATE_PERCENT <= Decimal("5")):
            raise ValueError("LEADER_COMMISSION_RATE_PERCENT must be above 0 and at most 5")
        if not (1 <= self.LEADER_MAX_STAGE <= 7):
            raise ValueError("LEADER_MAX_STAGE must be between 1 and 7")
        try:
            hours = [int(h) for h in self.MEETING_REMINDER_HOURS.split(",") if h.strip()]
        except ValueError as exc:
            raise ValueError("MEETING_REMINDER_HOURS must be comma separated whole hours, e.g. 24,1") from exc
        if not hours or any(h < 1 or h > 168 for h in hours):
            raise ValueError("MEETING_REMINDER_HOURS values must be between 1 and 168")
        return self

    @model_validator(mode="after")
    def enforce_production_secrets(self):
        if self.ENVIRONMENT.lower() not in ("development", "dev", "local", "test"):
            weak = (
                self.SECRET_KEY.startswith("CHANGE_ME")
                or "development-key" in self.SECRET_KEY
                or "sriramcity-enterprise-secure-jwt-key" in self.SECRET_KEY
                or len(self.SECRET_KEY) < 32
            )
            if weak:
                raise ValueError("SECRET_KEY must be a strong unique value (>=32 chars) outside development")
            if self.DEBUG:
                raise ValueError("DEBUG must be False outside development")
            if not self.REFRESH_COOKIE_SECURE:
                raise ValueError("REFRESH_COOKIE_SECURE must be True outside development")
            if self.LEADER_DEMO_SEED_ENABLED:
                raise ValueError("LEADER_DEMO_SEED_ENABLED must be False outside development/test")
            if self.LEADER_QA_OUTBOX_DIR:
                raise ValueError("LEADER_QA_OUTBOX_DIR must be empty outside development/test")
            if self.SMS_PROVIDER.lower() == "local_dev" or self.EMAIL_VERIFICATION_PROVIDER.lower() == "local_dev":
                raise ValueError("local_dev OTP provider must not be enabled outside development/test")
            if self.OTP_LOCAL_DEV_OUTBOX_DIR:
                raise ValueError("OTP_LOCAL_DEV_OUTBOX_DIR must be empty outside development/test")
            if not self.FIELD_ENCRYPTION_KEYS.strip():
                raise ValueError("FIELD_ENCRYPTION_KEYS is required outside development/test")
        return self


settings = Settings()

