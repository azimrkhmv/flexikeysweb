"""The addresses of the plan: the whole plan, and today's part of it. The rules are in service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.auth.session import CurrentUser
from app.modules.plans import service
from app.modules.plans.schemas import PlanOut, TodayOut

router = APIRouter(prefix="/children", tags=["plans"])


@router.get("/{child_id}/plan")
async def current_plan(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> PlanOut:
    """The child's current (newest) 4-week plan, every day, and the reasons behind it. On Free: the first week."""
    return await service.current_plan(db, user, child_id)


@router.get("/{child_id}/today")
async def today(child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> TodayOut:
    """Today's exercises and games (Tashkent date), after paused days moved the plan. On a paused day: paused, and
    nothing to do. 404 no_task_today before the plan starts or after it ends; 403 pro_only past Free's first week."""
    return await service.today(db, user, child_id)
