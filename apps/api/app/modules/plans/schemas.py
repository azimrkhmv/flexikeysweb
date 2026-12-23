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


class PlanOut(ApiModel):
    id: uuid.UUID
    start_date: date
    engine_version: str
    exercises_allowed: bool
    quick: bool  # B103: a first plan from the quick start; finishing the full questionnaire makes a new one
    days: list[DayOut]
    reasons: list[ReasonOut]
    paused: list[date]  # the paused days; with `days` and their `done` marks this is the week view
    free_days: int | None  # on Free only the first free_days days are in `days` (A7.2); None on Pro
