"""What the addresses of the child's games, the My Voice cards and the progress panel take and return."""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import AwareDatetime, Field, model_validator

from app.core.schemas import ApiModel
from app.modules.play.models import Hint, InputMode, LevelSetter, Outcome, RunStatus, SkillArea


class AccessSettings(ApiModel):
    """The five access settings the play check finds (spec §7). Values outside the spec's ranges are refused."""

    input_mode: InputMode
    min_target_mm: int = Field(ge=12, le=100)  # never below 12
    dwell_ms: int = Field(ge=500, le=3000)
    repeat_lock: bool
    release_ok: bool


# ---------------------------------------------------------------- play check runs


class RunOut(ApiModel):
    id: uuid.UUID
    status: RunStatus
    stage: int
    helped_by_adult: bool
    started_at: datetime
    finished_at: datetime | None


class RunChange(ApiModel):
    status: RunStatus | None = None
    stage: int | None = Field(default=None, ge=1, le=2)
    helped_by_adult: bool | None = None


# ---------------------------------------------------------------- tries


class TryIn(ApiModel):
    """One try, as the website records it (lib/tries.ts, spec §7)."""

    id: uuid.UUID  # made by the device: a batch sent twice is stored once
    ts: AwareDatetime  # without a time zone nobody knows when it was: 422 (B207)
    session_id: str | None = None
    game: str = Field(max_length=32)
    level: int = Field(ge=0, le=100)
    # The step played (games spec §3.1). Old devices send neither; their tries count by `level`.
    tier: int | None = Field(default=None, ge=1, le=4)
    step: int | None = Field(default=None, ge=1, le=3)
    item_id: str = Field(max_length=64)
    input_mode: InputMode
    outcome: Outcome
    attempts: int = Field(ge=1, le=100)
    hint_shown: Hint
    access_event: bool
    helped_by_adult: bool
    response_ms: int | None = Field(default=None, ge=0)


class TriesStored(ApiModel):
    stored: int  # new tries; the rest were already there or too old to keep


# ---------------------------------------------------------------- skill levels


class SkillOut(ApiModel):
    area: SkillArea
    theta: float
    n_trials: int
    top_tier: int  # the highest open tier, 1 (Seed) to 4 (Summit); opened by success, never by age (B83)
    aim: float | None  # the θ its games are chosen with instead, while an adult has moved the level (B239)


class Placement(ApiModel):
    """The play check's stage 2: for each area played, can the child do it now (spec §7)."""

    buckets: dict[SkillArea, Literal["not_yet", "with_help", "yes"]]


# ---------------------------------------------------------------- game sessions and game choice


class SessionOut(ApiModel):
    id: uuid.UUID
    day: date
    seconds_played: int
    seconds_left_today: int  # of the 20-minute daily limit


class SessionChange(ApiModel):
    seconds_played: int = Field(ge=0)  # this session's game time so far


class GameOut(ApiModel):
    activity_id: str
    kind: str
    level: int  # the theme world's number; 0 for a skill game
    tier: int  # the step to play (games spec §2.3): tier 1-4 and step 1-3
    step: int


class SlotOut(ApiModel):
    __module__ = "app.modules.play.router"  # keeps its name in openapi.json

    slot: Literal["easy_win", "growth", "choice"]
    area: SkillArea | None
    games: list[GameOut]


class GamesOut(ApiModel):
    seconds_left_today: int
    slots: list[SlotOut]  # empty once today's 20 minutes are played


# ---------------------------------------------------------------- My Voice cards


class UploadKind(ApiModel):
    kind: Literal["photo", "audio"]


class CardUpload(ApiModel):
    storage_key: str  # give it as photoKey or audioKey once the file is uploaded
    upload_url: str  # PUT the file here within 10 minutes


class CardIn(ApiModel):
    category: str = Field(min_length=1, max_length=24)
    label: str = Field(min_length=1, max_length=60)
    emoji: str = Field(min_length=1, max_length=16)
    photo_key: str | None = None
    audio_key: str | None = None


class CardChange(ApiModel):
    category: str | None = Field(default=None, min_length=1, max_length=24)
    label: str | None = Field(default=None, min_length=1, max_length=60)
    emoji: str | None = Field(default=None, min_length=1, max_length=16)
    photo_key: str | None = None
    audio_key: str | None = None

    @model_validator(mode="after")
    def _not_emptied(self) -> "CardChange":
        # not sent = stays; only the photo and the recording can be taken off (B207)
        if any(getattr(self, f) is None for f in self.model_fields_set & {"category", "label", "emoji"}):
            raise ValueError("a card needs a category, a label and an emoji")
        return self


class CardOut(ApiModel):
    id: uuid.UUID
    category: str
    label: str
    emoji: str
    photo_url: str | None  # links work for 7 days, so the cards keep working on a weak connection
    audio_url: str | None
    created_at: datetime


# ---------------------------------------------------------------- the progress panel


class StepRef(ApiModel):
    """A skill-game step; the website shows its "can do" sentence (content/skillGames.ts) in the reader's language."""

    activity_id: str
    tier: int
    step: int


class WeekLevel(ApiModel):
    week_start: date  # Monday, Tashkent time
    level: int | None  # None: no games yet that week, or under 10 clean tries


class AreaProgress(ApiModel):
    area: SkillArea
    level: int | None  # 1-100 from θ, the same θ the plan reads; None = "Not enough games yet" (under 10 clean tries)
    best: int | None  # the highest level ever shown: the child's tree grows from it and never shrinks (§8.5)
    weeks: list[WeekLevel]  # the last 8 weeks, oldest first, this week last
    now: StepRef | None  # the hardest step done well lately
    before: StepRef | None  # ... and 4 weeks ago
    top_tier: int  # the highest open tier, 1 (Seed) to 4 (Summit)
    game_level: int  # how hard its games are now, 1-10 (B239) ...
    found_level: int  # ... and what the child's answers alone say
    set_by: LevelSetter | None  # the adult who moved it, until the child's answers have taken over


class GameLevel(ApiModel):
    """How hard an area's games are (B239)."""

    level: int | None = Field(ge=1, le=10)  # None: back to what the child's answers say


class ProgressOut(ApiModel):
    areas: list[AreaProgress]  # access never; speed only while it is open for this child


class TherapistAreaProgress(AreaProgress):
    tries: int  # all tries of the area in the last 4 weeks ...
    access_events: int  # ... and how many of them were access events (left out of the level, rule 5)


class TherapistProgressOut(ApiModel):
    areas: list[TherapistAreaProgress]
