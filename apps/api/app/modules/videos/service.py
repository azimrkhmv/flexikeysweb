"""The exercise library and its video files (spec §8).

The library comes from app/content/exercises.json (a copy of the website's apps/web/src/content/backend/exercises.json):
`uv run python -m app.cli load-exercises` after each change. An admin registers a finished video file in two steps:
ask for an upload link, upload the file straight to storage, then register it. Every new file waits for a
physiotherapist's review (A3.4) before any family can see it.
"""

import json
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import Lang, User
from app.modules.audit import service as audit
from app.modules.videos import repository
from app.modules.videos.models import PLACEHOLDERS, ReviewDecision, Video, VideoLang, VideoReview, VideoStatus
from app.modules.videos.schemas import (
    ApprovedVideo,
    Decision,
    FamilyVideo,
    NewVideo,
    ReviewItem,
    ReviewNote,
    UploadLink,
    VideoFile,
    VideoOut,
)

LIBRARY = Path(__file__).parents[2] / "content" / "exercises.json"
POSTER_TTL = timedelta(days=1)  # the list of videos stays open on a page for longer than a video link lives
FIELDS = ("title", "body_area", "goals", "gmfcs", "ages", "tool", "difficulty", "conflicts")
# The placeholder clips (C7): apps/web/scripts/placeholder-videos.py makes them, the demo plays them from here.
PLACEHOLDER_FILES = Path(__file__).parents[4] / "web" / "public" / "placeholder-videos"


async def _active_exercise(db: AsyncSession, exercise_id: str) -> None:
    """A video only for an exercise that is in the library today."""
    if not await repository.exercise_is_active(db, exercise_id):
        raise AppError(422, "unknown_exercise")


def _folder(body: VideoFile) -> str:
    """Each exercise and language has its own folder in storage."""
    return f"videos/{body.exercise_id}/{body.lang.value}/"


def _poster_key(storage_key: str) -> str:
    """The picture lies beside its video, so a new file never keeps the picture of the old one."""
    return f"{storage_key.removesuffix('.mp4')}.jpg"


async def _set_file(db: AsyncSession, actor_id: uuid.UUID | None, body: NewVideo) -> VideoOut:
    """The exercise's video in this language is now this file, waiting for a physiotherapist's review."""
    video = await repository.lock_video_of(db, body.exercise_id, body.lang)
    if video is None:
        video = Video(exercise_id=body.exercise_id, lang=body.lang)
        db.add(video)
    video.storage_key, video.duration_s = body.storage_key, body.duration_s
    poster = _poster_key(body.storage_key)
    video.poster_key = poster if storage.exists(poster) else None
    video.status, video.approved_by, video.approved_at = VideoStatus.waiting_review, None, None  # product rule 3
    await db.flush()  # gives a new video its id, for the audit entry
    audit.record(db, actor_id, "video.registered", video.id, exercise=body.exercise_id, lang=body.lang.value)
    await db.commit()
    return VideoOut.model_validate(video, from_attributes=True)


async def upload_link(db: AsyncSession, body: VideoFile) -> UploadLink:
    """The file goes straight to storage, so that a big upload never passes through this server."""
    await _active_exercise(db, body.exercise_id)
    key = f"{_folder(body)}{uuid.uuid4()}.mp4"
    return UploadLink(
        storage_key=key, upload_url=storage.upload_url(key), poster_upload_url=storage.upload_url(_poster_key(key))
    )


async def register(db: AsyncSession, admin: User, body: NewVideo) -> VideoOut:
    """The second step of an upload: the file must really be there."""
    await _active_exercise(db, body.exercise_id)
    if not body.storage_key.startswith(_folder(body)):
        raise AppError(422, "wrong_storage_key")  # only a file uploaded for this exercise and language
    if not storage.exists(body.storage_key):
        raise AppError(422, "file_missing")
    return await _set_file(db, admin.id, body)


# ---------------------------------------------------------------- the physiotherapist


async def review_queue(db: AsyncSession, status: VideoStatus) -> list[ReviewItem]:
    """With the tags and the earlier decisions, so that the physiotherapist sees everything in one place."""
    rows = await repository.videos_with_status(db, status)
    history: dict[uuid.UUID, list[ReviewNote]] = {}
    for r in await repository.reviews_of(db, [v.id for v, _ in rows]):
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
            poster_url=storage.download_url(v.poster_key) if v.poster_key else None,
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


