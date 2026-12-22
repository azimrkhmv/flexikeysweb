"""Daily use (spec §8, §10): one tap marks an exercise done, then the parent may say how it went. A sick or very tired
child: pause today, and the plan moves forward one day. One short question a day; its answer can change what the next
round of questions starts with (README.md says when)."""

import json
import uuid
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.errors import AppError
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.models import Lang, User
from app.modules.billing.service import require_pro
from app.modules.children.service import get_visible_child, lock_child
from app.modules.plans.engine import DAYS
from app.modules.plans.models import Plan, PlanItem
from app.modules.plans.service import (
    current_plan_of,
    day_dates,
    exercise_levels,
    paused_dates,
    plan_day_today,
    require_plan_day,
)
from app.modules.today import repository
from app.modules.today.models import DailyQuestion, TaskDone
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
from app.modules.videos.models import VideoLang

DAILY = Path(__file__).parents[2] / "content" / "daily.json"  # from apps/web/src/content/daily.ts


async def daily_updates(db: AsyncSession, child_id: uuid.UUID, since: datetime) -> dict[str, Any]:
    """The intake answers that daily answers given after `since` change: question id -> the newest answer.
    ponytail: the newest answer wins; a steadier rule (for example 3 answers in a row) if one bad day moves too much."""
    rows = await repository.answers_since(db, child_id, since)
    return {str(question): value for question, value in rows if value is not None}


async def _plan_to_tick(db: AsyncSession, user: User, child_id: uuid.UUID) -> Plan:
    """The current plan, which stays the current one until the commit: the worker's new plan (plans/refine.py) waits for
    this tap, or the tap waits for it and then counts in the new plan."""
    await get_visible_child(db, user, child_id)
    await lock_child(db, child_id)
    return await current_plan_of(db, user, child_id)


async def _out(db: AsyncSession, plan: Plan, done: TaskDone, item: PlanItem) -> DoneOut:
    """With the level of the exercise now, because a rating may just have moved it."""
    level = (await exercise_levels(db, plan))[item.ref]  # product rule 4: a level that a therapist fixed stays
    return DoneOut(
        id=done.id, day=item.day, exercise_id=item.ref, done_on=done.done_on, feeling=done.feeling, level=level
    )


async def _tick(db: AsyncSession, user: User, child_id: uuid.UUID, plan: Plan, item: PlanItem) -> tuple[TaskDone, bool]:
    """The done mark of this plan item, and whether it is new. Not for a day still to come."""
    today = datetime.now(TASHKENT).date()
    if day_dates(plan.start_date, await paused_dates(db, plan))[item.day] > today:
        raise AppError(409, "not_yet")
    created = await repository.add_done(db, child_id, item.id, today, user.id)
    await db.commit()
    return await repository.done_of(db, item.id), created


async def mark_done(db: AsyncSession, user: User, child_id: uuid.UUID, body: DoneIn) -> tuple[DoneOut, bool]:
    """The record, and whether this tap made it."""
    plan = await _plan_to_tick(db, user, child_id)
    await require_plan_day(db, child_id, body.day)
    if not 0 <= body.day < DAYS:
        raise AppError(404, "not_found")
    item = await repository.exercise_item(db, plan.id, body.day, body.exercise_id)
    if item is None:
        raise AppError(404, "not_found")
    done, created = await _tick(db, user, child_id, plan, item)
    return await _out(db, plan, done, item), created


async def mark_game_done(
    db: AsyncSession, user: User, child_id: uuid.UUID, body: GameDoneIn
) -> tuple[GameDoneOut, bool]:
    """Named by its place, because a day can have the same game twice. Also returns whether this tap made the record."""
    plan = await _plan_to_tick(db, user, child_id)
    await require_plan_day(db, child_id, body.day)
    games = await repository.game_items(db, plan.id, body.day)
    if body.index >= len(games):
        raise AppError(404, "not_found")
    item = games[body.index]
    done, created = await _tick(db, user, child_id, plan, item)
    return GameDoneOut(id=done.id, day=item.day, index=body.index, kind=item.ref, done_on=done.done_on), created


