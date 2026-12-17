"""What the video addresses take and send."""

import uuid

from app.core.schemas import ApiModel
from app.modules.videos.models import VideoLang, VideoStatus


class VideoFile(ApiModel):
    exercise_id: str
    lang: VideoLang


class NewVideo(VideoFile):
    storage_key: str
    duration_s: int | None = None


class VideoOut(ApiModel):
    id: uuid.UUID
    exercise_id: str
    lang: VideoLang
    status: VideoStatus
    duration_s: int | None
