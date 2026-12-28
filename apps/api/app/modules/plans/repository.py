"""The database queries of the plans."""

import uuid
from collections.abc import Sequence
from datetime import date, datetime, timedelta

from sqlalchemy import Row, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.children.models import Child
from app.modules.intake.models import IntakeRound
from app.modules.plans.models import FixedLevel, ItemKind, Plan, PlanItem, PlanReason
from app.modules.play.models import SkillLevel
from app.modules.today.models import Feeling, PausedDay, TaskDone
from app.modules.videos.models import Exercise, Video, VideoLang, servable


async def approved_langs(db: AsyncSession) -> Sequence[Row[str, VideoLang]]:
    """Exercise and language of every video a family may see."""
    query = select(Video.exercise_id, Video.lang).where(servable())  # product rule 3
    return (await db.execute(query)).all()


async def active_exercises(db: AsyncSession) -> list[Exercise]:
    """Only the exercises that a new plan may use."""
    query = select(Exercise).where(Exercise.active)
    return list(await db.scalars(query))


async def exercise_titles(db: AsyncSession) -> Sequence[Row[str, dict[str, str]]]:
    """The id and the title in every language, also of hidden exercises."""
    query = select(Exercise.id, Exercise.title)
    return (await db.execute(query)).all()


async def newest_plan(db: AsyncSession, child_id: uuid.UUID) -> Plan | None:
    """The current one; the older plans are the child's history."""
    query = select(Plan).where(Plan.child_id == child_id).order_by(Plan.created_at.desc()).limit(1)
    return await db.scalar(query)


async def next_created_at(db: AsyncSession, child_id: uuid.UUID) -> datetime:
    """Now, but always after the child's newest plan. now() is the start of the transaction: one that waited for another
    plan would otherwise save an older time than that plan, and its own plan would never be the current one."""
    after_the_newest = func.max(Plan.created_at) + timedelta(microseconds=1)  # NULL without a plan; greatest skips it
    query = select(func.greatest(func.now(), after_the_newest)).where(Plan.child_id == child_id)
    created_at: datetime = (await db.scalars(query)).one()
    return created_at


# ---------------------------------------------------------------- levels


async def exercise_items(db: AsyncSession, plan_id: uuid.UUID) -> Sequence[Row[str, int | None]]:
    """Exercise and level of every exercise in the plan, in the order of the days."""
    query = (
        select(PlanItem.ref, PlanItem.level)
        .where(PlanItem.plan_id == plan_id, PlanItem.kind == ItemKind.exercise)
        .order_by(PlanItem.day, PlanItem.position)
    )
    return (await db.execute(query)).all()


async def feelings(db: AsyncSession, plan_id: uuid.UUID) -> Sequence[Row[str, Feeling | None]]:
    """What was done in this plan and how it went, oldest first: the level counts ratings in a row."""
    query = (
        select(PlanItem.ref, TaskDone.feeling)
        .join(PlanItem, TaskDone.plan_item_id == PlanItem.id)
        .where(PlanItem.plan_id == plan_id)
        .order_by(TaskDone.created_at)
    )
    return (await db.execute(query)).all()


async def fixed_levels(db: AsyncSession, child_id: uuid.UUID) -> Sequence[Row[str, int]]:
    """The exercises whose level a therapist fixed for this child."""
    query = select(FixedLevel.exercise_id, FixedLevel.level).where(FixedLevel.child_id == child_id)
    return (await db.execute(query)).all()


# ---------------------------------------------------------------- the days


async def paused_on(db: AsyncSession, plan_id: uuid.UUID) -> list[date]:
    """The paused days of this plan, the first one first."""
    query = select(PausedDay.paused_on).where(PausedDay.plan_id == plan_id).order_by("paused_on")
    return list(await db.scalars(query))


async def items_of(db: AsyncSession, plan_id: uuid.UUID, only: int | None) -> list[PlanItem]:
    """The whole plan, or `only` one day of it."""
    query = select(PlanItem).where(PlanItem.plan_id == plan_id).order_by(PlanItem.day, PlanItem.position)
    if only is not None:
        query = query.where(PlanItem.day == only)
    return list(await db.scalars(query))


async def exercise_info(db: AsyncSession, ids: set[str]) -> Sequence[Row[str, dict[str, str], str | None]]:
    """Id, title and tool, also of an exercise that was hidden after the plan was made."""
    query = select(Exercise.id, Exercise.title, Exercise.tool).where(Exercise.id.in_(ids))
    return (await db.execute(query)).all()


async def done_marks(db: AsyncSession, item_ids: set[uuid.UUID]) -> Sequence[Row[uuid.UUID, uuid.UUID, Feeling | None]]:
    """The plan item, the id of its done mark and how it went; nothing for an item that is not done."""
    query = select(TaskDone.plan_item_id, TaskDone.id, TaskDone.feeling).where(TaskDone.plan_item_id.in_(item_ids))
    return (await db.execute(query)).all()


async def games_of(db: AsyncSession, plan_id: uuid.UUID) -> list[PlanItem]:
    """Every game of the plan, in the order of the days."""
    query = (
        select(PlanItem)
        .where(PlanItem.plan_id == plan_id, PlanItem.kind == ItemKind.game)
        .order_by(PlanItem.day, PlanItem.position)
    )
    return list(await db.scalars(query))


async def skill_levels(db: AsyncSession, child_id: uuid.UUID) -> list[SkillLevel]:
    """What the child's games showed about each area (play)."""
    return list(await db.scalars(select(SkillLevel).where(SkillLevel.child_id == child_id)))


async def reasons_of(db: AsyncSession, plan_id: uuid.UUID) -> list[PlanReason]:
    """Why each exercise and game is in the plan, in the order the engine gave them."""
    query = select(PlanReason).where(PlanReason.plan_id == plan_id).order_by(PlanReason.position)
    return list(await db.scalars(query))


# ---------------------------------------------------------------- refine.py


async def is_started(db: AsyncSession, plan_id: uuid.UUID) -> bool:
    """Something in the plan is done, or a day is paused."""
    done = select(TaskDone.id).join(PlanItem, TaskDone.plan_item_id == PlanItem.id).where(PlanItem.plan_id == plan_id)
    paused = select(PausedDay.id).where(PausedDay.plan_id == plan_id)
    return bool(await db.scalar(done.limit(1)) or await db.scalar(paused.limit(1)))


async def lock_child(db: AsyncSession, child_id: uuid.UUID) -> Child | None:
    """A done mark and a new plan point at the child: saving one waits until the transaction ends."""
    query = select(Child).where(Child.id == child_id).with_for_update()
    return await db.scalar(query)


async def lock_round(db: AsyncSession, round_id: uuid.UUID | None) -> None:
    """An answer of the round that is being saved comes first: the new plan is made with it (B220)."""
    await db.execute(select(IntakeRound.id).where(IntakeRound.id == round_id).with_for_update(key_share=True))


async def lock_plan(db: AsyncSession, plan_id: uuid.UUID) -> None:
    """A paused day points at the plan: saving one waits until the transaction ends."""
    await db.execute(select(Plan.id).where(Plan.id == plan_id).with_for_update())
