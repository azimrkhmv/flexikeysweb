"""Plans (spec §7, §13): made by the engine from a round of questions, stored with their reasons."""

import uuid
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.models import User
from app.modules.assistant.ai import AiReply
from app.modules.assistant.models import AiPurpose, AiUsage
from app.modules.billing.service import is_pro
from app.modules.children.models import Child
from app.modules.children.service import get_visible_child
from app.modules.plans import ai_plan, engine, mix, repository
from app.modules.plans.models import ItemKind, Plan, PlanItem, PlanReason
from app.modules.plans.safety import LibraryExercise, Therapist
from app.modules.plans.schemas import DayOut, DoneMark, ExerciseItem, GameItem, PlanOut, ReasonOut, TodayOut


async def library(db: AsyncSession) -> list[LibraryExercise]:
    """Every active exercise, with the languages its video is approved in (no approved video = never in a plan)."""
    approved: dict[str, set[str]] = {}
    for exercise_id, lang in await repository.approved_langs(db):
        approved.setdefault(exercise_id, set()).add(lang.value)
    return [
        LibraryExercise(
            id=e.id,
            body_area=e.body_area,
            goals=tuple(e.goals),
            gmfcs=tuple(e.gmfcs),
            ages=tuple(e.ages),
            tool=e.tool,
            difficulty=e.difficulty,
            conflicts=tuple(e.conflicts),
            approved=frozenset(approved.get(e.id, ())),
        )
        for e in await repository.active_exercises(db)
    ]


async def exercise_titles(db: AsyncSession) -> dict[str, str]:
    """Each exercise's English title, as the AI reads it."""
    return {i: t.get("en", i) for i, t in await repository.exercise_titles(db)}


def ai_cost(child: Child, calls: list[AiReply]) -> AiUsage:
    """One row for all calls of one choice, so that they count in the AI's monthly budget."""
    tokens_in, tokens_out, cost = ai_plan.cost(calls)
    return AiUsage(family_id=child.family_id, purpose=AiPurpose.plan, model=calls[-1].model,
                   input_tokens=tokens_in, output_tokens=tokens_out, cost_usd=cost)  # fmt: skip


def _add_rows(db: AsyncSession, plan: Plan, built: engine.BuiltPlan, sources: dict[str, str]) -> None:
    """What to do on each day, and why; the plan already has its id."""
    for d, day in enumerate(built.days):
        db.add_all(
            PlanItem(plan_id=plan.id, day=d, position=i, kind=ItemKind.exercise, ref=ref, level=level)
            for i, (ref, level) in enumerate(day.exercises)
        )
        db.add_all(
            PlanItem(plan_id=plan.id, day=d, position=i, kind=ItemKind.game, ref=kind, minutes=minutes)
            for i, (kind, minutes) in enumerate(day.games)
        )
    db.add_all(
        PlanReason(
            plan_id=plan.id,
            position=i,
            slot=ItemKind(r.slot),
            goal=r.goal,
            ref=r.ref,
            level=r.level,
            source=f"{r.source}: {sources.get(r.source, '')}"[:300] if r.source else None,
        )
        for i, r in enumerate(built.reasons)
    )


async def lock_round(db: AsyncSession, round_id: uuid.UUID) -> None:
    """Before a plan is made from this round's answers, after the child is locked. An answer that is being saved comes
    first, and the next one waits for the plan and then has a later time (intake `_has_this_quick_plan`)."""
    await repository.lock_round(db, round_id)


