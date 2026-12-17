"""The assistant chat (A9.2, spec §12). A family member, or a therapist the child is shared with (A9.9), asks about
one child in their own chat; the AI gets the question, the recent chat, the child's age in years and the child's plan
(B30), never the child's name or birth date. Free families have about 20 messages a day, Pro has no limit; a
therapist's questions are not counted against the family."""

import uuid
from collections import Counter
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Response
from pydantic import Field
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json, encrypt_json
from app.core.db import get_session
from app.core.errors import AppError
from app.core.schemas import ApiModel
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.access import family_role
from app.modules.accounts.models import Lang, MemberRole, Role, User
from app.modules.assistant import research, summaries
from app.modules.assistant.ai import Ai, get_ai, over_budget
from app.modules.assistant.models import AiPurpose, AiUsage, Chat, ChatMessage, Speaker
from app.modules.assistant.safety import (
    EMERGENCY_ANSWER,
    RESTING_ANSWER,
    SAFE_ANSWER,
    answer_lang,
    avoid_words,
    breaks_restriction,
    is_emergency,
    name_pattern,
    names_any,
    topics_of,
)  # fmt: skip
from app.modules.audit import service as audit
from app.modules.auth.session import CurrentUser
from app.modules.billing.service import plan_of
from app.modules.children.models import Child
from app.modules.children.service import get_visible_child, require_owner
from app.modules.plans.ai_plan import condition_words
from app.modules.plans.engine import DAYS
from app.modules.plans.models import Plan
from app.modules.plans.service import free_days, plan_day_today, plan_days
from app.modules.therapists.form import child_limits, latest_parent_answers
from app.modules.therapists.service import get_shared_child
from app.modules.today.models import TaskDone

router = APIRouter(tags=["assistant"])
therapist_router = APIRouter(prefix="/therapist", tags=["assistant"])
summaries_router = summaries.router
RESTRICTED = "restricted"  # the topic of an answer replaced because it touched a restriction (a warning)
HISTORY = 10  # earlier messages the AI sees
LANG_NAME = {
    Lang.uz: "Uzbek (Latin script)",
    Lang.ru: "Russian",
    Lang.en: "English",
}
SYSTEM = (
    "You help {who} in Uzbekistan with a child's home therapy; the child's condition: {condition}. The child is {age} "
    "years old. Answer in {lang}, in short plain sentences. You are not a doctor: never diagnose, never talk about "
    "medicine doses, never contradict a doctor's or therapist's advice, never suggest home massage (not part of "
    "FlexiKeys yet). For a medical question give general "
    "information, then advise seeing a doctor. Call the child 'the child'. The child's doctor or therapist said to "
    "avoid: {avoid}. Never suggest these, not even as an option."
)


