"""The database queries of the assistant: the chats, what the AI cost, and the facts for its two short texts."""

import uuid
from collections.abc import Sequence
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Row, delete, distinct, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import FamilyMember, Role, User
from app.modules.assistant.models import AiPurpose, AiUsage, Chat, ChatMessage, Speaker
from app.modules.children.models import Child
from app.modules.plans.models import ItemKind, Plan, PlanItem, PlanReason
from app.modules.today.models import Feeling, PausedDay, TaskDone

# ---------------------------------------------------------------- ai.py


async def spent_since(db: AsyncSession, since: datetime) -> Decimal:
    """What all AI calls together cost since then, in US dollars."""
    query = select(func.coalesce(func.sum(AiUsage.cost_usd), 0)).where(AiUsage.created_at >= since)
    return Decimal(await db.scalar(query) or 0)


# ---------------------------------------------------------------- service.py: the chat


async def chat_of(db: AsyncSession, child_id: uuid.UUID, user_id: uuid.UUID) -> Chat | None:
    """This person's newest chat about the child."""
    query = select(Chat).where(Chat.child_id == child_id, Chat.user_id == user_id).order_by(Chat.created_at.desc())
    return await db.scalar(query)


async def keep_chat(db: AsyncSession, chat_id: uuid.UUID) -> bool:
    """False: it was deleted meanwhile. True: it cannot be deleted until the commit."""
    query = select(Chat.id).where(Chat.id == chat_id).with_for_update(read=True, key_share=True)
    return await db.scalar(query) is not None


async def questions_since(db: AsyncSession, family_id: uuid.UUID, since: datetime) -> int:
    """The family's questions that went to the AI. A therapist's question is stored without a family."""
    query = select(func.count()).where(
        AiUsage.family_id == family_id, AiUsage.purpose == AiPurpose.chat, AiUsage.created_at >= since
    )
    return await db.scalar(query) or 0


async def last_messages(db: AsyncSession, chat_id: uuid.UUID, limit: int) -> list[ChatMessage]:
    """The newest messages of this chat, the oldest of them first."""
    query = (
        select(ChatMessage)
        .where(ChatMessage.chat_id == chat_id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.speaker.desc())  # as in messages_of, turned round
        .limit(limit)
    )
    return list(await db.scalars(query))[::-1]


async def newest_plan(db: AsyncSession, child_id: uuid.UUID) -> Plan | None:
    """From any round, quick or full."""
    query = select(Plan).where(Plan.child_id == child_id).order_by(Plan.created_at.desc()).limit(1)
    return await db.scalar(query)


async def tasks_done_since(db: AsyncSession, child_id: uuid.UUID, day: date) -> int:
    """How many exercises and games were marked done, this day included."""
    query = select(func.count()).where(TaskDone.child_id == child_id, TaskDone.done_on >= day)
    return await db.scalar(query) or 0


async def messages_of(db: AsyncSession, child_id: uuid.UUID, user_id: uuid.UUID) -> list[ChatMessage]:
    """Everything in this person's chat about the child, oldest first."""
    query = (
        select(ChatMessage)
        .join(Chat, Chat.id == ChatMessage.chat_id)
        .where(Chat.child_id == child_id, Chat.user_id == user_id)
        # A question and its answer can have the same time: "adult" stands before "assistant" in the alphabet.
        .order_by(ChatMessage.created_at, ChatMessage.speaker)
    )
    return list(await db.scalars(query))


async def remove_chats(db: AsyncSession, child_id: uuid.UUID, user_id: uuid.UUID) -> None:
    """This person's chat about the child, with its messages."""
    await db.execute(delete(Chat).where(Chat.child_id == child_id, Chat.user_id == user_id))  # messages cascade


async def chats_about(
    db: AsyncSession, child_id: uuid.UUID, only_user: uuid.UUID | None
) -> Sequence[Row[uuid.UUID, str | None, int, datetime]]:
    """Who, their name, how many messages and the time of the last one, newest first. With `only_user`: only that
    person's chat."""
    last = func.max(ChatMessage.created_at)
    query = (
        select(Chat.user_id, User.name, func.count(ChatMessage.id), last)
        .join(User, User.id == Chat.user_id)
        .join(ChatMessage, ChatMessage.chat_id == Chat.id)
        .where(Chat.child_id == child_id)
        .group_by(Chat.user_id, User.name)
        .order_by(last.desc())
    )
    if only_user is not None:
        query = query.where(Chat.user_id == only_user)
    return (await db.execute(query)).all()


async def family_messages(
    db: AsyncSession, child_id: uuid.UUID
) -> Sequence[Row[Speaker, list[str] | None, bool, datetime]]:
    """Speaker, topics, emergency and time of each message, never the text. Without the therapists' own chats (A9.9)."""
    query = (
        select(ChatMessage.speaker, ChatMessage.topics, ChatMessage.emergency, ChatMessage.created_at)
        .join(Chat, Chat.id == ChatMessage.chat_id)
        .join(User, User.id == Chat.user_id)
        .where(Chat.child_id == child_id, User.role != Role.therapist)
    )
    return (await db.execute(query)).all()


async def family_names(db: AsyncSession, family_id: uuid.UUID, child_id: uuid.UUID) -> tuple[list[str], list[str]]:
    """The names of the family's adults (owner and helpers) who entered one, and of its other children."""
    adults = (
        select(User.name)
        .join(FamilyMember, FamilyMember.user_id == User.id)
        .where(FamilyMember.family_id == family_id, User.name.is_not(None))
    )
    children = select(Child.name).where(Child.family_id == family_id, Child.id != child_id)
    return [n for n in await db.scalars(adults) if n], list(await db.scalars(children))


# ---------------------------------------------------------------- summaries.py: the facts


async def done_since(db: AsyncSession, child_id: uuid.UUID, day: date) -> Sequence[Row[date, ItemKind, Feeling | None]]:
    """The day, the kind (exercise or game) and how it felt, for every task marked done, this day included."""
    query = (
        select(TaskDone.done_on, PlanItem.kind, TaskDone.feeling)
        .join(PlanItem, PlanItem.id == TaskDone.plan_item_id)
        .where(TaskDone.child_id == child_id, TaskDone.done_on >= day)
    )
    return (await db.execute(query)).all()


async def days_paused_since(db: AsyncSession, plan_id: uuid.UUID, day: date) -> int:
    """How many days of this plan were paused, this day included."""
    query = select(func.count()).where(PausedDay.plan_id == plan_id, PausedDay.paused_on >= day)
    return await db.scalar(query) or 0


async def goals_of(db: AsyncSession, plan_id: uuid.UUID) -> list[str]:
    """The goal of every reason, in the plan's order; a goal with two reasons comes twice."""
    query = select(PlanReason.goal).where(PlanReason.plan_id == plan_id).order_by(PlanReason.position)
    return list(await db.scalars(query))


async def exercise_count(db: AsyncSession, plan_id: uuid.UUID) -> int:
    """How many different exercises the plan has."""
    query = select(func.count(distinct(PlanItem.ref))).where(
        PlanItem.plan_id == plan_id, PlanItem.kind == ItemKind.exercise
    )
    return await db.scalar(query) or 0
