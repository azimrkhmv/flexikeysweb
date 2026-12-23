"""What the video addresses take and send."""

import uuid
from datetime import datetime

from app.core.schemas import ApiModel
from app.modules.videos.models import ReviewDecision, VideoLang, VideoStatus


class VideoFile(ApiModel):
    exercise_id: str
    lang: VideoLang


class UploadLink(ApiModel):
    storage_key: str
    upload_url: str  # PUT the file here within 10 minutes


class NewVideo(VideoFile):
    storage_key: str
    duration_s: int | None = None


class VideoOut(ApiModel):
    id: uuid.UUID
    exercise_id: str
    lang: VideoLang
    status: VideoStatus
    duration_s: int | None


class ReviewNote(ApiModel):
    decision: ReviewDecision
    note: str | None
    reviewer_id: uuid.UUID | None
    at: datetime


class ReviewItem(VideoOut):
    title: dict[str, str]  # the exercise's name in uz, ru, en
    watch_url: str  # a 15-minute link to the file
    # The exercise's tags, so the physiotherapist also checks they fit what the video shows.
    body_area: str
    goals: list[str]
    gmfcs: list[int]
    ages: list[str]
    tool: str | None
    difficulty: int
    conflicts: list[str]
    approved_by: uuid.UUID | None
    approved_at: datetime | None
    history: list[ReviewNote]  # every earlier decision on this video, oldest first


class Decision(ApiModel):
    __module__ = "app.modules.videos.router"  # keeps its name in openapi.json

    decision: ReviewDecision
    note: str | None = None


class ApprovedVideo(ApiModel):
    exercise_id: str
    langs: list[VideoLang]


class FamilyVideo(ApiModel):
    exercise_id: str
    lang: VideoLang
    duration_s: int | None
    watch_url: str  # a 15-minute link to the file
