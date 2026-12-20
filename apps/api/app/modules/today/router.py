"""The addresses of daily use (spec §8, §10): done marks, a paused day, the daily question, videos for offline use. The
rules are in service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.models import Lang
from app.modules.auth.session import CurrentUser
from app.modules.today import service
from app.modules.today.schemas import (
    DailyIn,
    DailyOut,
    DoneIn,
    DoneOut,
    FeelingIn,
    GameDoneIn,
    GameDoneOut,
    OfflineVideo,
)

router = APIRouter(prefix="/children", tags=["today"])


@router.post("/{child_id}/done", status_code=201)
async def mark_done(
    child_id: uuid.UUID,
    body: DoneIn,
    response: Response,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> DoneOut:
    """One tap: this exercise of that day of the current plan is done. Twice = once (200 with the first record).
    404 when the plan has no such exercise that day; 409 not_yet for a day still to come."""
    answer, created = await service.mark_done(db, user, child_id, body)
    if not created:
        response.status_code = 200
    return answer


@router.post("/{child_id}/done-games", status_code=201)
async def mark_game_done(
    child_id: uuid.UUID,
    body: GameDoneIn,
    response: Response,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> GameDoneOut:
    """B128: a game of a plan day was played to its end from the day page. Twice = once (200 with the first
    record). 404 when that day has no such game; 409 not_yet for a day still to come (the parent may still try it).
    Only the tick: the game's tries are saved as in any other play."""
    answer, created = await service.mark_game_done(db, user, child_id, body)
    if not created:
        response.status_code = 200
    return answer


@router.patch("/{child_id}/done/{done_id}")
async def rate_done(
    child_id: uuid.UUID,
    done_id: uuid.UUID,
    body: FeelingIn,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> DoneOut:
    """The optional easy / ok / hard after Done; can be changed. Two "hard" in a row lower the exercise's level, two
    "easy" raise it, unless a therapist fixed it."""
    return await service.rate_done(db, user, child_id, done_id, body)


@router.post("/{child_id}/pause", status_code=204)
async def pause_today(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """Pause today (Tashkent date): nothing to do, not missed; the rest of the plan moves one day later. Twice = once.
    404 no_task_today before the plan starts or after it ends."""
    await service.pause_today(db, user, child_id)


@router.delete("/{child_id}/pause", status_code=204)
async def resume_today(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """Undo today's pause. Nothing happens when today is not paused."""
    await service.resume_today(db, user, child_id)


# ---------------------------------------------------------------- the daily question (spec §10)


@router.get("/{child_id}/daily")
async def todays_question(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> DailyOut:
    """Today's question, and the answer if already given."""
    return await service.todays_question(db, user, child_id)


@router.put("/{child_id}/daily", status_code=204)
async def answer_question(
    child_id: uuid.UUID, body: DailyIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """Answer today's question; can be changed today. The answer updates the child's profile: the next question
    round (every 3 months) starts from it. 409 not_todays_question, 422 invalid_answer."""
    await service.answer_question(db, user, child_id, body)


# ---------------------------------------------------------------- videos for offline use (spec §8)


@router.get("/{child_id}/videos")
async def offline_videos(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)], lang: Lang | None = None
) -> list[OfflineVideo]:
    """The approved videos of today and the next 6 plan days, with links that work for 7 days, so the website and the
    app can download them on Wi-Fi and play them offline (spec §8). Only physio-approved files (product rule 3).
    `lang` defaults to the child's language. Pro only, unless Free includes it (A7.2)."""
    return await service.offline_videos(db, user, child_id, lang)
