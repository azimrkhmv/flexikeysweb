"""A9.5: the weekly two-sentence summary and the plan explanation (spec §12, §13). AI only writes the friendly
sentences, and only from the facts it is given: a text with a number that is not among the facts, a percentage or
more than three sentences is thrown away and a fixed sentence is used instead. So is a text that names what the child
must avoid (product rule 2) or that judges the child (product rule 1), B203. Never the child's name.

Each text is kept in Redis for a week per child, week and facts (or plan) and language, so the AI is asked once. A kept
text is checked again each time: a therapist may have forbidden a movement since it was written."""

import json
import re
import uuid
from datetime import datetime, timedelta
from typing import Literal

from pydantic import BaseModel
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.time import TASHKENT
from app.modules.accounts.models import Lang, User
from app.modules.assistant import repository
from app.modules.assistant.ai import LANG_NAME, Ai, over_budget
from app.modules.assistant.judgement import judges_child
from app.modules.assistant.models import AiPurpose, AiUsage
from app.modules.assistant.safety import touches_limits
from app.modules.assistant.schemas import PlanExplanation, PlanFacts, WeekFacts, WeekSummary, Written
from app.modules.children.consents import has_consent
from app.modules.children.models import Child, ConsentKind
from app.modules.console import service as console
from app.modules.plans.models import ItemKind
from app.modules.plans.service import current_plan_of
from app.modules.therapists.form import child_limits, therapist_input
from app.modules.today.models import Feeling

KEEP = timedelta(days=7)

GOAL_WORDS = {
    "walk": "walking more steadily", "hands": "using the hands", "sit": "sitting", "communicate": "communicating",
    "understand": "understanding", "eat": "eating", "play_others": "playing with others",
    "school": "getting ready for school",
}  # fmt: skip
WRITE = (
    "Write {what} for a parent of a child in home therapy, in {lang}, in at most two short, warm, plain "
    "sentences. Use ONLY these facts; add nothing else: {facts}. Write numbers as digits. No scores, no "
    "percentages, no comparing with other children, no diagnosis, no medical advice. Call the child 'your child'."
)


FALLBACK = {
    "week": {
        Lang.en: "This week your child did tasks on {days_with_tasks} of 7 days. Keep going at your own pace.",
        Lang.ru: "На этой неделе ваш ребёнок выполнял задания {days_with_tasks} дн. из 7. Продолжайте в своём темпе.",
        Lang.uz: "Bu hafta farzandingiz 7 kundan {days_with_tasks} kunida vazifa bajardi. Oʻz sur'atingizda davom eting.",
    },
    "plan": {
        Lang.en: "The plan is built from your answers and what your child's therapist set. Each day has short exercises "
        "and games chosen to be safe for your child.",
        Lang.ru: "План составлен по вашим ответам и указаниям терапевта ребёнка. Каждый день — короткие упражнения и "
        "игры, безопасные для вашего ребёнка.",
        Lang.uz: "Reja sizning javoblaringiz va terapevt koʻrsatmalari asosida tuzilgan. Har kuni farzandingiz uchun "
        "xavfsiz qisqa mashqlar va oʻyinlar bor.",
    },
}


def only_given(text: str, facts: BaseModel) -> bool:
    """The text keeps to the facts: every number in it is one of the facts (or the 7 days of a week), no percentage,
    at most three sentences. ponytail: numbers written as words are not checked; the AI is told to use digits."""
    allowed = {str(v) for v in facts.model_dump().values() if isinstance(v, int) and not isinstance(v, bool)} | {"7"}
    numbers = set(re.findall(r"\d+", text))
    sentences = len(re.findall(r"[.!?。](\s|$)", text.strip() + " "))
    return bool(text.strip()) and numbers <= allowed and "%" not in text and sentences <= 3  # product rule 1


