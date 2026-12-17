"""What the addresses of the children and their consents take and return."""

import json
import uuid
from datetime import date
from typing import Any, Literal

from pydantic import Field, field_validator

from app.core.schemas import ApiModel
from app.modules.accounts.models import Lang
from app.modules.children.models import Sex

Color = Literal["sky", "leaf", "sun", "lavender", "peach"]


class ChildPrefs(ApiModel):
    """B126: the website's child settings (Settings tab, support card). Display and play settings only."""

    avatar: str | None = Field(default=None, max_length=16)
    ui_lang: Lang | None = None  # the language of the play screens
    access: Literal["touch", "dwell", "scan"] | None = None
    support: dict[str, Any] | None = None  # apps/web ChildSupport, stored as given

    @field_validator("support")
    @classmethod
    def _small(cls, v: dict[str, Any] | None) -> dict[str, Any] | None:
        if v is not None and len(json.dumps(v)) > 4000:
            raise ValueError("support too large")
        return v


class ChildIn(ApiModel):
    name: str = Field(min_length=1, max_length=40)
    birth_date: date
    sex: Sex
    color: Color | None = None
    lang: Lang = Lang.uz


class ChildChange(ApiModel):
    name: str | None = Field(default=None, min_length=1, max_length=40)
    birth_date: date | None = None
    sex: Sex | None = None
    color: Color | None = None
    lang: Lang | None = None
    prefs: ChildPrefs | None = None  # merged with what is stored: only the fields sent change


class ChildOut(ApiModel):
    id: uuid.UUID
    family_id: uuid.UUID
    name: str
    birth_date: date
    sex: Sex
    color: str | None
    lang: Lang
    prefs: ChildPrefs
    # B126: so the website asks for the plan and the access settings only when there are some (no 404 to retry)
    has_plan: bool
    has_access_settings: bool


class Consents(ApiModel):
    health: bool
    movement_videos: bool
    therapist_share: bool
    voice_recording: bool


class ConsentChange(ApiModel):
    granted: bool
