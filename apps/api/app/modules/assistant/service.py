"""The assistant chat (A9.2, spec §12). A family member, or a therapist the child is shared with (A9.9), asks about
one child in their own chat; the AI gets the question, the recent chat, the child's age in years, condition and
restrictions, and the child's plan (B30), never a name of the family, a contact or the birth date (B201). Free families
have about 20 messages a day, Pro has no limit; a therapist's questions are not counted against the family."""

import logging
import re
import uuid
from collections import Counter
from collections.abc import Sequence
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json, encrypt_json
from app.core.errors import AppError
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.access import family_role
from app.modules.accounts.models import Lang, MemberRole, Role, User
from app.modules.assistant import repository, research
from app.modules.assistant.ai import LANG_NAME, Ai, AiReply, over_budget
from app.modules.assistant.judgement import judges_child, known_conditions
from app.modules.assistant.models import AiPurpose, AiUsage, Chat, ChatMessage, Speaker
from app.modules.assistant.safety import (
    ALSO_WORDS,
    EMERGENCY_ANSWER,
    NO_JUDGEMENT_ANSWER,
    RESTING_ANSWER,
    SAFE_ANSWER,
    USUAL_WORDS,
    answer_lang,
    avoid_words,
    date_pattern,
    is_emergency,
    name_pattern,
    name_words,
    topics_of,
    touches_limits,
    without_contacts,
)  # fmt: skip
from app.modules.assistant.schemas import Answer, ChatOut, ChatSummary, ChatWarning, MessageOut, Question, TopicCount
from app.modules.audit import service as audit
from app.modules.billing.service import plan_of
from app.modules.children.models import Child
from app.modules.children.service import get_visible_child, require_owner
from app.modules.console import service as console
from app.modules.plans.ai_plan import condition_words
from app.modules.plans.engine import DAYS
from app.modules.plans.service import free_days, plan_day_today, plan_days
from app.modules.therapists.form import child_limits, latest_parent_answers
from app.modules.therapists.service import get_shared_child

log = logging.getLogger("app.assistant")
RESTRICTED = "restricted"  # the topic of an answer replaced because it touched a restriction (a warning)
HISTORY = 10  # earlier messages the AI sees
SYSTEM = (
    "You help {who} in Uzbekistan with a child's home therapy; the child's condition: {condition}. The child is {age} "
    "years old. Answer in {lang}, in short plain sentences. You are not a doctor: never diagnose, never give a "
    "percentage about the child, never compare the child with other children or with what is usual for an age, never "
    "talk about medicine doses, never contradict a doctor's or therapist's advice, never suggest home massage (not "
    "part of FlexiKeys yet). For a medical question give general "
    "information, then advise seeing a doctor. Call the child 'the child'. The child's doctor or therapist said to "
    "avoid: {avoid}. Never suggest these, not even as an option."
)
# What the answer is checked against. From `child_limits`: the restrictions, and the titles (by language) of every
# exercise they forbid; then the conditions that the family gave itself, which are no diagnosis (B210).
Limits = tuple[frozenset[str], dict[str, dict[str, str]], frozenset[str]]


def without_people(text: str, child: Child, others: Sequence[tuple[str, str]]) -> str:
    """What tells who a person is, is replaced before anything is sent to the AI: phone numbers and emails (B201), the
    child's birth date in every usual form (B188), and the names of the child and of `others` (each other person of the
    family, with the words that replace the name), in any case, in Latin or Cyrillic letters, alone or with an Uzbek or
    Russian ending (B92). The child comes last: a shared surname alone means the child."""
    text = date_pattern(child.birth_date).sub("[date]", without_contacts(text))
    the_child, own = name_pattern(child.name), set(name_words(child.name))
    for name, instead in others:

        def found(m: re.Match[str], name: str = name, instead: str = instead) -> str:
            # What the child's own name explains is the child ("Мама Тимура"), also when the relative has the same name;
            # only a relative's exact other name is not: the sister Kamila of Kamil.
            said = name_words(m[0])
            mine = the_child.fullmatch(m[0]) and (said != name_words(name) or own.issuperset(said))
            return m[0] if mine else instead

        # One or two letters can be a usual word: "и" (and), "но" (but).
        short = {w for w in (name.strip().lower(), *name_words(name)) if len(w) < 3}
        text = name_pattern(name, USUAL_WORDS | ALSO_WORDS | short).sub(found, text)
    return the_child.sub("the child", text)


