"""The exercise library and its video files (spec §8).

The library comes from app/content/exercises.json (a copy of the website's apps/web/src/content/backend/exercises.json):
`uv run python -m app.cli load-exercises` after each change. An admin registers a finished video file in two steps:
ask for an upload link, upload the file straight to storage, then register it. Every new file waits for a
physiotherapist's review (A3.4) before any family can see it.
"""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.db import get_session
from app.core.errors import AppError
from app.core.schemas import ApiModel
from app.modules.accounts.access import Admin, require_role
from app.modules.accounts.models import Lang, Role, User
from app.modules.audit import service as audit
from app.modules.auth.session import CurrentUser
from app.modules.videos.models import (
    Exercise,
    ReviewDecision,
    Video,
    VideoLang,
    VideoReview,
    VideoStatus,
    servable,
)
from app.modules.videos.schemas import NewVideo, VideoFile, VideoOut
from app.modules.videos.service import _active_exercise, _folder, _set_file

router = APIRouter(prefix="/admin/videos", tags=["videos"])
review_router = APIRouter(prefix="/review/videos", tags=["videos"])
family_router = APIRouter(prefix="/videos", tags=["videos"])
# Only a physiotherapist decides about a video, not even an admin (product rule 3).
Physio = Annotated[User, Depends(require_role(Role.physio))]


class UploadLink(ApiModel):
    storage_key: str
    upload_url: str  # PUT the file here within 10 minutes


@router.post("/upload-link")
async def upload_link(body: VideoFile, _: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> UploadLink:
    """A short-lived link to upload one video file straight to storage."""
    await _active_exercise(db, body.exercise_id)
    key = f"{_folder(body)}{uuid.uuid4()}.mp4"
    return UploadLink(storage_key=key, upload_url=storage.upload_url(key))


@router.post("", status_code=201)
async def register(body: NewVideo, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> VideoOut:
    """Register an uploaded file as the exercise's video in that language. It replaces the old file, and waits for
    review again even if the old one was approved."""
    await _active_exercise(db, body.exercise_id)
    if not body.storage_key.startswith(_folder(body)):
        raise AppError(422, "wrong_storage_key")  # only a file uploaded for this exercise and language
    if not storage.exists(body.storage_key):
        raise AppError(422, "file_missing")
    return await _set_file(db, admin.id, body)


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


@review_router.get("")
async def review_queue(
    _: Physio, db: Annotated[AsyncSession, Depends(get_session)], status: VideoStatus = VideoStatus.waiting_review
) -> list[ReviewItem]:
    """Videos with this status (by default: waiting for review), oldest first, with their tags and history."""
    rows = list(
        await db.execute(
            select(Video, Exercise)
            .join(Exercise, Exercise.id == Video.exercise_id)
            .where(Video.status == status)
            .order_by(Video.updated_at)
        )
    )
    history: dict[uuid.UUID, list[ReviewNote]] = {}
    for r in await db.scalars(
        select(VideoReview).where(VideoReview.video_id.in_([v.id for v, _ in rows])).order_by(VideoReview.created_at)
    ):
        history.setdefault(r.video_id, []).append(
            ReviewNote(decision=r.decision, note=r.note, reviewer_id=r.reviewer_id, at=r.created_at)
        )
    return [
        ReviewItem(
            id=v.id,
            exercise_id=v.exercise_id,
            lang=v.lang,
            status=v.status,
            duration_s=v.duration_s,
            title=e.title,
            watch_url=storage.download_url(v.storage_key),
            body_area=e.body_area,
            goals=e.goals,
            gmfcs=e.gmfcs,
            ages=e.ages,
            tool=e.tool,
            difficulty=e.difficulty,
            conflicts=e.conflicts,
            approved_by=v.approved_by,
            approved_at=v.approved_at,
            history=history.get(v.id, []),
        )
        for v, e in rows
    ]


class Decision(ApiModel):
    decision: ReviewDecision
    note: str | None = None


@review_router.post("/{video_id}")
async def decide(
    video_id: uuid.UUID, body: Decision, physio: Physio, db: Annotated[AsyncSession, Depends(get_session)]
) -> VideoOut:
    """Approve, reject, or ask for changes. Rejecting and asking for changes need a note for the video team. Every
    decision is kept with who, when and which file, and goes into the audit log."""
    note = (body.note or "").strip() or None
    if body.decision != ReviewDecision.approved and note is None:
        raise AppError(422, "note_required")
    video = await db.scalar(select(Video).where(Video.id == video_id).with_for_update())
    if video is None:
        raise AppError(404, "not_found")
    db.add(
        VideoReview(
            video_id=video.id, reviewer_id=physio.id, decision=body.decision, note=note, storage_key=video.storage_key
        )
    )
    video.status = VideoStatus(body.decision.value)
    approved = body.decision == ReviewDecision.approved
    video.approved_by, video.approved_at = (physio.id, datetime.now(UTC)) if approved else (None, None)
    audit.record(db, physio.id, f"video.{body.decision.value}", video.id, note=note, file=video.storage_key)
    await db.commit()
    return VideoOut.model_validate(video, from_attributes=True)


class ApprovedVideo(ApiModel):
    exercise_id: str
    langs: list[VideoLang]


@family_router.get("")
async def approved(_: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[ApprovedVideo]:
    """B106: which exercises have an approved video, in which languages (the Exercises page shows the others as
    "waiting for physio check"). No file links here; `GET /videos/{exercise_id}` gives one for a single video."""
    langs: dict[str, list[VideoLang]] = {}
    rows = await db.execute(select(Video.exercise_id, Video.lang).where(servable()).order_by(Video.exercise_id))
    for exercise_id, lang in rows:
        langs.setdefault(exercise_id, []).append(lang)
    return [ApprovedVideo(exercise_id=e, langs=sorted(ls, key=lambda x: x.value)) for e, ls in langs.items()]


class FamilyVideo(ApiModel):
    exercise_id: str
    lang: VideoLang
    duration_s: int | None
    watch_url: str  # a 15-minute link to the file


@family_router.get("/{exercise_id}")
async def watch(
    exercise_id: str, lang: Lang, _: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> FamilyVideo:
    """The exercise's video in this language, only once a physiotherapist approved it (product rule 3). Anything
    else, even a video waiting for review, answers "not found". Uzbek Cyrillic gets the Uzbek video."""
    video_lang = VideoLang(lang.value)
    video = await db.scalar(select(Video).where(Video.exercise_id == exercise_id, Video.lang == video_lang, servable()))
    if video is None:
        raise AppError(404, "not_found")
    return FamilyVideo(
        exercise_id=video.exercise_id,
        lang=video.lang,
        duration_s=video.duration_s,
        watch_url=storage.download_url(video.storage_key),
    )
