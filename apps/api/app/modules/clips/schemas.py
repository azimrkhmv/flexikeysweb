"""What the clip addresses take and return."""

import uuid
from datetime import datetime

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.clips.models import ClipKind


class ClipUpload(ApiModel):
    storage_key: str  # give it to POST …/clips once the file is uploaded
    upload_url: str  # PUT the file here within 10 minutes


class ClipIn(ApiModel):
    kind: ClipKind
    storage_key: str
    exercise_id: str | None = None  # required for a feedback clip


class ReplyIn(ApiModel):
    text: str = Field(min_length=1, max_length=1000)


class ReplyOut(ApiModel):
    therapist_name: str | None
    text: str
    at: datetime


class ClipOut(ApiModel):
    id: uuid.UUID
    kind: ClipKind
    exercise_id: str | None
    url: str  # a 15-minute link to watch it
    created_at: datetime
    replies: list[ReplyOut]