async def create_plan(
    db: AsyncSession,
    child: Child,
    round_id: uuid.UUID,
    answers: dict[str, Any],
    health_consent: bool,
    therapist: Therapist | None = None,
    *,
    quick: bool = False,
    picked: tuple[engine.Choice, dict[str, str]] | None = None,
) -> Plan:
    """Build the 4-week plan from the round's answers (and what the child's therapists set) and add it, with its
    items and reasons, to the session. Starts today in Tashkent. Older plans stay as the child's history; the newest
    is the current one. `picked`: a choice the AI already made, outside this transaction (plans/refine.py). A child
    whose levels are known gets the daily mix from the first day (B239). The caller has locked the child and the round
    before it read the answers, so that no plan is made from old ones."""
    start = datetime.now(TASHKENT).date()
    exercises = await library(db)
    choice, sources = picked or (None, dict[str, str]())
    built = engine.build_plan(
        answers, exercises, birth_date=child.birth_date, start_date=start, lang=child.lang.value,
        health_consent=health_consent, therapist=therapist, choice=choice,
    )  # fmt: skip
    plan = Plan(
        child_id=child.id,
        round_id=round_id,
        start_date=start,
        engine_version=engine.ENGINE_VERSION + ("+ai" if built.ai else ""),
        exercises_allowed=built.exercises_allowed,
        quick=True if quick else None,  # B103: from the quick start's answers
        goals_by_therapist=True if therapist and therapist.goals else None,
        created_at=await repository.next_created_at(db, child.id),
    )
    db.add(plan)
    await db.flush()  # gives the plan its id, for its rows
    _add_rows(db, plan, built, sources)
    await _mix(db, plan, 0)
    return plan


async def _mix(db: AsyncSession, plan: Plan, start: int) -> None:
    """The games from day `start` on, chosen by the child's levels (mix.py). Nothing changes while these are unknown."""
    rows = await repository.skill_levels(db, plan.child_id)
    levels = mix.known_levels({r.area.value: (r.theta, r.n_trials, r.aim) for r in rows})
    if len(levels) < mix.MIN_AREAS:
        return
    days: list[list[PlanItem]] = [[] for _ in range(engine.DAYS)]
    for item in await repository.games_of(db, plan.id):
        days[item.day].append(item)
    goal_games = [r.ref for r in await repository.reasons_of(db, plan.id) if r.slot == ItemKind.game]
    now = [[i.ref for i in day] for day in days]
    mixed = mix.mix_days(now, start, goal_games, levels, bool(plan.goals_by_therapist))
    for day, kinds in zip(days, mixed, strict=True):
        for item, kind in zip(day, kinds, strict=True):
            if item.ref != kind:  # the row stays: a done mark points at it
                item.ref = kind


async def mix_coming_days(db: AsyncSession, child_id: uuid.UUID) -> None:
    """The child's levels moved, so the games of the days still to come may change (B239). Today stays as it is, also
    while it is being played. For the caller to commit, together with the levels. Nothing without a current plan."""
    plan = await repository.newest_plan(db, child_id)
    if plan is None:
        return
    today = datetime.now(TASHKENT).date()
    dates = day_dates(plan.start_date, await paused_dates(db, plan))
    coming = next((day for day, on in enumerate(dates) if on > today), None)
    if coming is not None:
        await _mix(db, plan, coming)


async def current_plan_of(db: AsyncSession, user: User, child_id: uuid.UUID) -> Plan:
    """The newest plan: most addresses about the plan start here."""
    await get_visible_child(db, user, child_id)  # any member of the family; 404 for everyone else
    plan = await repository.newest_plan(db, child_id)
    if plan is None:
        raise AppError(404, "no_plan")  # the first question round is not finished yet
    return plan


async def exercise_levels(db: AsyncSession, plan: Plan) -> dict[str, int]:
    """Each exercise's level now: its level in the plan, moved by the parent's easy / hard ratings, unless a
    therapist fixed it (spec §8). The stored plan items keep the level the plan was made with."""
    start: dict[str, int] = {}
    for ref, level in await repository.exercise_items(db, plan.id):
        start.setdefault(ref, level or 1)
    feelings: dict[str, list[str | None]] = {}
    for ref, feeling in await repository.feelings(db, plan.id):
        feelings.setdefault(ref, []).append(feeling)
    fixed: dict[str, int] = {e: lvl for e, lvl in await repository.fixed_levels(db, plan.child_id)}
    # product rule 4: a level that a therapist fixed wins over the parent's ratings
    return {ref: fixed.get(ref) or engine.level_after(lvl, feelings.get(ref, [])) for ref, lvl in start.items()}