async def asking_about(db: AsyncSession, user: User, child_id: uuid.UUID) -> Child:
    """The child this person may ask about: a family member's child, or a child shared with this therapist now.
    404 for everyone else."""
    if user.role == Role.therapist:
        child, _ = await get_shared_child(db, user, child_id)  # product rule 6
        return child
    return await get_visible_child(db, user, child_id)  # product rule 6


async def plan_words(db: AsyncSession, child: Child, lang: Lang) -> str:
    """B30: the child's plan for the AI: today's tasks (done or not), how many tasks were finished this week and the
    plan's exercises, the only ones the AI may suggest. On Free, only the days Free includes."""
    plan = await repository.newest_plan(db, child.id)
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
    finished = await repository.tasks_done_since(db, child.id, week)
    words.append(f"In the last 7 days the child finished {finished} tasks.")
    titles = dict.fromkeys(e.title.get(key) or e.title["en"] for d in days for e in d.exercises)
    if not plan.exercises_allowed or not titles:
        words.append("The plan has games only for now: suggest no exercises.")
    else:
        words.append(f"The plan's exercises: {', '.join(titles)}. Suggest no other exercise.")
    return " ".join(words)


# ---------------------------------------------------------------- A9.2: one question


def _store(
    db: AsyncSession,
    chat: Chat,
    lang: Lang,
    speaker: Speaker,
    text: str,
    emergency: bool = False,
    topics: list[str] | None = None,
    at: datetime | None = None,
) -> None:
    """One message of the chat. It can hold health details, so its text is stored encrypted."""
    db.add(
        ChatMessage(
            chat_id=chat.id, speaker=speaker, text_secret=encrypt_json(text), lang=lang, topics=topics,
            emergency=emergency, created_at=at or datetime.now(UTC),  # not now(): both share one transaction
        )
    )  # fmt: skip


async def _limit_today(db: AsyncSession, child: Child, therapist: bool) -> tuple[int | None, int]:
    """Today's limit (None: no limit) and how many of the family's questions went to the AI today (Tashkent). 429 when
    a Free family used them all: every AI call costs money."""
    pro = (await plan_of(db, child.family_id)).plan == "pro"
    limit = None if therapist or pro else settings.free_ai_messages_per_day
    midnight = datetime.combine(datetime.now(TASHKENT).date(), time(), TASHKENT).astimezone(UTC)
    used = await repository.questions_since(db, child.family_id, midnight)
    if limit is not None and used >= limit:
        raise AppError(429, "daily_limit")
    return limit, used


async def _messages_for_ai(
    db: AsyncSession, chat: Chat, child: Child, lang: Lang, text: str, therapist: bool
) -> tuple[list[dict[str, str]], Limits]:
    """What the AI is sent: the instructions with the child's plan, the recent chat and the question, without names,
    contacts or the birth date. Also the child's limits, so that the answer is checked against the same ones."""
    earlier = await repository.last_messages(db, chat.id, HISTORY)
    today = datetime.now(TASHKENT).date()
    age = (
        today.year - child.birth_date.year - ((today.month, today.day) < (child.birth_date.month, child.birth_date.day))
    )
    restrictions, forbidden = await child_limits(db, child)
    who = "a therapist who guides the family" if therapist else "a parent"
    given = await latest_parent_answers(db, child.id)
    condition = condition_words(given)  # FA9: not every child has CP
    told = [decrypt_json(m.text_secret) for m in earlier if m.speaker == Speaker.adult]  # never the AI's own words
    known = known_conditions(given.get("P9") or [], [*told, text])
    system = SYSTEM.format(
        who=who,
        condition=condition,
        age=age,
        lang=LANG_NAME[lang],
        avoid=avoid_words(restrictions) or "nothing",  # product rule 2
    )
    system += " " + await plan_words(db, child, lang)
    adults, children = await repository.family_names(db, child.family_id, child.id)
    others = [(n, "a family member") for n in adults] + [(n, "a sibling") for n in children]
    messages = [{"role": "system", "content": system}]
    for m in earlier:
        role = "user" if m.speaker == Speaker.adult else "assistant"
        messages.append({"role": role, "content": without_people(decrypt_json(m.text_secret), child, others)})
    messages.append({"role": "user", "content": without_people(text, child, others)})
    return messages, (restrictions, forbidden, known)