async def rate_done(db: AsyncSession, user: User, child_id: uuid.UUID, done_id: uuid.UUID, body: FeelingIn) -> DoneOut:
    """Only in the current plan: a done mark of an older plan is not found."""
    plan = await current_plan_of(db, user, child_id)
    row = await repository.done_with_item(db, done_id, child_id, plan.id)
    if row is None:
        raise AppError(404, "not_found")
    done, item = row
    done.feeling = body.feeling
    await db.commit()
    return await _out(db, plan, done, item)


async def pause_today(db: AsyncSession, user: User, child_id: uuid.UUID) -> None:
    """Only a day of the plan can be paused: there is nothing to move before it starts or after it ends."""
    plan = await _plan_to_tick(db, user, child_id)
    day, _ = await plan_day_today(db, plan)
    if day is None:
        raise AppError(404, "no_task_today")
    await repository.add_pause(db, plan.id, datetime.now(TASHKENT).date(), user.id)
    await db.commit()


async def resume_today(db: AsyncSession, user: User, child_id: uuid.UUID) -> None:
    """The child feels better: the plan moves back by the day."""
    plan = await current_plan_of(db, user, child_id)
    today = datetime.now(TASHKENT).date()
    await repository.remove_pause(db, plan.id, today)
    await db.commit()


# ---------------------------------------------------------------- the daily question (spec §10)


async def question_on(db: AsyncSession, day: date) -> DailyQuestion:
    """The question of that day: the list in turn, the same for everyone (like dailyQuestionOn in the website)."""
    questions = sorted(await repository.active_questions(db), key=lambda q: int(q.id[1:]))
    if not questions:
        raise AppError(
            404, "no_daily_question"
        )  # the list is not loaded: uv run python -m app.cli load-daily-questions
    return questions[(day - date(1970, 1, 1)).days % len(questions)]


async def todays_question(db: AsyncSession, user: User, child_id: uuid.UUID) -> DailyOut:
    """With the answer, so that the page can show it and the parent can change it."""
    await get_visible_child(db, user, child_id)
    today = datetime.now(TASHKENT).date()
    q = await question_on(db, today)
    answer = await repository.answer_on(db, child_id, today)
    return DailyOut(date=today, question_id=q.id, text=q.text, options=q.options, answer=answer)


async def answer_question(db: AsyncSession, user: User, child_id: uuid.UUID, body: DailyIn) -> None:
    """Only today's question: a page left open overnight still shows the one of yesterday."""
    await get_visible_child(db, user, child_id)
    today = datetime.now(TASHKENT).date()
    q = await question_on(db, today)
    if body.question_id != q.id:
        raise AppError(409, "not_todays_question")
    if body.value not in [o["value"] for o in q.options]:
        raise AppError(422, "invalid_answer")
    await repository.upsert_answer(db, child_id, q.id, today, body.value, user.id)
    await db.commit()


# ---------------------------------------------------------------- videos for offline use (spec §8)


async def offline_videos(db: AsyncSession, user: User, child_id: uuid.UUID, lang: Lang | None) -> list[OfflineVideo]:
    """The links live as long as the week they are for, so that a phone can download them when it has Wi-Fi."""
    plan = await current_plan_of(db, user, child_id)
    await require_pro(db, child_id, free_allows=settings.free_offline_videos)
    lang = lang or (await get_visible_child(db, user, child_id)).lang
    today = datetime.now(TASHKENT).date()
    dates = day_dates(plan.start_date, await paused_dates(db, plan))
    days = [d for d, on in enumerate(dates) if today <= on < today + timedelta(days=7)]
    videos = await repository.upcoming_videos(db, plan.id, days, VideoLang(lang.value))
    expires = datetime.now(UTC) + storage.OFFLINE_TTL
    return [
        OfflineVideo(
            exercise_id=v.exercise_id,
            lang=v.lang,
            duration_s=v.duration_s,
            cache_key=v.storage_key,
            url=storage.download_url(v.storage_key, storage.OFFLINE_TTL),
            expires_at=expires,
        )
        for v in videos
    ]


# ---------------------------------------------------------------- server command


async def load_daily_questions(db: AsyncSession) -> int:
    """Add or update every question of daily.json. One that left the file is kept, inactive: old answers use it."""
    rows = [{**q, "active": True} for q in json.loads(DAILY.read_text("utf-8"))]
    await repository.upsert_questions(db, rows)
    await repository.hide_questions_except(db, [r["id"] for r in rows])
    await db.commit()
    return len(rows)
