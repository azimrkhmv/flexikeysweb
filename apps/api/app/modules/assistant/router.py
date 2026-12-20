"""The addresses of the assistant (A9, spec §12): the chat about one child, the therapist's summary of it, and the two
short texts. The rules are in service.py (the chat) and summaries.py (the texts)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.redis import get_redis
from app.modules.accounts.models import Lang
from app.modules.assistant import service, summaries
from app.modules.assistant.ai import Ai, get_ai
from app.modules.assistant.schemas import (
    Answer,
    ChatOut,
    ChatSummary,
    MessageOut,
    PlanExplanation,
    Question,
    WeekSummary,
)
from app.modules.auth.session import CurrentUser

router = APIRouter(tags=["assistant"])
therapist_router = APIRouter(prefix="/therapist", tags=["assistant"])
summaries_router = APIRouter(tags=["assistant"])


@router.post("/children/{child_id}/assistant/messages")
async def ask(
    child_id: uuid.UUID,
    body: Question,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    ai: Annotated[Ai, Depends(get_ai)],
) -> Answer:
    """Emergency words (A9.3) get the fixed 103 answer first, before any limit or AI. 429 daily_limit when a Free family
    used today's messages; 503 ai_unavailable when the AI does not answer. An answer that mentions a movement the
    child must avoid is replaced by a fixed safe answer. The answer is in the language of the question (B93); `lang`,
    the screen's language, is used when the question's words do not tell."""
    return await service.ask(db, ai, user, child_id, body)


# ---------------------------------------------------------------- A9.4: the chat, deleting it, the therapist's summary


@router.get("/children/{child_id}/assistant/messages")
async def my_chat(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[MessageOut]:
    """This person's chat about the child, oldest first. Kept until they (or the family's owner) delete it."""
    return await service.my_chat(db, user, child_id)


@router.delete("/children/{child_id}/assistant/messages", status_code=204)
async def delete_my_chat(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """Deleted at once, for good."""
    await service.delete_my_chat(db, user, child_id)
    return Response(status_code=204)


@router.get("/children/{child_id}/chats")
async def chats(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[ChatOut]:
    """B41, "Everything we store": every adult's chat about the child for the family's owner (a helper sees only their
    own), newest first: who, how many messages and when. Never the words."""
    return await service.chats(db, user, child_id)


@router.delete("/children/{child_id}/chats/{user_id}", status_code=204)
async def delete_chat(
    child_id: uuid.UUID, user_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """The family's owner deletes any adult's chat about the child ("Everything we store")."""
    await service.delete_chat(db, user, child_id, user_id)
    return Response(status_code=204)


@therapist_router.get("/children/{child_id}/assistant-summary")
async def summary(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ChatSummary:
    """What the family asked the assistant about this child: topics and warnings only, never the chat (spec §12).
    Therapists' own chats about the child are not part of it (A9.9)."""
    return await service.summary(db, user, child_id)


# ---------------------------------------------------------------- A9.5: the two short texts


@summaries_router.get("/children/{child_id}/weekly-summary")
async def weekly_summary(
    child_id: uuid.UUID,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    redis: Annotated[Redis, Depends(get_redis)],
    ai: Annotated[Ai, Depends(get_ai)],
    lang: Lang = Lang.uz,
) -> WeekSummary:
    """The last 7 days (Tashkent), in two sentences. Free and Pro. 404 no_plan before the first plan."""
    return await summaries.weekly_summary(db, redis, ai, user, child_id, lang)


@summaries_router.get("/children/{child_id}/plan-explanation")
async def plan_explanation(
    child_id: uuid.UUID,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    redis: Annotated[Redis, Depends(get_redis)],
    ai: Annotated[Ai, Depends(get_ai)],
    lang: Lang = Lang.uz,
) -> PlanExplanation:
    """Why the current plan is what it is, in two sentences. 404 no_plan before the first plan."""
    return await summaries.plan_explanation(db, redis, ai, user, child_id, lang)