class Question(ApiModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: Lang


class Answer(ApiModel):
    answer: str
    emergency: bool  # emergency words: the answer is the fixed 103 message, no AI was asked
    remaining_today: int | None  # messages left today on Free; empty on Pro


def without_child(text: str, child: Child) -> str:
    """The child's name and birth date are replaced before anything is sent to the AI: the name in any case, in Latin
    or Cyrillic letters, alone or with an Uzbek or Russian ending (B92)."""
    text = name_pattern(child.name).sub("the child", text)
    for form in (child.birth_date.isoformat(), child.birth_date.strftime("%d.%m.%Y")):
        text = text.replace(form, "[date]")
    return text


async def asking_about(db: AsyncSession, user: User, child_id: uuid.UUID) -> Child:
    """The child this person may ask about: a family member's child, or a child shared with this therapist now.
    404 for everyone else."""
    if user.role == Role.therapist:
        child, _ = await get_shared_child(db, user, child_id)
        return child
    return await get_visible_child(db, user, child_id)


async def plan_words(db: AsyncSession, child: Child, lang: Lang) -> str:
    """B30: the child's plan for the AI: today's tasks (done or not), how many tasks were finished this week and the
    plan's exercises, the only ones the AI may suggest. On Free, only the days Free includes."""
    plan = await db.scalar(select(Plan).where(Plan.child_id == child.id).order_by(Plan.created_at.desc()).limit(1))
    if plan is None:
        return "The child has no plan yet (the parent has not finished the questions): suggest no exercises."
    limit = await free_days(db, child.id)
    days = [d for d in await plan_days(db, plan) if limit is None or d.day < limit]
    key = lang.value
    day, paused = await plan_day_today(db, plan)
    today = next((d for d in days if d.day == day), None)
    if paused:
        words = ["Today is a rest day in the plan."]
    elif today is None:
        words = ["There is no task in the plan today."]
    else:
        tasks = [
            f"{e.title.get(key) or e.title['en']} ({'done' if e.done else 'not done yet'})" for e in today.exercises
        ]
        tasks += [f"the {g.kind} game, {g.minutes} minutes" for g in today.games]
        words = [f"Today, day {today.day + 1} of {DAYS}, the plan has: {'; '.join(tasks)}."]
    week = datetime.now(TASHKENT).date() - timedelta(days=6)
    finished = await db.scalar(select(func.count()).where(TaskDone.child_id == child.id, TaskDone.done_on >= week))
    words.append(f"In the last 7 days the child finished {finished or 0} tasks.")
    titles = dict.fromkeys(e.title.get(key) or e.title["en"] for d in days for e in d.exercises)
    if not plan.exercises_allowed or not titles:
        words.append("The plan has games only for now: suggest no exercises.")
    else:
        words.append(f"The plan's exercises: {', '.join(titles)}. Suggest no other exercise.")
    return " ".join(words)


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
    child = await asking_about(db, user, child_id)
    lang = answer_lang(body.text, body.lang)
    chat = await db.scalar(
        select(Chat).where(Chat.child_id == child.id, Chat.user_id == user.id).order_by(Chat.created_at.desc())
    )
    if chat is None:
        chat = Chat(child_id=child.id, user_id=user.id)
        db.add(chat)
        await db.flush()

    def store(speaker: Speaker, text: str, emergency: bool = False, topics: list[str] | None = None) -> None:
        db.add(
            ChatMessage(
                chat_id=chat.id, speaker=speaker, text_secret=encrypt_json(text), lang=lang, topics=topics,
                emergency=emergency, created_at=datetime.now(UTC),  # not now(): both messages share one transaction
            )
        )  # fmt: skip

    if is_emergency(body.text):
        store(Speaker.adult, body.text, emergency=True, topics=topics_of(body.text))
        store(Speaker.assistant, EMERGENCY_ANSWER[lang], emergency=True)
        await db.commit()
        return Answer(answer=EMERGENCY_ANSWER[lang], emergency=True, remaining_today=None)

    therapist = user.role == Role.therapist
    pro = (await plan_of(db, child.family_id)).plan == "pro"
    limit = None if therapist or pro else settings.free_ai_messages_per_day
    midnight = datetime.combine(datetime.now(TASHKENT).date(), time(), TASHKENT).astimezone(UTC)
    used = await db.scalar(
        select(func.count()).where(
            AiUsage.family_id == child.family_id, AiUsage.purpose == AiPurpose.chat, AiUsage.created_at >= midnight
        )
    )
    if limit is not None and (used or 0) >= limit:
        raise AppError(429, "daily_limit")

    if await over_budget(db):  # A9.6: fixed words until next month, not counted against the day
        store(Speaker.adult, body.text, topics=topics_of(body.text))
        store(Speaker.assistant, RESTING_ANSWER[lang])
        await db.commit()
        left = None if limit is None else limit - (used or 0)
        return Answer(answer=RESTING_ANSWER[lang], emergency=False, remaining_today=left)

    earlier = list(
        await db.scalars(
            select(ChatMessage)
            .where(ChatMessage.chat_id == chat.id)
            .order_by(ChatMessage.created_at.desc())
            .limit(HISTORY)
        )
    )[::-1]
    today = datetime.now(TASHKENT).date()
    age = (
        today.year - child.birth_date.year - ((today.month, today.day) < (child.birth_date.month, child.birth_date.day))
    )
    restrictions, forbidden = await child_limits(db, child)
    who = "a therapist who guides the family" if therapist else "a parent"
    condition = condition_words(await latest_parent_answers(db, child.id))  # FA9: not every child has CP
    system = SYSTEM.format(
        who=who, condition=condition, age=age, lang=LANG_NAME[lang], avoid=avoid_words(restrictions) or "nothing"
    )
    system += " " + await plan_words(db, child, lang)
    messages = [{"role": "system", "content": system}]
    for m in earlier:
        role = "user" if m.speaker == Speaker.adult else "assistant"
        messages.append({"role": role, "content": without_child(decrypt_json(m.text_secret), child)})
    messages.append({"role": "user", "content": without_child(body.text, child)})

    store(Speaker.adult, body.text, topics=topics_of(body.text))
    library = research.for_asker(research.library(settings.research_path), therapist)
    pick, chosen, about_plan = None, list[research.Entry](), False
    if library:  # A9.8: the AI gets only the matching research passages, and its answer must cite them
        pick = await ai.chat(research.pick_prompt(library, without_child(body.text, child)))
        chosen, about_plan = research.picked(pick.text, library)
        messages[0]["content"] += "\n\n" + research.passages(chosen)
    reply = await ai.chat(messages) if not library or chosen or about_plan else None
    calls = [r for r in (pick, reply) if r]
    blocked = reply is not None and (
        breaks_restriction(reply.text, restrictions) is not None
        or names_any(reply.text, (t for title in forbidden.values() for t in title.values()))
    )
    if reply is None:
        answer = research.NO_SOURCE[lang]
    elif blocked:
        answer = SAFE_ANSWER[lang]
    elif library:
        answer = research.with_sources(reply.text, chosen, about_plan, lang) or research.NO_SOURCE[lang]
    else:
        answer = reply.text
    store(Speaker.assistant, answer, topics=[RESTRICTED] if blocked else None)
    db.add(
        AiUsage(
            family_id=None if therapist else child.family_id,  # a therapist's question is not the family's
            user_id=user.id, purpose=AiPurpose.chat, model=calls[-1].model,
            input_tokens=sum(r.input_tokens for r in calls), output_tokens=sum(r.output_tokens for r in calls),
            cost_usd=sum((r.cost_usd for r in calls), Decimal(0)),
        )
    )  # fmt: skip
    await db.commit()
    return Answer(
        answer=answer, emergency=False, remaining_today=None if limit is None else max(limit - (used or 0) - 1, 0)
    )


# ---------------------------------------------------------------- A9.4: the chat, deleting it, the therapist's summary


class MessageOut(ApiModel):
    id: uuid.UUID
    speaker: Speaker
    text: str
    emergency: bool
    created_at: datetime


@router.get("/children/{child_id}/assistant/messages")
async def my_chat(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[MessageOut]:
    """This person's chat about the child, oldest first. Kept until they (or the family's owner) delete it."""
    await asking_about(db, user, child_id)
    rows = await db.scalars(
        select(ChatMessage)
        .join(Chat, Chat.id == ChatMessage.chat_id)
        .where(Chat.child_id == child_id, Chat.user_id == user.id)
        .order_by(ChatMessage.created_at)
    )
    return [
        MessageOut(id=m.id, speaker=m.speaker, text=decrypt_json(m.text_secret), emergency=m.emergency,
                   created_at=m.created_at)
        for m in rows
    ]  # fmt: skip


async def _delete_chats(db: AsyncSession, child_id: uuid.UUID, user_id: uuid.UUID) -> None:
    await db.execute(delete(Chat).where(Chat.child_id == child_id, Chat.user_id == user_id))  # messages cascade


@router.delete("/children/{child_id}/assistant/messages", status_code=204)
async def delete_my_chat(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """Deleted at once, for good."""
    await asking_about(db, user, child_id)
    await _delete_chats(db, child_id, user.id)
    audit.record(db, user.id, "chat.deleted", child_id)
    await db.commit()
    return Response(status_code=204)


class ChatOut(ApiModel):
    user_id: uuid.UUID
    name: str | None
    messages: int
    last_at: datetime


@router.get("/children/{child_id}/chats")
async def chats(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[ChatOut]:
    """B41, "Everything we store": every adult's chat about the child for the family's owner (a helper sees only their
    own), newest first: who, how many messages and when. Never the words."""
    child = await get_visible_child(db, user, child_id)
    last = func.max(ChatMessage.created_at)
    query = (
        select(Chat.user_id, User.name, func.count(ChatMessage.id), last)
        .join(User, User.id == Chat.user_id)
        .join(ChatMessage, ChatMessage.chat_id == Chat.id)
        .where(Chat.child_id == child_id)
        .group_by(Chat.user_id, User.name)
        .order_by(last.desc())
    )
    if await family_role(db, user, child.family_id) != MemberRole.owner:
        query = query.where(Chat.user_id == user.id)
    return [ChatOut(user_id=u, name=n, messages=c, last_at=at) for u, n, c, at in await db.execute(query)]


@router.delete("/children/{child_id}/chats/{user_id}", status_code=204)
async def delete_chat(
    child_id: uuid.UUID, user_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """The family's owner deletes any adult's chat about the child ("Everything we store")."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    await _delete_chats(db, child_id, user_id)
    audit.record(db, user.id, "chat.deleted", child_id, of=str(user_id))
    await db.commit()
    return Response(status_code=204)


class TopicCount(ApiModel):
    topic: str
    count: int


class ChatWarning(ApiModel):
    kind: Literal["emergency", "restricted"]
    at: datetime


class ChatSummary(ApiModel):
    questions: int
    topics: list[TopicCount]  # most asked first
    warnings: list[ChatWarning]  # newest first


@therapist_router.get("/children/{child_id}/assistant-summary")
async def summary(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ChatSummary:
    """What the family asked the assistant about this child: topics and warnings only, never the chat (spec §12).
    Therapists' own chats about the child are not part of it (A9.9)."""
    await get_shared_child(db, user, child_id)
    rows = (
        await db.execute(
            select(ChatMessage.speaker, ChatMessage.topics, ChatMessage.emergency, ChatMessage.created_at)
            .join(Chat, Chat.id == ChatMessage.chat_id)
            .join(User, User.id == Chat.user_id)
            .where(Chat.child_id == child_id, User.role != Role.therapist)
        )
    ).all()
    asked = [r for r in rows if r.speaker == Speaker.adult]
    counts = Counter(t for r in asked for t in r.topics or ["other"])
    warnings = [ChatWarning(kind="emergency", at=r.created_at) for r in asked if r.emergency] + [
        ChatWarning(kind="restricted", at=r.created_at) for r in rows if RESTRICTED in (r.topics or [])
    ]
    audit.record(db, user.id, "therapist.assistant_summary_viewed", child_id)
    await db.commit()
    return ChatSummary(
        questions=len(asked),
        topics=[TopicCount(topic=t, count=n) for t, n in counts.most_common()],
        warnings=sorted(warnings, key=lambda w: w.at, reverse=True),
    )
