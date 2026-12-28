"""How hard an area's games are, 1 to 10, moved by hand (B239). FlexiKeys finds the level from the child's answers
(skill.py); a parent or a therapist may correct it, and the games go on adjusting from the new level. For adults only:
the child never sees a number (product rule 1)."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.models import User
from app.modules.audit import service as audit
from app.modules.billing.service import require_pro
from app.modules.children.service import get_visible_child
from app.modules.plans.service import mix_coming_days
from app.modules.play import progress, scoring, skill
from app.modules.play.models import LevelSetter, SkillArea
from app.modules.play.schemas import ProgressOut, TherapistProgressOut
from app.modules.therapists.service import get_shared_child


async def _move(db: AsyncSession, child_id: uuid.UUID, area: SkillArea, level: int | None, by: LevelSetter) -> None:
    """θ stays as it is: it is what the child's answers say, and the progress panel is made from it."""
    if area == SkillArea.access:
        raise AppError(404, "not_found")  # a setting, never a skill with a level
    if level is not None:
        await require_pro(db, child_id, free_allows=level <= skill.level_cap(4, pro=False))
    row = await scoring.level_row(db, child_id, area)
    theirs = row.aim_by == LevelSetter.therapist and skill.still_set(row.n_trials, row.aim, row.aim_from)
    if by == LevelSetter.parent and theirs:
        raise AppError(409, "level_by_therapist")  # product rule 4
    row.aim = None if level is None else skill.level_theta(level)
    row.aim_from = None if level is None else row.n_trials
    row.aim_by = None if level is None else by
    await mix_coming_days(db, child_id)


async def set_level(
    db: AsyncSession, user: User, child_id: uuid.UUID, area: SkillArea, level: int | None
) -> ProgressOut:
    """For every member of the family: a helper plays with the child too."""
    await get_visible_child(db, user, child_id)
    await _move(db, child_id, area, level, LevelSetter.parent)
    await db.commit()
    return await progress.get_progress(db, user, child_id)


async def set_therapist_level(
    db: AsyncSession, user: User, child_id: uuid.UUID, area: SkillArea, level: int | None
) -> TherapistProgressOut:
    """A therapist's level stands against a parent's until the child's own answers have taken over."""
    await get_shared_child(db, user, child_id)
    await _move(db, child_id, area, level, LevelSetter.therapist)
    audit.record(db, user.id, "therapist.level_set", child_id, area=area.value, level=level)
    await db.commit()
    return await progress.get_therapist_progress(db, user, child_id)