async def decide(db: AsyncSession, physio: User, video_id: uuid.UUID, body: Decision) -> VideoOut:
    """The only place where a video becomes approved by a person."""
    note = (body.note or "").strip() or None
    if body.decision != ReviewDecision.approved and note is None:
        raise AppError(422, "note_required")
    video = await repository.lock_video(db, video_id)
    if video is None:
        raise AppError(404, "not_found")
    db.add(
        VideoReview(
            video_id=video.id, reviewer_id=physio.id, decision=body.decision, note=note, storage_key=video.storage_key
        )
    )
    video.status = VideoStatus(body.decision.value)  # product rule 3
    approved = body.decision == ReviewDecision.approved
    video.approved_by, video.approved_at = (physio.id, datetime.now(UTC)) if approved else (None, None)
    audit.record(db, physio.id, f"video.{body.decision.value}", video.id, note=note, file=video.storage_key)
    await db.commit()
    return VideoOut.model_validate(video, from_attributes=True)


# ---------------------------------------------------------------- families


async def approved(db: AsyncSession) -> list[ApprovedVideo]:
    """Names, languages and pictures, without a video link: the page asks for one when a video is opened."""
    found: dict[str, ApprovedVideo] = {}
    for exercise_id, lang, poster_key in await repository.approved_langs(db):
        video = found.setdefault(exercise_id, ApprovedVideo(exercise_id=exercise_id, langs=[], posters={}))
        video.langs = sorted([*video.langs, lang], key=lambda x: x.value)
        if poster_key:
            video.posters[lang] = storage.download_url(poster_key, POSTER_TTL)
    return list(found.values())


async def watch(db: AsyncSession, exercise_id: str, lang: Lang) -> FamilyVideo:
    """One answer for "no video" and "not approved yet", so that nobody learns that a video is waiting."""
    video_lang = VideoLang(lang.value)
    video = await repository.approved_video(db, exercise_id, video_lang)
    if video is None:
        raise AppError(404, "not_found")
    return FamilyVideo(
        exercise_id=video.exercise_id,
        lang=video.lang,
        duration_s=video.duration_s,
        watch_url=storage.download_url(video.storage_key),
    )


# ---------------------------------------------------------------- server commands


async def load_exercises(db: AsyncSession) -> int:
    """Add or update every exercise of exercises.json. One that left the file is kept, inactive: old plans use it."""
    rows = [
        {"id": e["id"], **{k: e[k] for k in FIELDS}, "active": True}
        for e in json.loads(LIBRARY.read_text("utf-8"))["exercises"]
    ]
    await repository.upsert_exercises(db, rows)
    await repository.hide_exercises_except(db, [r["id"] for r in rows])
    await db.commit()
    return len(rows)


async def load_placeholders(db: AsyncSession, folder: Path = PLACEHOLDER_FILES) -> int:
    """Test servers only: a placeholder video for every exercise and language that has no video yet, approved, so
    plans hold exercises before the real videos exist. A real video is never replaced. Refused in production."""
    if settings.env == "prod":
        raise AppError(403, "placeholders_not_in_production")
    await load_exercises(db)
    added = 0
    for file in sorted(folder.glob("*.mp4")):  # noqa: ASYNC240 (a command run by hand, not a request)
        exercise_id, lang = file.stem.rsplit(".", 1)
        key = f"{PLACEHOLDERS}{exercise_id}/{lang}.mp4"
        storage.internal().fput_object(settings.s3_bucket, key, str(file), content_type="video/mp4")
        added += await repository.add_placeholder(db, exercise_id, VideoLang(lang), key)
    await db.commit()
    return added


async def add_video_file(
    db: AsyncSession, exercise_id: str, lang: VideoLang, file: Path, duration_s: int | None = None
) -> VideoOut:
    """A command run on the server (`app.cli add-video`): the same as an admin's upload and register, for a file
    already on the server. It waits for a physiotherapist's review like any other (product rule 3)."""
    await _active_exercise(db, exercise_id)
    if file.suffix.lower() != ".mp4" or not file.is_file():  # noqa: ASYNC240 (a command run by hand, not a request)
        raise AppError(422, "file_missing")
    body = NewVideo(exercise_id=exercise_id, lang=lang, storage_key="", duration_s=duration_s)
    body.storage_key = f"{_folder(body)}{uuid.uuid4()}.mp4"
    storage.internal().fput_object(settings.s3_bucket, body.storage_key, str(file), content_type="video/mp4")
    return await _set_file(db, None, body)


async def add_poster_file(db: AsyncSession, exercise_id: str, lang: VideoLang, file: Path) -> None:
    """A command run on the server (`app.cli add-poster`): a picture taken from the exercise's present video. The video
    itself and its review stay as they are."""
    video = await repository.lock_video_of(db, exercise_id, lang)
    if video is None:
        raise AppError(404, "not_found")
    if file.suffix.lower() != ".jpg" or not file.is_file():  # noqa: ASYNC240 (a command run by hand, not a request)
        raise AppError(422, "file_missing")
    video.poster_key = _poster_key(video.storage_key)
    storage.internal().fput_object(settings.s3_bucket, video.poster_key, str(file), content_type="image/jpeg")
    audit.record(db, None, "video.poster", video.id, exercise=exercise_id, lang=lang.value)
    await db.commit()
