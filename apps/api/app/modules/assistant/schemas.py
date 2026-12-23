"""What the assistant's addresses take and send."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.accounts.models import Lang
from app.modules.assistant.models import Speaker


class Question(ApiModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: Lang


class Answer(ApiModel):
    answer: str
    emergency: bool  # emergency words: the answer is the fixed 103 message, no AI was asked
    remaining_today: int | None  # messages left today on Free; empty on Pro


class MessageOut(ApiModel):
    id: uuid.UUID
    speaker: Speaker
    text: str
    emergency: bool
    created_at: datetime


class ChatOut(ApiModel):
    user_id: uuid.UUID
    name: str | None
    messages: int
    last_at: datetime


class TopicCount(ApiModel):
    topic: str
    count: int


class ChatWarning(ApiModel):
    kind: Literal["emergency", "restricted"]
    at: datetime


class ChatSummary(ApiModel):
    questions: int
    topics: list[TopicCount]  # most asked first
    warnings: list[ChatWarning]  # newest first


# ---------------------------------------------------------------- the two short texts (summaries.py)


class WeekFacts(ApiModel):
    days_with_tasks: int  # of the last 7
    exercises_done: int
    games_done: int
    felt_easy: int
    felt_ok: int
    felt_hard: int
    days_paused: int


class PlanFacts(ApiModel):
    goals: list[str]  # in the plan's order
    exercises_allowed: bool  # False: games only, until the health questions or a therapist make exercises safe
    different_exercises: int
    therapist_involved: bool


class Written(ApiModel):
    text: str
    written_by: Literal["ai", "template"]


class WeekSummary(Written):
    week_start: datetime
    facts: WeekFacts


class PlanExplanation(Written):
    facts: PlanFacts
