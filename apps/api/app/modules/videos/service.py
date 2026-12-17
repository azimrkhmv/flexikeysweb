"""The exercise library and its videos, for the server commands (app/cli.py): loading, placeholders, adding a file."""

import json
import uuid
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.errors import AppError
from app.core.settings import settings
from app.modules.audit import service as audit
from app.modules.videos.models import PLACEHOLDERS, Exercise, Video, VideoLang, VideoStatus
from app.modules.videos.schemas import NewVideo, VideoFile, VideoOut

LIBRARY = Path(__file__).parents[2] / "content" / "exercises.json"
FIELDS = ("title", "body_area", "goals", "gmfcs", "ages", "tool", "difficulty", "conflicts")


async def load_exercises(db: AsyncSession) -> int:
    """Add or update every exercise of exercises.json. One that left the file is kept, inactive: old plans use it."""
    rows = [
        {"id": e["id"], **{k: e[k] for k in FIELDS}, "active": True}
        for e in json.loads(LIBRARY.read_text())["exercises"]
    ]
    stmt = insert(Exercise).values(rows)
    changed = {k: stmt.excluded[k] for k in (*FIELDS, "active")}
    await db.execute(stmt.on_conflict_do_update(index_elements=["id"], set_=changed | {"updated_at": func.now()}))
    await db.execute(
        update(Exercise).where(Exercise.id.not_in([r["id"] for r in rows]), Exercise.active).values(active=False)
    )
    await db.commit()
    return len(rows)


# The placeholder clips (C7): apps/web/scripts/placeholder-videos.py makes them, the demo plays them from here.
PLACEHOLDER_FILES = Path(__file__).parents[4] / "web" / "public" / "placeholder-videos"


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
        new = await db.scalar(
            insert(Video)
            .values(
                id=uuid.uuid4(),
                exercise_id=exercise_id,
                lang=VideoLang(lang),
                storage_key=key,
                duration_s=4,
                status=VideoStatus.approved,
                approved_at=datetime.now(UTC),
            )
            .on_conflict_do_nothing(index_elements=["exercise_id", "lang"])
            .returning(Video.id)
        )
        added += new is not None
    await db.commit()
    return added


async def _active_exercise(db: AsyncSession, exercise_id: str) -> None:
    if not await db.scalar(select(Exercise.active).where(Exercise.id == exercise_id)):
        raise AppError(422, "unknown_exercise")


def _folder(body: VideoFile) -> str:
    return f"videos/{body.exercise_id}/{body.lang.value}/"


async def _set_file(db: AsyncSession, actor_id: uuid.UUID | None, body: NewVideo) -> VideoOut:
    """The exercise's video in this language is now this file, waiting for a physiotherapist's review."""
    video = await db.scalar(
        select(Video).where(Video.exercise_id == body.exercise_id, Video.lang == body.lang).with_for_update()
    )
    if video is None:
        video = Video(exercise_id=body.exercise_id, lang=body.lang)
        db.add(video)
    video.storage_key, video.duration_s = body.storage_key, body.duration_s
    video.status, video.approved_by, video.approved_at = VideoStatus.waiting_review, None, None
    await db.flush()
    audit.record(db, actor_id, "video.registered", video.id, exercise=body.exercise_id, lang=body.lang.value)
    await db.commit()
    return VideoOut.model_validate(video, from_attributes=True)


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
