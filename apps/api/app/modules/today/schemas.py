"""What the addresses of daily use take and send."""

import uuid
from datetime import date, datetime
from typing import Any

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.today.models import Feeling
from app.modules.videos.models import VideoLang


class DoneIn(ApiModel):
    day: int  # the plan day, 0 = the first
    exercise_id: str


class FeelingIn(ApiModel):
    feeling: Feeling


class DoneOut(ApiModel):
    id: uuid.UUID
    day: int
    exercise_id: str
    done_on: date
    feeling: Feeling | None
    level: int  # the exercise's level now, after the ratings so far


class GameDoneIn(ApiModel):
    day: int = Field(ge=0, le=27)  # the plan day, 0 = the first
    index: int = Field(ge=0, le=31)  # the game's place among that day's games, 0 = the first


class GameDoneOut(ApiModel):
    id: uuid.UUID
    day: int
    index: int
    kind: str
    done_on: date


# ---------------------------------------------------------------- the daily question (spec §10)


class DailyOut(ApiModel):
    date: date  # Tashkent
    question_id: str
    text: dict[str, str]  # uz, ru, en
    options: list[dict[str, Any]]  # {value, label: {uz, ru, en}}
    answer: int | None  # today's answer, if given


class DailyIn(ApiModel):
    question_id: str
    value: int


# ---------------------------------------------------------------- videos for offline use (spec §8)


class OfflineVideo(ApiModel):
    exercise_id: str
    lang: VideoLang
    duration_s: int | None
    cache_key: str  # the same as long as the file is the same: keep one copy per key, drop keys no longer listed
    url: str  # works for 7 days, until expires_at
    expires_at: datetime
