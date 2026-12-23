"""The database queries of the intake rounds and their answers."""

import uuid
from collections.abc import Sequence
from datetime import datetime
from typing import Any

from sqlalchemy import Row, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.intake.models import IntakeAnswer, IntakeRound
from app.modules.plans.models import Plan


async def round_of(db: AsyncSession, child_id: uuid.UUID, number: int) -> IntakeRound | None:
    """This child's round with this number."""
    query = select(IntakeRound).where(IntakeRound.child_id == child_id, IntakeRound.number == number)
    return await db.scalar(query)


async def lock_round(db: AsyncSession, child_id: uuid.UUID, number: int) -> IntakeRound | None:
    """The same round; a second request that also locks it waits until the transaction ends."""
    query = select(IntakeRound).where(IntakeRound.child_id == child_id, IntakeRound.number == number)
    # NO KEY UPDATE: a plan that points at this round can still be saved meanwhile (plans/refine.py)
    query = query.with_for_update(key_share=True)
    return await db.scalar(query)


async def answers_of(db: AsyncSession, round_id: uuid.UUID) -> Sequence[Row[str, Any, str | None]]:
    """Question id, the plain value and the encrypted one, as they are stored."""
    query = select(IntakeAnswer.question_id, IntakeAnswer.value, IntakeAnswer.secret).where(
        IntakeAnswer.round_id == round_id
    )
    return (await db.execute(query)).all()


async def upsert_answer(
    db: AsyncSession, round_id: uuid.UUID, question_id: str, value: Any, secret: str | None, user_id: uuid.UUID
) -> None:
    """One answer per question: a second one takes the place of the first."""
    stmt = insert(IntakeAnswer).values(
        id=uuid.uuid4(),
        round_id=round_id,
        question_id=question_id,
        value=value,
        secret=secret,
        answered_by=user_id,
        updated_at=func.clock_timestamp(),  # not now(): a save that had to wait is later than the plan it waited for
    )
    await db.execute(
        stmt.on_conflict_do_update(
            constraint="uq_intake_answers_round_id",
            set_={
                "value": stmt.excluded.value,
                "secret": stmt.excluded.secret,
                "answered_by": user_id,
                "updated_at": stmt.excluded.updated_at,
            },
        )
    )


async def rounds_of(db: AsyncSession, child_id: uuid.UUID) -> list[IntakeRound]:
    """Oldest first."""
    query = select(IntakeRound).where(IntakeRound.child_id == child_id).order_by(IntakeRound.number)
    return list(await db.scalars(query))


async def lock_rounds(db: AsyncSession, child_id: uuid.UUID) -> list[IntakeRound]:
    """Every round of the child. Until the commit nobody can add an answer to one of them."""
    query = select(IntakeRound).where(IntakeRound.child_id == child_id).order_by(IntakeRound.number)
    return list(await db.scalars(query.with_for_update()))


async def has_full_plan(db: AsyncSession, round_id: uuid.UUID) -> bool:
    """This finished round already has its plan (a quick plan made before it was finished is not it)."""
    query = select(Plan.id).where(Plan.round_id == round_id, Plan.quick.is_not(True)).limit(1)
    return await db.scalar(query) is not None


async def newest_plan(db: AsyncSession, child_id: uuid.UUID) -> Plan | None:
    """From any round, quick or full."""
    query = select(Plan).where(Plan.child_id == child_id).order_by(Plan.created_at.desc()).limit(1)
    return await db.scalar(query)


async def last_answer_at(db: AsyncSession, round_id: uuid.UUID) -> datetime | None:
    """When an answer of this round was last saved; None for a round without answers."""
    query = select(func.max(IntakeAnswer.updated_at)).where(IntakeAnswer.round_id == round_id)
    return await db.scalar(query)


async def last_round(db: AsyncSession, child_id: uuid.UUID) -> IntakeRound | None:
    """The one with the highest number, finished or not."""
    query = select(IntakeRound).where(IntakeRound.child_id == child_id).order_by(IntakeRound.number.desc()).limit(1)
    return await db.scalar(query)


async def saved_answers(db: AsyncSession, round_id: uuid.UUID) -> list[IntakeAnswer]:
    """The whole rows, to copy them into the next round."""
    query = select(IntakeAnswer).where(IntakeAnswer.round_id == round_id)
    return list(await db.scalars(query))