async def paused_dates(db: AsyncSession, plan: Plan) -> list[date]:
    """The days that moved the rest of this plan, the first one first."""
    return await repository.paused_on(db, plan.id)


def day_dates(start: date, paused: list[date]) -> list[date]:
    """The date of each plan day. A paused day is not missed: it moves the rest of the plan one day later (spec §10)."""
    skip, d = set(paused), start
    dates: list[date] = []
    while len(dates) < engine.DAYS:
        if d not in skip:
            dates.append(d)
        d += timedelta(days=1)
    return dates


async def plan_days(db: AsyncSession, plan: Plan, only: int | None = None) -> list[DayOut]:
    """The days as the website shows them: names, tools, the levels of now, done marks and dates. `only`: one day."""
    items = await repository.items_of(db, plan.id, only)
    rows = await repository.exercise_info(db, {i.ref for i in items})
    info: dict[str, tuple[dict[str, str], str | None]] = {eid: (title, tool) for eid, title, tool in rows}
    levels = await exercise_levels(db, plan)
    done = {
        item_id: DoneMark(id=done_id, feeling=feeling)
        for item_id, done_id, feeling in await repository.done_marks(db, {i.id for i in items})
    }
    dates = day_dates(plan.start_date, await paused_dates(db, plan))
    days = {
        d: DayOut(day=d, date=dates[d], exercises=[], games=[])
        for d in sorted({i.day for i in items} | ({only} if only is not None else set()))
    }
    for i in items:
        if i.kind == ItemKind.exercise:
            title, tool = info[i.ref]
            days[i.day].exercises.append(
                ExerciseItem(exercise_id=i.ref, title=title, tool=tool, level=levels[i.ref], done=done.get(i.id))
            )
        else:
            days[i.day].games.append(GameItem(kind=i.ref, minutes=i.minutes or 0, done=done.get(i.id)))
    return list(days.values())


async def free_days(db: AsyncSession, child_id: uuid.UUID) -> int | None:
    """How many plan days a Free family has (None on Pro)."""
    return None if await is_pro(db, child_id) else settings.free_plan_days


async def require_plan_day(db: AsyncSession, child_id: uuid.UUID, day: int) -> None:
    """403 pro_only for a plan day beyond what Free includes."""
    limit = await free_days(db, child_id)
    if limit is not None and day >= limit:
        raise AppError(403, "pro_only")


async def plan_day_today(db: AsyncSession, plan: Plan) -> tuple[int | None, bool]:
    """Today's plan day (Tashkent date) and whether today is paused. None when the plan has not started or is over;
    on a paused day, the plan day that waits for tomorrow."""
    today = datetime.now(TASHKENT).date()
    paused = await paused_dates(db, plan)
    if today in paused:
        return (today - plan.start_date).days - sum(p < today for p in paused), True
    dates = day_dates(plan.start_date, paused)
    return (dates.index(today) if today in dates else None), False


# ---------------------------------------------------------------- the addresses


async def current_plan(db: AsyncSession, user: User, child_id: uuid.UUID) -> PlanOut:
    """On Free only the days that Free includes leave the server."""
    plan = await current_plan_of(db, user, child_id)
    limit = await free_days(db, child_id)
    reasons = await repository.reasons_of(db, plan.id)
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


async def today(db: AsyncSession, user: User, child_id: uuid.UUID) -> TodayOut:
    """A paused day is empty on purpose: nothing to do, and nothing missed."""
    plan = await current_plan_of(db, user, child_id)
    day, paused = await plan_day_today(db, plan)
    if day is None:
        raise AppError(404, "no_task_today")
    await require_plan_day(db, child_id, day)
    if paused:
        return TodayOut(day=day, date=datetime.now(TASHKENT).date(), exercises=[], games=[], paused=True)
    return TodayOut(**(await plan_days(db, plan, only=day))[0].model_dump(), paused=False)
