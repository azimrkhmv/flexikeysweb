"""The database queries of daily use."""

import uuid
from collections.abc import Sequence
from datetime import date, datetime
from typing import Any

from sqlalchemy import Row, delete, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.plans.models import ItemKind, PlanItem
from app.modules.today.models import DailyAnswer, DailyQuestion, PausedDay, TaskDone
from app.modules.videos.models import Video, VideoLang, servable


async def answers_since(db: AsyncSession, child_id: uuid.UUID, since: datetime) -> Sequence[Row[str | None, Any]]:
    """The intake question and the value of each answer that changes one, the oldest day first."""
    query = (
        select(DailyQuestion.updates, DailyAnswer.value)
        .join(DailyQuestion, DailyAnswer.question_id == DailyQuestion.id)
        .where(DailyAnswer.child_id == child_id, DailyAnswer.updated_at > since, DailyQuestion.updates.is_not(None))
        .order_by(DailyAnswer.asked_on)
    )
    return (await db.execute(query)).all()


async def add_done(db: AsyncSession, child_id: uuid.UUID, item_id: uuid.UUID, day: date, user_id: uuid.UUID) -> bool:
    """Whether it is new: a second tap keeps the first record. `plans.refine` locks the child and the plan and counts
    on this insert to wait."""
    query = (
        insert(TaskDone)
        .values(id=uuid.uuid4(), child_id=child_id, plan_item_id=item_id, done_on=day, done_by=user_id)
        .on_conflict_do_nothing(index_elements=[TaskDone.plan_item_id])
        .returning(TaskDone.id)
    )
    return await db.scalar(query) is not None


async def done_of(db: AsyncSession, item_id: uuid.UUID) -> TaskDone:
    """The one done mark of this plan item; it must exist."""
    query = select(TaskDone).where(TaskDone.plan_item_id == item_id)
    return (await db.scalars(query)).one()


async def exercise_item(db: AsyncSession, plan_id: uuid.UUID, day: int, exercise_id: str) -> PlanItem | None:
    """None when the plan does not have this exercise on that day."""
    query = select(PlanItem).where(
        PlanItem.plan_id == plan_id,
        PlanItem.day == day,
        PlanItem.kind == ItemKind.exercise,
        PlanItem.ref == exercise_id,
    )
    return await db.scalar(query)


async def game_items(db: AsyncSession, plan_id: uuid.UUID, day: int) -> list[PlanItem]:
    """In the order of the day page, because a game is named by its place."""
    query = (
        select(PlanItem)
        .where(PlanItem.plan_id == plan_id, PlanItem.day == day, PlanItem.kind == ItemKind.game)
        .order_by(PlanItem.position)
    )
    return list(await db.scalars(query))


async def done_with_item(
    db: AsyncSession, done_id: uuid.UUID, child_id: uuid.UUID, plan_id: uuid.UUID
) -> Row[TaskDone, PlanItem] | None:
    """Only an exercise of this child's plan."""
    query = (
        select(TaskDone, PlanItem)
        .join(PlanItem, TaskDone.plan_item_id == PlanItem.id)
        .where(
            TaskDone.id == done_id,
            TaskDone.child_id == child_id,  # product rule 6
            PlanItem.plan_id == plan_id,
            PlanItem.kind == ItemKind.exercise,  # a game's tick has no easy / hard (B128)
        )
    )
    return (await db.execute(query)).one_or_none()


async def add_pause(db: AsyncSession, plan_id: uuid.UUID, day: date, user_id: uuid.UUID) -> None:
    """Nothing happens when the day is already paused."""
    query = (
        insert(PausedDay)
        .values(id=uuid.uuid4(), plan_id=plan_id, paused_on=day, paused_by=user_id)
        .on_conflict_do_nothing(index_elements=[PausedDay.plan_id, PausedDay.paused_on])
    )
    await db.execute(query)


async def remove_pause(db: AsyncSession, plan_id: uuid.UUID, day: date) -> None:
    """Nothing happens when the day is not paused."""
    await db.execute(delete(PausedDay).where(PausedDay.plan_id == plan_id, PausedDay.paused_on == day))


# ---------------------------------------------------------------- the daily question (spec §10)


async def active_questions(db: AsyncSession) -> list[DailyQuestion]:
    """The questions of the list today, in no fixed order."""
    query = select(DailyQuestion).where(DailyQuestion.active)
    return list(await db.scalars(query))


async def answer_on(db: AsyncSession, child_id: uuid.UUID, day: date) -> Any:
    """The value of that day's answer; None when there is none."""
    query = select(DailyAnswer.value).where(DailyAnswer.child_id == child_id, DailyAnswer.asked_on == day)
    return await db.scalar(query)


async def upsert_answer(
    db: AsyncSession, child_id: uuid.UUID, question_id: str, day: date, value: int, user_id: uuid.UUID
) -> None:
    """One answer a day for each child: a second one takes the place of the first."""
    stmt = insert(DailyAnswer).values(
        id=uuid.uuid4(), child_id=child_id, question_id=question_id, asked_on=day, value=value, answered_by=user_id
    )
    await db.execute(
        stmt.on_conflict_do_update(
            index_elements=[DailyAnswer.child_id, DailyAnswer.asked_on],
            set_={"value": value, "answered_by": user_id, "updated_at": func.now()},
        )
    )


# ---------------------------------------------------------------- videos for offline use (spec §8)


async def upcoming_videos(db: AsyncSession, plan_id: uuid.UUID, days: list[int], lang: VideoLang) -> list[Video]:
    """The videos a family may get for the exercises of these plan days."""
    exercises = select(PlanItem.ref).where(
        PlanItem.plan_id == plan_id, PlanItem.kind == ItemKind.exercise, PlanItem.day.in_(days)
    )
    query = (
        select(Video)
        .where(Video.exercise_id.in_(exercises), Video.lang == lang, servable())  # product rule 3
        .order_by(Video.exercise_id)
    )
    return list(await db.scalars(query))


# ---------------------------------------------------------------- server command


async def upsert_questions(db: AsyncSession, rows: list[dict[str, Any]]) -> None:
    """Add new questions and update known ones, so that loading the file twice is safe."""
    stmt = insert(DailyQuestion).values(rows)
    changed = {k: stmt.excluded[k] for k in ("text", "options", "updates", "active")}
    await db.execute(stmt.on_conflict_do_update(index_elements=["id"], set_=changed | {"updated_at": func.now()}))


async def hide_questions_except(db: AsyncSession, ids: list[str]) -> None:
    """Hide, not delete: old answers still name these questions."""
    await db.execute(
        update(DailyQuestion).where(DailyQuestion.id.not_in(ids), DailyQuestion.active).values(active=False)
    )
