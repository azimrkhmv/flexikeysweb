"""Plans (spec §7, §13): made by the engine from a finished question round, stored with their reasons."""

import uuid
from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import AppError
from app.core.schemas import ApiModel
from app.core.time import TASHKENT
from app.modules.auth.session import CurrentUser
from app.modules.plans.models import PlanReason
from app.modules.plans.schemas import DayOut, ReasonOut, TodayOut
from app.modules.plans.service import (
    current_plan_of,
    free_days,
    paused_dates,
    plan_day_today,
    plan_days,
    require_plan_day,
)

router = APIRouter(prefix="/children", tags=["plans"])


class PlanOut(ApiModel):
    id: uuid.UUID
    start_date: date
    engine_version: str
    exercises_allowed: bool
    quick: bool  # B103: a first plan from the quick start; finishing the full questionnaire makes a new one
    days: list[DayOut]
    reasons: list[ReasonOut]
    paused: list[date]  # the paused days; with `days` and their `done` marks this is the week view
    free_days: int | None  # on Free only the first free_days days are in `days` (A7.2); None on Pro


@router.get("/{child_id}/plan")
async def current_plan(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> PlanOut:
    """The child's current (newest) 4-week plan, every day, and the reasons behind it. On Free: the first week."""
    plan = await current_plan_of(db, user, child_id)
    limit = await free_days(db, child_id)
    reasons = await db.scalars(select(PlanReason).where(PlanReason.plan_id == plan.id).order_by(PlanReason.position))
    return PlanOut(
        id=plan.id,
        start_date=plan.start_date,
        engine_version=plan.engine_version,
        exercises_allowed=plan.exercises_allowed,
        quick=bool(plan.quick),
        days=[d for d in await plan_days(db, plan) if limit is None or d.day < limit],
        reasons=[ReasonOut(slot=r.slot, goal=r.goal, ref=r.ref, level=r.level, source=r.source) for r in reasons],
        paused=await paused_dates(db, plan),
        free_days=limit,
    )


@router.get("/{child_id}/today")
async def today(child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> TodayOut:
    """Today's exercises and games (Tashkent date), after paused days moved the plan. On a paused day: paused, and
    nothing to do. 404 no_task_today before the plan starts or after it ends; 403 pro_only past Free's first week."""
    plan = await current_plan_of(db, user, child_id)
    day, paused = await plan_day_today(db, plan)
    if day is None:
        raise AppError(404, "no_task_today")
    await require_plan_day(db, child_id, day)
    if paused:
        return TodayOut(day=day, date=datetime.now(TASHKENT).date(), exercises=[], games=[], paused=True)
    return TodayOut(**(await plan_days(db, plan, only=day))[0].model_dump(), paused=False)
