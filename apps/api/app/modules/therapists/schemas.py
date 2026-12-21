"""What the addresses of shares and of the therapist form take and return."""

import uuid
from datetime import date, datetime
from typing import Any

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.accounts.models import Lang
from app.modules.children.models import Sex
from app.modules.plans.schemas import ReasonOut
from app.modules.therapists.models import Profession, ShareStatus

# ---------------------------------------------------------------- shares: the owner


class TherapistInvite(ApiModel):
    email: str | None = None  # B124: an email invite
    phone: str | None = None  # before B124. Neither: a one-time link instead


class ShareOut(ApiModel):
    id: uuid.UUID
    status: ShareStatus
    email: str | None  # the invited email, or the therapist's once they accepted (B124)
    phone: str | None  # the invited number, or the therapist's once they accepted
    therapist_name: str | None
    invited_at: datetime
    expires_at: datetime  # for an invite; an accepted share does not expire
    accepted_at: datetime | None
    code: str | None = None  # only in the answer that creates a link invite, never again


# ---------------------------------------------------------------- shares: the therapist


class InviteOut(ApiModel):
    __module__ = "app.modules.therapists.router"  # keeps its name in openapi.json

    id: uuid.UUID
    child_name: str
    expires_at: datetime


class SharedChild(ApiModel):
    id: uuid.UUID
    name: str
    birth_date: date
    sex: Sex
    lang: Lang
    shared_since: datetime


class Accept(ApiModel):
    code: str


# ---------------------------------------------------------------- the form: the parent


class UpdatedBy(ApiModel):
    therapist_name: str | None
    profession: Profession | None
    at: datetime


class Message(UpdatedBy):
    text: str


class InUse(ApiModel):
    answers: dict[str, Any]  # the parent's answers with the therapists' answers put in
    updated_by: dict[str, UpdatedBy]  # parent question id -> the therapist whose answer is used
    messages: list[Message]  # T11, newest first


# ---------------------------------------------------------------- the form: the therapist


class ProfileIn(ApiModel):
    name: str = Field(min_length=1, max_length=80)
    profession: Profession
    workplace: str = Field(min_length=1, max_length=120)


class ProfileOut(ProfileIn):
    required: list[str]  # the form answers this profession must give


class FormIn(ApiModel):
    answers: dict[str, Any]  # T2-T11 -> value; null removes the answer


class FormOut(ApiModel):
    answers: dict[str, Any]  # this therapist's own answers
    missing: list[str]  # required answers still to give
    parent_answers: dict[str, Any]  # what the parent said to the questions the form confirms or corrects
    not_asked: list[str] = Field(default=[])  # read as their typical answer: the parent said "No difficulty" (B76)
    plan_rebuilt: bool = False  # this save changed the child's plan (A8.5)


class PlanReasons(ApiModel):
    exercises_allowed: bool
    quick: bool  # B103: a quick plan, the full questionnaire is not finished yet
    by_ai: bool  # the AI chose the items, inside the rules (A4.6); each reason then names its research
    reasons: list[ReasonOut]  # why each exercise and game is in the plan; source None = the rules' own pick
