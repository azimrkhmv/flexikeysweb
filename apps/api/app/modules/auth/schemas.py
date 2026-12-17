"""What the sign-in addresses send."""

import uuid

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
