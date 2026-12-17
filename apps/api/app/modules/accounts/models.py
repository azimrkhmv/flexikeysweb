"""People and families. A child (A2.1) belongs to a family; the family has one owner and at most one helper."""

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import BigInteger, DateTime, Enum, ForeignKey, Index, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdTimeMixin


class Role(StrEnum):
    parent = "parent"
    therapist = "therapist"
    physio = "physio"
    clinic = "clinic"
    admin = "admin"


class UserStatus(StrEnum):
    active = "active"
    disabled = "disabled"


class Lang(StrEnum):
    """The website's interface languages (apps/web/src/lib/translate.ts UiLang)."""

    uz = "uz"
    ru = "ru"
    en = "en"


class MemberRole(StrEnum):
    owner = "owner"
    helper = "helper"


def enum_column(e: type[StrEnum]) -> Enum:
    # Stored as text with a check, not a PostgreSQL enum type: adding a value later is a one-line change.
    length = max(16, *(len(m.value) for m in e))
    values = [m.value for m in e]
    return Enum(e, native_enum=False, create_constraint=True, length=length, values_callable=lambda _: values)


class User(IdTimeMixin, Base):
    __tablename__ = "users"

    # How the person signs in (B124): their email (lowercase, checked with a code sent there). Accounts made before
    # B124 signed in by phone and have no email.
    email: Mapped[str | None] = mapped_column(String(254), unique=True)
    # A phone checked by SMS (E.164, for example +998901234567): the sign-in of accounts made before B124, and again
    # once a real SMS provider exists. Never a number someone only typed in: invites are matched on it.
    phone: Mapped[str | None] = mapped_column(String(16), unique=True)
    # Log in with Telegram (B168): the Telegram user id (the id token's `id`; the same number as a Mini App's
    # initData.user.id) and the @username, only to show "Linked as @name". A Telegram-only account has no email and
    # no phone.
    telegram_id: Mapped[int | None] = mapped_column(BigInteger, unique=True)
    telegram_username: Mapped[str | None] = mapped_column(String(64))
    role: Mapped[Role] = mapped_column(enum_column(Role))
    status: Mapped[UserStatus] = mapped_column(enum_column(UserStatus), default=UserStatus.active)
    lang: Mapped[Lang] = mapped_column(enum_column(Lang), default=Lang.uz)
    # Ids from apps/web/src/content/districts.ts; empty until the sign-up step (A1.6).
    region: Mapped[str | None] = mapped_column(String(32))
    district: Mapped[str | None] = mapped_column(String(64))
    name: Mapped[str | None] = mapped_column(String(80))
    # The partner centre's link the parent came through (B113, pilot/models.py CenterLink.code). Set at sign-up from
    # the code the device kept; the first code wins and is never overwritten.
    ref_code: Mapped[str | None] = mapped_column(String(32), index=True)
    # Basic consent (A1.6): which text version the person agreed to, and when. Empty = not given yet.
    consent_version: Mapped[str | None] = mapped_column(String(32))
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # "Sign out everywhere": access tokens issued before this moment are refused (app/modules/auth/session.py).
    signed_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Admins' second sign-in step (A13.1): the authenticator secret, encrypted, and the last code's time step (a
    # code works once).
    totp_secret: Mapped[str | None] = mapped_column(Text)
    totp_last_step: Mapped[int | None]

    @property
    def telegram_linked(self) -> bool:
        return self.telegram_id is not None


class Family(IdTimeMixin, Base):
    __tablename__ = "families"


class FamilyMember(IdTimeMixin, Base):
    __tablename__ = "family_members"
    __table_args__ = (
        UniqueConstraint("family_id", "user_id"),
        # One owner per family, and a person owns at most one family. The helper limit is a setting, checked in code.
        Index("uq_family_members_one_owner", "family_id", unique=True, postgresql_where=text("role = 'owner'")),
        Index("uq_family_members_owns_one", "user_id", unique=True, postgresql_where=text("role = 'owner'")),
    )

    family_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[MemberRole] = mapped_column(enum_column(MemberRole))


class HelperInvite(IdTimeMixin, Base):
    """The owner invites one second adult by email (A8.4, B124; by phone before B124). The invite waits for whoever
    signs in with that email."""

    __tablename__ = "helper_invites"

    family_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    email: Mapped[str | None] = mapped_column(String(254), index=True)
    phone: Mapped[str | None] = mapped_column(String(16), index=True)  # invites made before B124
    invited_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
