"""What the sign-in addresses take and return."""

import uuid

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.accounts.models import Lang, Role, UserStatus


class UserOut(ApiModel):
    id: uuid.UUID
    email: str | None
    phone: str | None
    role: Role
    status: UserStatus
    lang: Lang
    region: str | None
    district: str | None
    telegram_linked: bool = False  # B168: "Log in with Telegram" works for this account
    telegram_username: str | None = None  # only to show "Linked as @name"


# ---------------------------------------------------------------- codes and sessions


class PhoneStart(ApiModel):
    phone: str


class PhoneStarted(ApiModel):
    phone: str
    resend_after_ms: int
    demo_code: str | None = None  # only while SMS is simulated


class EmailStart(ApiModel):
    email: str = Field(max_length=320)
    lang: Lang = Lang.uz  # the language of the email


class EmailStarted(ApiModel):
    email: str
    resend_after_ms: int
    demo_code: str | None = None  # only while email is simulated


class PhoneVerify(ApiModel):
    phone: str
    code: str
    lang: Lang = Lang.uz  # the language the person signs up in
    invite_code: str | None = None  # a therapist opening a share link (A8.1)


class EmailVerify(ApiModel):
    email: str = Field(max_length=320)
    code: str
    lang: Lang = Lang.uz  # the language the person signs up in
    invite_code: str | None = None  # a therapist opening a share link (A8.1)


class SignedIn(ApiModel):
    user: UserOut
    is_new: bool
    # Only for the app. The website gets cookies instead (app/modules/auth/session.py).
    access_token: str | None = None
    refresh_token: str | None = None


class Tokens(ApiModel):
    access_token: str | None = None
    refresh_token: str | None = None


class RefreshBody(ApiModel):
    refresh_token: str | None = None  # the app sends it here; the website's is in a cookie


class SecondStep(ApiModel):
    code: str = Field(pattern=r"^\d{6}$")


# ---------------------------------------------------------------- Log in with Telegram (B168)


class AuthMethods(ApiModel):
    email: bool = True
    telegram: bool
    google: bool


class TelegramFinish(ApiModel):
    ticket: str = Field(max_length=64)
    lang: Lang = Lang.uz
    invite_code: str | None = Field(default=None, max_length=64)
    create: bool = False  # "I'm new to FlexiKeys"


class TelegramChoice(ApiModel):
    needs_choice: bool = True
    name: str  # Telegram's name, to greet the person while they choose


# ---------------------------------------------------------------- Continue with Google (B231)


class GoogleFinish(ApiModel):
    ticket: str = Field(max_length=64)
    lang: Lang = Lang.uz  # the language the person signs up in
