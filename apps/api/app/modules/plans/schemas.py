"""What the plan addresses send."""

import uuid
from datetime import date

from app.core.schemas import ApiModel
from app.modules.plans.models import ItemKind
from app.modules.today.models import Feeling


class DoneMark(ApiModel):
    id: uuid.UUID  # for PATCH /children/{id}/done/{done_id}
    feeling: Feeling | None


class ExerciseItem(ApiModel):
    exercise_id: str
    title: dict[str, str]  # uz, ru, en
    tool: str | None  # the Home Kit tool it needs, if any
    level: int
    done: DoneMark | None  # marked done (A5.3), or not yet


class GameItem(ApiModel):
    kind: str
    minutes: int
    done: DoneMark | None  # B128: played to its end from the day page (POST /children/{id}/done-games), or not yet


class DayOut(ApiModel):
    day: int  # 0 = the first day, 27 = the last
    date: date  # moved one day later by each paused day before it
    exercises: list[ExerciseItem]
    games: list[GameItem]


class TodayOut(DayOut):
    paused: bool  # today is paused: nothing to do, `day` waits for tomorrow


class ReasonOut(ApiModel):
    slot: ItemKind
    goal: str
    ref: str
    level: int
    source: str | None  # A4.6: the research the AI's pick rests on ("KB-HAND-02: Novak et al., 2020"); None = rules
