"""The database queries of the clips and the therapists' replies."""

import uuid
from collections.abc import Sequence

from sqlalchemy import Row, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import User
from app.modules.clips.models import Clip, ClipKind, ClipReply


async def clips_of(db: AsyncSession, child_id: uuid.UUID) -> list[Clip]:
    """Both kinds, oldest first."""
    query = select(Clip).where(Clip.child_id == child_id).order_by(Clip.created_at)
    return list(await db.scalars(query))


async def replies_to(db: AsyncSession, clip_ids: list[uuid.UUID]) -> Sequence[Row[ClipReply, str | None]]:
    """With the therapist's name, oldest first; a reply stays when the therapist's account is gone."""
    query = (
        select(ClipReply, User.name)
        .outerjoin(User, User.id == ClipReply.therapist_id)
        .where(ClipReply.clip_id.in_(clip_ids))
        .order_by(ClipReply.created_at)
    )
    return (await db.execute(query)).all()


async def clip_of_file(db: AsyncSession, child_id: uuid.UUID, storage_key: str) -> Clip | None:
    """The first one: before B191 a file could get two clips."""
    query = select(Clip).where(Clip.child_id == child_id, Clip.storage_key == storage_key).order_by(Clip.created_at)
    return await db.scalar(query.limit(1))


async def clip_count(db: AsyncSession, child_id: uuid.UUID, kind: ClipKind) -> int:
    """For the limit of clips per child and kind."""
    query = select(func.count()).select_from(Clip).where(Clip.child_id == child_id, Clip.kind == kind)
    return await db.scalar(query) or 0
