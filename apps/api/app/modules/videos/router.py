"""The addresses of the exercise videos (spec §8): for our team, the physiotherapist and the families. The rules are in
service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Admin, require_role
from app.modules.accounts.models import Lang, Role, User
from app.modules.auth.session import CurrentUser
from app.modules.videos import service
from app.modules.videos.models import VideoStatus
from app.modules.videos.schemas import (
    ApprovedVideo,
    Decision,
    FamilyVideo,
    NewVideo,
    ReviewItem,
    UploadLink,
    VideoFile,
    VideoOut,
)

router = APIRouter(prefix="/admin/videos", tags=["videos"])
review_router = APIRouter(prefix="/review/videos", tags=["videos"])
family_router = APIRouter(prefix="/videos", tags=["videos"])
# Only a physiotherapist decides about a video, not even an admin (product rule 3).
Physio = Annotated[User, Depends(require_role(Role.physio))]


@router.post("/upload-link")
async def upload_link(body: VideoFile, _: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> UploadLink:
    """A short-lived link to upload one video file straight to storage."""
    return await service.upload_link(db, body)


@router.post("", status_code=201)
async def register(body: NewVideo, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> VideoOut:
    """Register an uploaded file as the exercise's video in that language. It replaces the old file, and waits for
    review again even if the old one was approved."""
    return await service.register(db, admin, body)


@review_router.get("")
async def review_queue(
    _: Physio, db: Annotated[AsyncSession, Depends(get_session)], status: VideoStatus = VideoStatus.waiting_review
) -> list[ReviewItem]:
    """Videos with this status (by default: waiting for review), oldest first, with their tags and history."""
    return await service.review_queue(db, status)


@review_router.post("/{video_id}")
async def decide(
    video_id: uuid.UUID, body: Decision, physio: Physio, db: Annotated[AsyncSession, Depends(get_session)]
) -> VideoOut:
    """Approve, reject, or ask for changes. Rejecting and asking for changes need a note for the video team. Every
    decision is kept with who, when and which file, and goes into the audit log."""
    return await service.decide(db, physio, video_id, body)


@family_router.get("")
async def approved(_: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[ApprovedVideo]:
    """B106: which exercises have an approved video, in which languages (the Exercises page shows the others as
    "waiting for physio check"). No file links here; `GET /videos/{exercise_id}` gives one for a single video."""
    return await service.approved(db)


@family_router.get("/{exercise_id}")
async def watch(
    exercise_id: str, lang: Lang, _: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> FamilyVideo:
    """The exercise's video in this language, only once a physiotherapist approved it (product rule 3). Anything
    else, even a video waiting for review, answers "not found". Uzbek Cyrillic gets the Uzbek video."""
    return await service.watch(db, exercise_id, lang)
