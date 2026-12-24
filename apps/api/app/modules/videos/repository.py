"""The database queries of the exercise library and its videos."""

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Row, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.videos.models import Exercise, Video, VideoLang, VideoReview, VideoStatus, servable


async def exercise_is_active(db: AsyncSession, exercise_id: str) -> bool:
    """False also for an exercise that does not exist."""
    query = select(Exercise.active).where(Exercise.id == exercise_id)
    return bool(await db.scalar(query))


async def lock_video_of(db: AsyncSession, exercise_id: str, lang: VideoLang) -> Video | None:
    """The one video of this exercise and language; a second change of it waits until the transaction ends."""
    query = select(Video).where(Video.exercise_id == exercise_id, Video.lang == lang).with_for_update()
    return await db.scalar(query)


async def videos_with_status(db: AsyncSession, status: VideoStatus) -> Sequence[Row[Video, Exercise]]:
    """Each video with its exercise, the one that changed longest ago first."""
    query = (
        select(Video, Exercise)
        .join(Exercise, Exercise.id == Video.exercise_id)
        .where(Video.status == status)
        .order_by(Video.updated_at)
    )
    return (await db.execute(query)).all()


async def reviews_of(db: AsyncSession, video_ids: list[uuid.UUID]) -> list[VideoReview]:
    """Every decision on these videos, oldest first."""
    query = select(VideoReview).where(VideoReview.video_id.in_(video_ids)).order_by(VideoReview.created_at)
    return list(await db.scalars(query))


async def lock_video(db: AsyncSession, video_id: uuid.UUID) -> Video | None:
    """Two decisions at the same time go one after the other."""
    query = select(Video).where(Video.id == video_id).with_for_update()
    return await db.scalar(query)


async def approved_langs(db: AsyncSession) -> Sequence[Row[str, VideoLang, str | None]]:
    """Exercise, language and picture of every video a family may see."""
    query = (
        select(Video.exercise_id, Video.lang, Video.poster_key).where(servable()).order_by(Video.exercise_id)
    )  # product rule 3
    return (await db.execute(query)).all()


async def approved_video(db: AsyncSession, exercise_id: str, lang: VideoLang) -> Video | None:
    """None also for a video that still waits for its review."""
    query = select(Video).where(Video.exercise_id == exercise_id, Video.lang == lang, servable())  # product rule 3
    return await db.scalar(query)


async def upsert_exercises(db: AsyncSession, rows: list[dict[str, Any]]) -> None:
    """Add new exercises and update known ones, so that loading the file twice is safe."""
    stmt = insert(Exercise).values(rows)
    changed = {k: stmt.excluded[k] for k in rows[0] if k != "id"}
    await db.execute(stmt.on_conflict_do_update(index_elements=["id"], set_=changed | {"updated_at": func.now()}))


async def hide_exercises_except(db: AsyncSession, ids: list[str]) -> None:
    """Hide, not delete: old plans still use these exercises."""
    await db.execute(update(Exercise).where(Exercise.id.not_in(ids), Exercise.active).values(active=False))


async def add_placeholder(db: AsyncSession, exercise_id: str, lang: VideoLang, key: str) -> bool:
    """Whether it is new: an exercise that already has a video in this language keeps it."""
    query = (
        insert(Video)
        .values(
            id=uuid.uuid4(),
            exercise_id=exercise_id,
            lang=lang,
            storage_key=key,
            duration_s=4,
            status=VideoStatus.approved,
            approved_at=datetime.now(UTC),
        )
        .on_conflict_do_nothing(index_elements=["exercise_id", "lang"])
        .returning(Video.id)
    )
    return await db.scalar(query) is not None
