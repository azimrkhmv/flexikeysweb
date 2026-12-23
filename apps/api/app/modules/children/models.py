import uuid
from datetime import date, datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import Date, DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdTimeMixin
from app.modules.accounts.models import Lang, enum_column


class Sex(StrEnum):
    boy = "boy"
    girl = "girl"


class Child(IdTimeMixin, Base):
    """A child belongs to one family. The basics are intake questions P1-P3 and P8 (apps/web/src/content/intake.ts)."""

    __tablename__ = "children"

    family_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(40))
    birth_date: Mapped[date] = mapped_column(Date)
    sex: Mapped[Sex] = mapped_column(enum_column(Sex))
    color: Mapped[str | None] = mapped_column(String(16))  # P8: sky, leaf, sun, lavender, peach
    lang: Mapped[Lang] = mapped_column(enum_column(Lang), default=Lang.uz)  # the language the child plays in
    # B126: what the website's child settings keep and the server only stores: the avatar, the play screens'
    # language, the access mode and the support settings (apps/web lib/types.ts ChildSupport). Never health data.
    prefs: Mapped[dict[str, Any] | None] = mapped_column(JSONB)


class ConsentKind(StrEnum):
    health = "health"
    movement_videos = "movement_videos"
    therapist_share = "therapist_share"
    voice_recording = "voice_recording"


class ChildConsent(IdTimeMixin, Base):
    """The current state per child and kind. The full history of changes is in the audit log."""

    __tablename__ = "child_consents"
    __table_args__ = (UniqueConstraint("child_id", "kind"),)

    child_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("children.id", ondelete="CASCADE"))
    kind: Mapped[ConsentKind] = mapped_column(enum_column(ConsentKind))
    granted: Mapped[bool]
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    changed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