async def _checked_answer(
    ai: Ai,
    lang: Lang,
    therapist: bool,
    messages: list[dict[str, str]],
    limits: Limits,
    calls: list[AiReply],
) -> tuple[str, bool]:
    """Asks the AI and checks what it wrote. Returns the answer for the person and whether it was replaced because it
    touched a restriction: only that is a warning for the therapist, an answer against product rule 1 is not (B210).
    Every AI call that was made goes into `calls`, also when a later one fails (B208)."""
    restrictions, forbidden, known = limits
    library = research.for_asker(research.library(settings.research_path), therapist)
    chosen, about_plan = list[research.Entry](), False
    if library:  # A9.8: the AI gets only the matching research passages, and its answer must cite them
        pick = await ai.chat(research.pick_prompt(library, messages[-1]["content"]))
        calls.append(pick)
        chosen, about_plan = research.picked(pick.text, library)
        messages[0]["content"] += "\n\n" + research.passages(chosen)
    reply = await ai.chat(messages) if not library or chosen or about_plan else None
    if reply:
        calls.append(reply)
    blocked = reply is not None and touches_limits(reply.text, restrictions, forbidden)  # product rule 2
    if reply is None:
        answer = research.NO_SOURCE[lang]
    elif blocked:
        answer = SAFE_ANSWER[lang]
    elif judged := judges_child(reply.text, known):  # product rule 1
        log.info("assistant answer replaced: %s", judged)  # the kind only: shows when the check is too strict
        answer = NO_JUDGEMENT_ANSWER[lang]
    elif library:
        answer = research.with_sources(reply.text, chosen, about_plan, lang) or research.NO_SOURCE[lang]
    else:
        answer = reply.text
    return answer, blocked


def _usage(calls: list[AiReply], user_id: uuid.UUID, family_id: uuid.UUID | None) -> AiUsage:
    """What the AI calls of one question cost together. With a family it counts as one of its questions today."""
    return AiUsage(
        family_id=family_id, user_id=user_id, purpose=AiPurpose.chat, model=calls[-1].model,
        input_tokens=sum(r.input_tokens for r in calls), output_tokens=sum(r.output_tokens for r in calls),
        cost_usd=sum((r.cost_usd for r in calls), Decimal(0)),
    )  # fmt: skip


