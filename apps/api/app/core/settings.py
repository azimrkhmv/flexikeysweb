"""Server settings, read from environment variables or `apps/api/.env` (see `.env.example`)."""

from typing import Literal, Self

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_HEALTH_KEY = "rns5GjXuzrOlYZEsm_Rpxq6AYW-NsEDRLg9XzFxbZSQ="  # the key in .env.example: public, dev only


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: Literal["dev", "test", "prod"] = "dev"
    database_url: str
    redis_url: str
    s3_endpoint: str
    s3_public_endpoint: str | None = None  # what browsers use; app/core/storage.py. Empty = same as s3_endpoint
    s3_access_key: str
    s3_secret_key: str
    s3_bucket: str = "flexikeys"
    jwt_secret: str  # signs access tokens; long and random outside dev
    sms_provider: Literal["fake", "eskiz"] = "fake"  # fake: the code on screen (dev, tests); eskiz: real SMS (B121)
    # Eskiz.uz (app/modules/auth/sms.py): the account's email and password, and the sender name ("4546" = Eskiz's own
    # until a FlexiKeys name is approved). Never in git.
    eskiz_email: str = ""
    eskiz_password: str = ""
    eskiz_from: str = "4546"
    # Email (B124, app/modules/auth/mail.py): how sign-in codes and invites are sent. fake: the code on screen (dev,
    # tests); zeptomail: Zoho CPaaS (ex-ZeptoMail) HTTP API, production (B158); smtp: a Zoho Mail mailbox, the
    # fallback (smtppro.zoho.eu, port 465, the mailbox and an app password).
    mail_provider: Literal["fake", "smtp", "zeptomail"] = "fake"
    smtp_host: str = "smtppro.zoho.eu"
    smtp_port: int = 465
    smtp_user: str = ""
    smtp_password: str = ""
    # Zoho CPaaS > Mail Agents > flexikeys > SMTP/API > Send Mail token. Never in git. Pasted with or without the
    # "Zoho-enczapikey " prefix.
    zeptomail_token: str = ""
    zeptomail_url: str = "https://cpaas.zoho.eu/v1.1/email"
    mail_from: str = "FlexiKeys <info@flexikeys.org>"
    mail_reply_to: str = ""  # optional, e.g. info@flexikeys.org, so a parent's reply reaches the team
    # Log in with Telegram (B168, app/modules/auth/telegram.py): off (no button), fake (tests and a computer without
    # a bot: the "code" is the identity as JSON), oidc (production: Telegram's OpenID Connect). @BotFather > the bot >
    # Login Widget shows the client id and secret; never in git. The bot token is for the Mini App later (unused yet).
    telegram_provider: Literal["off", "fake", "oidc"] = "off"
    telegram_client_id: str = ""
    telegram_client_secret: str = ""
    telegram_redirect_uri: str = ""  # prod: https://flexikeys.org/api/v1/auth/telegram/callback
    telegram_bot_token: str = ""
    # Continue with Google (B231, app/modules/auth/google.py): off (no button), fake (tests and a computer without a
    # Google client), oidc (production). Google Cloud console > Google Auth Platform > Clients shows the id and secret;
    # never in git.
    google_provider: Literal["off", "fake", "oidc"] = "off"
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = ""  # prod: https://flexikeys.org/api/v1/auth/google/callback
    # The phone app (B180, app/modules/app_config): three numbers with dots. An app older than app_min_version asks for
    # an update and does not go on, so raise it only when old versions really cannot work.
    app_min_version: str = Field(default="1.0.0", pattern=r"^\d+\.\d+\.\d+$")
    app_latest_version: str = Field(default="1.0.0", pattern=r"^\d+\.\d+\.\d+$")
    site_url: str = "http://localhost:3000"  # the website, for links in SMS (deploy: https://<domain>)
    # Websites allowed to call the server from the browser at its own address (api.<domain>), comma-separated.
    # Empty = none. The website itself calls /api/v1 on its own domain, so it needs no CORS there.
    cors_origins: str = ""
    # Encrypts health answers (app/core/crypto.py). Comma-separated; the first one encrypts. Never in git outside dev.
    health_keys: str
    max_children_per_family: int = 3
    max_helpers_per_family: int = 1
    # What Free includes (A7.2, spec §14; the founders' PROPOSAL, placeholders until G3). Pro has no limits.
    free_plan_days: int = 7  # the first week of the plan
    free_offline_videos: bool = False
    free_therapist_sharing: bool = False  # sharing with a therapist and feedback clips
    # Sign-in codes per IP address per hour (app/modules/auth/otp.py). The live browser tests sign in many times
    # from one address, so their test server raises it (.github/workflows/e2e-live.yml).
    otp_per_ip_per_hour: int = 20
    # The load test (deploy/loadtest.mjs, B120). Empty = off, the default. While set, a sign-in for a reserved test
    # number (+998 00 ...; "00" is no Uzbek operator, so never a real person) that sends this value in X-FK-Loadtest
    # skips the code limits and gets its code in the answer, with no SMS. Unset it right after the test
    # (deploy/README.md).
    fk_loadtest_secret: str = ""
    # The assistant (A9.2): OpenRouter when its key is set (never in tests), else a pretend AI with fixed answers.
    openrouter_api_key: str = ""
    ai_model: str = "google/gemini-2.5-flash"  # placeholder until the blind test (E2) picks the model
    free_ai_messages_per_day: int = 20  # per family on Free (spec §12: "about 20"); Pro has no limit
    ai_monthly_limit_usd: float = 50.0  # A9.6: past this the assistant gives fixed answers until next month
    # A9.8: the knowledge base the assistant answers from (a Markdown file or a folder of them), kept outside the
    # repository. Empty: no library (tests, computers without the file); production refuses a real AI without it.
    research_path: str = ""
    # A4.6: the AI chooses the plan inside the rules. Off until the lawyer's answer (G7) and the model choice (E2).
    ai_plan: bool = False
    intake_repeat_days: int = (
        90  # the questions come back every 3 months (spec)  # TASKS.md section 3: "Both numbers are settings"
    )
    # The question set new rounds use: the CEO's questionnaire since IQ8 (founders, 2026-10-22); "p41" is the spec's
    # P1-P41, kept for rounds started on it (and for the older tests).
    intake_questionnaire: Literal["p41", "2026-10-16"] = "2026-10-16"

    @property
    def ai_provider(self) -> Literal["fake", "openrouter"]:
        return "openrouter" if self.openrouter_api_key and self.env != "test" else "fake"

    @model_validator(mode="after")
    def safe_in_production(self) -> Self:
        """The server refuses to start in production with settings that are only safe on a developer's computer."""
        oldest, newest = (tuple(int(n) for n in v.split(".")) for v in (self.app_min_version, self.app_latest_version))
        if oldest > newest:
            raise ValueError("APP_MIN_VERSION is newer than APP_LATEST_VERSION: no phone could open the app.")
        if self.sms_provider == "eskiz" and not (self.eskiz_email and self.eskiz_password):
            raise ValueError("SMS_PROVIDER=eskiz needs ESKIZ_EMAIL and ESKIZ_PASSWORD (the Eskiz.uz account).")
        if self.mail_provider == "smtp" and not (self.smtp_user and self.smtp_password):
            raise ValueError("MAIL_PROVIDER=smtp needs SMTP_USER and SMTP_PASSWORD (the mailbox and its app password).")
        if self.mail_provider == "zeptomail" and not self.zeptomail_token.strip():
            raise ValueError(
                "MAIL_PROVIDER=zeptomail needs ZEPTOMAIL_TOKEN (Zoho CPaaS > Mail Agents > flexikeys > SMTP/API > "
                "Send Mail token)."
            )
        if self.telegram_provider == "oidc" and not (
            self.telegram_client_id.strip() and self.telegram_client_secret.strip() and self.telegram_redirect_uri
        ):
            raise ValueError(
                "TELEGRAM_PROVIDER=oidc needs TELEGRAM_CLIENT_ID, TELEGRAM_CLIENT_SECRET and TELEGRAM_REDIRECT_URI "
                "(@BotFather > the bot > Login Widget)."
            )
        if self.google_provider == "oidc" and not (
            self.google_client_id.strip() and self.google_client_secret.strip() and self.google_redirect_uri
        ):
            raise ValueError(
                "GOOGLE_PROVIDER=oidc needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI "
                "(Google Cloud console > Google Auth Platform > Clients)."
            )
        if self.env != "prod":
            return self
        if self.telegram_provider == "fake":
            raise ValueError("TELEGRAM_PROVIDER=fake would let anyone sign in as anyone. Use oidc or off.")
        if self.google_provider == "fake":
            raise ValueError("GOOGLE_PROVIDER=fake would let anyone sign in as anyone. Use oidc or off.")
        if self.fk_loadtest_secret and len(self.fk_loadtest_secret) < 32:
            raise ValueError(
                "FK_LOADTEST_SECRET is too short to keep the load-test sign-in safe; use 32+ random characters."
            )
        # B124: people sign in by email. Simulated SMS is fine in production because the phone sign-in is then off
        # (auth/router.py phone_start); simulated email is not.
        if self.mail_provider == "fake":
            raise ValueError("Email is simulated: sign-in codes would be shown to anyone. Set MAIL_PROVIDER=zeptomail.")
        if self.openrouter_api_key and not self.research_path:
            raise ValueError("The assistant would answer from the AI's own knowledge. Set RESEARCH_PATH (A9.8).")
        if DEV_HEALTH_KEY in self.health_keys:
            raise ValueError("HEALTH_KEYS holds the public dev key from .env.example; see docs/health-key.md")
        return self


settings = Settings()
