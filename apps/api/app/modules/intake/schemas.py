"""What the intake addresses take and return."""

from datetime import datetime
from typing import Any

from app.core.schemas import ApiModel


class AnswersIn(ApiModel):
    answers: dict[str, Any]  # question id -> value; null = "Not sure"


class RoundOut(ApiModel):
    number: int
    questionnaire: str  # "p41" (P1-P41) or the CEO's questionnaire's date: the questions this round asks
    completed_at: datetime | None
    answers: dict[str, Any]  # a question that is missing here is not answered yet


class RoundSummary(ApiModel):
    number: int
    questionnaire: str
    started_at: datetime
    completed_at: datetime | None


class VoiceLink(ApiModel):
    storage_key: str  # the P39_voice answer, once the file is uploaded
    upload_url: str  # PUT the recording here within 10 minutes


class VoiceNote(ApiModel):
    url: str  # a 15-minute link to listen to it


class FileLink(ApiModel):
    storage_key: str  # put it in the answer (a list of keys) once the file is uploaded
    upload_url: str  # PUT the file here within 10 minutes


class QuestionnaireOut(ApiModel):
    active: str  # the question set a new child's first round asks: "p41" or the CEO's questionnaire's date