async def ask(db: AsyncSession, ai: Ai, user: User, child_id: uuid.UUID, body: Question) -> Answer:
    """The order is the safety: emergency words before the admin's switch (B193) and any limit, and an answer is saved
    only after its check. One commit at the end, so when the AI does not answer (503) nothing of the question is saved,
    not even a new chat: only the cost of a call that did work (B208)."""
    child = await asking_about(db, user, child_id)
    lang = answer_lang(body.text, body.lang)
    chat = await repository.chat_of(db, child.id, user.id)
    if chat is None:
        chat = Chat(child_id=child.id, user_id=user.id)
        db.add(chat)
        await db.flush()

    if is_emergency(body.text):
        _store(db, chat, lang, Speaker.adult, body.text, emergency=True, topics=topics_of(body.text))
        _store(db, chat, lang, Speaker.assistant, EMERGENCY_ANSWER[lang], emergency=True)
        await db.commit()
        return Answer(answer=EMERGENCY_ANSWER[lang], emergency=True, remaining_today=None)

    if not (await console.flags(db))["ai_assistant"]:  # for everybody, as the website hides the chat
        raise AppError(503, "ai_unavailable")
    therapist = user.role == Role.therapist
    limit, used = await _limit_today(db, child, therapist)

    if await over_budget(db):  # A9.6: fixed words until next month, not counted against the day
        _store(db, chat, lang, Speaker.adult, body.text, topics=topics_of(body.text))
        _store(db, chat, lang, Speaker.assistant, RESTING_ANSWER[lang])
        await db.commit()
        left = None if limit is None else limit - used
        return Answer(answer=RESTING_ANSWER[lang], emergency=False, remaining_today=left)

    messages, limits = await _messages_for_ai(db, chat, child, lang, body.text, therapist)
    asked_at, user_id, calls = datetime.now(UTC), user.id, list[AiReply]()
    try:
        answer, blocked = await _checked_answer(ai, lang, therapist, messages, limits, calls)
    except AppError:
        await db.rollback()
        if calls:  # paid for, but the person got no answer: the month's money, not the family's day
            db.add(_usage(calls, user_id, None))
            await db.commit()
        raise
    if await repository.keep_chat(db, chat.id):  # deleted while the AI was thinking: the person still gets the answer
        _store(db, chat, lang, Speaker.adult, body.text, topics=topics_of(body.text), at=asked_at)
        _store(db, chat, lang, Speaker.assistant, answer, topics=[RESTRICTED] if blocked else None)
    db.add(_usage(calls, user_id, None if therapist else child.family_id))  # a therapist's is not the family's
    await db.commit()
    return Answer(answer=answer, emergency=False, remaining_today=None if limit is None else max(limit - used - 1, 0))


# ---------------------------------------------------------------- A9.4: the chat, deleting it, the therapist's summary


async def my_chat(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[MessageOut]:
    """Only the person's own chat, also for the family's owner: nobody reads the words of another adult. Product rule 2:
    an old answer that names what is forbidden today is shown as the fixed safe one (B224). What is saved stays."""
    child = await asking_about(db, user, child_id)
    restrictions, forbidden = await child_limits(db, child)

    def shown(m: ChatMessage) -> str:
        text: str = decrypt_json(m.text_secret)
        advice = m.speaker == Speaker.assistant and not m.emergency
        return SAFE_ANSWER[Lang(m.lang)] if advice and touches_limits(text, restrictions, forbidden) else text

    return [
        MessageOut(id=m.id, speaker=m.speaker, text=shown(m), emergency=m.emergency, created_at=m.created_at)
        for m in await repository.messages_of(db, child_id, user.id)
    ]


async def delete_my_chat(db: AsyncSession, user: User, child_id: uuid.UUID) -> None:
    """Everybody may delete their own chat; the audit log keeps only that it happened."""
    await asking_about(db, user, child_id)
    await repository.remove_chats(db, child_id, user.id)
    audit.record(db, user.id, "chat.deleted", child_id)
    await db.commit()


async def chats(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[ChatOut]:
    """The owner sees that a chat exists, so that they can delete it, but not its words."""
    child = await get_visible_child(db, user, child_id)
    owner = await family_role(db, user, child.family_id) == MemberRole.owner
    rows = await repository.chats_about(db, child_id, None if owner else user.id)
    return [ChatOut(user_id=u, name=n, messages=c, last_at=at) for u, n, c, at in rows]


async def delete_chat(db: AsyncSession, user: User, child_id: uuid.UUID, user_id: uuid.UUID) -> None:
    """The owner decides what is kept about the child, also what a helper or a therapist wrote."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    await repository.remove_chats(db, child_id, user_id)
    audit.record(db, user.id, "chat.deleted", child_id, of=str(user_id))
    await db.commit()


async def summary(db: AsyncSession, user: User, child_id: uuid.UUID) -> ChatSummary:
    """Enough for the therapist to see what worries the family, without reading their chat. The view is logged."""
    await get_shared_child(db, user, child_id)  # product rule 6
    rows = await repository.family_messages(db, child_id)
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