async def _write(
    db: AsyncSession, redis: Redis, ai: Ai, child: Child, user_id: uuid.UUID, kind: Literal["week", "plan"],
    key: str, facts: BaseModel, what: str, lang: Lang,
) -> Written:  # fmt: skip
    """One short text, from the store when it was written before; the fixed sentence when the AI's text does not keep to
    the facts or to the product rules, or when the AI cannot be asked."""
    restrictions, forbidden = await child_limits(db, child)
    fixed = Written(text=FALLBACK[kind][lang].format(**facts.model_dump()), written_by="template")

    def may_be_shown(text: str) -> bool:
        return (
            only_given(text, facts)
            and not touches_limits(text, restrictions, forbidden)  # product rule 2
            and judges_child(text) is None  # product rule 1
        )

    cache = f"ai:{kind}:{child.id}:{key}:{lang.value}"
    if hit := await redis.get(cache):
        kept = Written.model_validate_json(hit)
        return kept if may_be_shown(kept.text) else fixed
    words = facts.model_dump()
    if "goals" in words:
        words["goals"] = [GOAL_WORDS.get(g, g) for g in words["goals"]]
    prompt = WRITE.format(what=what, lang=LANG_NAME[lang], facts=json.dumps(words))
    try:
        if await over_budget(db):  # A9.6
            raise AppError(503, "ai_over_budget")
        reply = await ai.chat([{"role": "user", "content": prompt}])
    except AppError:  # the AI did not answer, or the month's money is spent: the fixed sentence, not cached
        return fixed
    purpose = AiPurpose.weekly_summary if kind == "week" else AiPurpose.plan_explanation
    db.add(
        AiUsage(
            family_id=child.family_id, user_id=user_id, purpose=purpose, model=reply.model,
            input_tokens=reply.input_tokens, output_tokens=reply.output_tokens, cost_usd=reply.cost_usd,
        )
    )  # fmt: skip
    await db.commit()
    out = Written(text=reply.text, written_by="ai") if may_be_shown(reply.text) else fixed
    await redis.set(cache, out.model_dump_json(), ex=KEEP)
    return out


async def weekly_summary(
    db: AsyncSession, redis: Redis, ai: Ai, user: User, child_id: uuid.UUID, lang: Lang
) -> WeekSummary:
    """The facts are counted here, so that the AI only writes the sentences around them. 503 while an admin has the
    weekly reports switched off (B193), also for a text that is kept."""
    plan = await current_plan_of(db, user, child_id)
    if not (await console.flags(db))["ai_weekly_reports"]:
        raise AppError(503, "ai_unavailable")
    child = await db.get(Child, child_id)
    assert child is not None  # noqa: S101 (current_plan_of found it)
    today = datetime.now(TASHKENT).date()
    start = today - timedelta(days=6)
    done = await repository.done_since(db, child_id, start)
    paused = await repository.days_paused_since(db, plan.id, start)
    facts = WeekFacts(
        days_with_tasks=len({d.done_on for d in done}),
        exercises_done=sum(d.kind == ItemKind.exercise for d in done),
        games_done=sum(d.kind == ItemKind.game for d in done),
        felt_easy=sum(d.feeling == Feeling.easy for d in done),
        felt_ok=sum(d.feeling == Feeling.ok for d in done),
        felt_hard=sum(d.feeling == Feeling.hard for d in done),
        days_paused=paused,
    )
    # Facts change during the week: the key holds them, so a new done task gives a new text.
    key = ":".join([start.isoformat(), *(str(v) for v in facts.model_dump().values())])
    what = "this week's summary of home practice"
    out = await _write(db, redis, ai, child, user.id, "week", key, facts, what, lang)
    week_start = datetime.combine(start, datetime.min.time(), TASHKENT)
    return WeekSummary(**out.model_dump(), week_start=week_start, facts=facts)


async def plan_explanation(
    db: AsyncSession, redis: Redis, ai: Ai, user: User, child_id: uuid.UUID, lang: Lang
) -> PlanExplanation:
    """The facts come from the stored plan, so that the AI cannot invent a reason."""
    plan = await current_plan_of(db, user, child_id)
    child = await db.get(Child, child_id)
    assert child is not None  # noqa: S101
    goals = list(dict.fromkeys(await repository.goals_of(db, plan.id)))
    different = await repository.exercise_count(db, plan.id)
    facts = PlanFacts(
        goals=goals,
        exercises_allowed=plan.exercises_allowed,
        different_exercises=different,
        therapist_involved=await therapist_input(db, child_id, await has_consent(db, child_id, ConsentKind.health))
        is not None,
    )
    what = "an explanation of why the child's 4-week home plan looks the way it does"
    out = await _write(db, redis, ai, child, user.id, "plan", str(plan.id), facts, what, lang)
    return PlanExplanation(**out.model_dump(), facts=facts)
