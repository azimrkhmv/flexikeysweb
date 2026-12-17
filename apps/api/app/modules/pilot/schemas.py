"""What the pilot and centre link addresses take and return."""

import uuid
from datetime import date, datetime

from pydantic import Field

from app.core.schemas import ApiModel


class CenterLinkIn(ApiModel):
    name: str = Field(min_length=1, max_length=80)
    code: str = Field(min_length=2, max_length=32)


class CenterLinkOut(ApiModel):
    id: uuid.UUID
    name: str
    code: str
    created_at: datetime
    signups: int  # parents who finished sign-up with this code


# ---------------------------------------------------------------- pilot numbers


class DayCount(ApiModel):
    day: date
    count: int


class RegionCount(ApiModel):
    region: str | None  # None: no region given
    count: int


class CenterCount(ApiModel):
    code: str | None  # None: "no link"
    name: str | None
    count: int


class QuietFamily(ApiModel):
    user_id: uuid.UUID
    name: str | None
    email: str | None  # B124: how the team reaches them
    phone: str | None
    region: str | None
    district: str | None
    ref_code: str | None
    signed_up: date
    last_active: date | None  # None: never finished an exercise or a game


class PilotOut(ApiModel):
    today: date  # Tashkent
    signed_up: int  # parents who finished sign-up
    signups_by_day: list[DayCount]
    by_region: list[RegionCount]
    by_center: list[CenterCount]
    retained: int  # families retained by the 2.3 rule (app/modules/pilot/rules.py)
    quiet: list[QuietFamily]
    revenue_uzs: int  # every payment taken by hand (B114)
    paying_families: int  # families with at least one
