"""Child play, for the progress panel: the open tiers, and whether speed is open for a child."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.play import skill
from app.modules.play.models import AccessProfile, AreaTier, Try


async def tier_tops(db: AsyncSession, child_id: uuid.UUID) -> dict[str, int]:
    """The highest open tier of each area; an area without a row has Seed (1) open."""
    rows = await db.scalars(select(AreaTier).where(AreaTier.child_id == child_id))
    return {a: 1 for a in skill.AREAS} | {r.area.value: r.top_tier for r in rows}


async def speed_is_open(db: AsyncSession, child_id: uuid.UUID) -> bool:
    """Speed for this child now (games spec §7.1): their access settings and their latest 30 tries."""
    access = await db.get(AccessProfile, child_id)
    recent = await db.scalars(
        select(Try.access_event).where(Try.child_id == child_id).order_by(Try.ts.desc()).limit(skill.SPEED_TRIES)
    )
    settings = (
        {"input_mode": access.input_mode.value, "repeat_lock": access.repeat_lock, "release_ok": access.release_ok}
        if access
        else None
    )
    return skill.speed_open(settings, list(recent))
