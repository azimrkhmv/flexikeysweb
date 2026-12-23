"""The AI's look at a new plan, after the request (B169).

Finishing the questionnaire answers at once with the rules' plan, and so does saving the therapist's form (B176). With
AI_PLAN on, the worker then asks the AI to choose inside the same rules (plans/ai_plan.py) and saves its choice as a new
plan. The rules' plan stays the current one when the AI is off, fails or picks nothing usable, when a newer plan came
meanwhile, and when the family already started: a done mark or a paused day belongs to the plan it was made on, and
would disappear with a new one.
"""

import asyncio
import logging
import uuid
from dataclasses import replace
from datetime import datetime

from arq import create_pool
from arq.connections import RedisSettings
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import SessionLocal
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.assistant.ai import Ai, over_budget
from app.modules.children.models import Child
from app.modules.plans import ai_plan, repository
from app.modules.plans.models import Plan
from app.modules.plans.service import ai_cost, create_plan, exercise_titles, library
from app.modules.therapists import form  # the module, not its functions: form.py imports this file too

log = logging.getLogger("app.plans")
QUEUE_TIMEOUT = 1  # seconds; the parent is waiting, and the plan is already saved


async def enqueue(child_id: uuid.UUID, plan_id: uuid.UUID) -> None:
    """Ask the worker (app/worker.py refine_plan). Never fails: without Redis the rules' plan simply stays. Only after
    the commit: the worker must find the plan, and nothing waits for Redis while the child is locked."""
    try:
        async with asyncio.timeout(QUEUE_TIMEOUT):
            pool = await create_pool(replace(RedisSettings.from_dsn(settings.redis_url), conn_retries=0))
            try:
                await pool.enqueue_job("refine_plan", str(child_id), str(plan_id), _job_id=f"refine_plan:{plan_id}")
            finally:
                await pool.aclose()
    except Exception as e:
        log.warning("refine_plan not queued for plan %s: %s", plan_id, type(e).__name__)


async def _untouched(db: AsyncSession, child_id: uuid.UUID, plan_id: uuid.UUID) -> Plan | None:
    """The plan, while it is still the child's newest one and nothing in it is done or paused."""
    plan = await repository.newest_plan(db, child_id)
    if plan is None or plan.id != plan_id or await repository.is_started(db, plan_id):
        return None
    return plan


async def refine(child_id: uuid.UUID, plan_id: uuid.UUID, ai: Ai) -> str:
    """Returns what happened, for the worker's log."""
    async with SessionLocal() as db:
        plan, child = await _untouched(db, child_id, plan_id), await db.get(Child, child_id)
        if plan is None or child is None or plan.round_id is None:
            return "skipped: started, replaced or gone"
        if not settings.ai_plan or await over_budget(db):
            return "skipped: the AI is off or over its budget"
        answers, health, therapist = await form.plan_inputs(db, child_id, plan.round_id)
        exercises, titles = await library(db), await exercise_titles(db)
    # No database session from here: the two AI calls may take a minute.
    choice, calls, sources = await ai_plan.choose(
        ai, answers, exercises, titles, birth_date=child.birth_date, start_date=datetime.now(TASHKENT).date(),
        lang=child.lang.value, health_consent=health, therapist=therapist,
    )  # fmt: skip
    if calls:
        async with SessionLocal() as db:
            db.add(ai_cost(child, calls))
            await db.commit()
    if choice is None:
        return "kept the rules' plan: no usable AI choice"
    async with SessionLocal() as db:
        # A done mark and a new plan point at the child, a paused day at the plan: saving one waits for these locks, or
        # these wait for it. So the check below stays true until the new plan is saved. The round: an answer that is
        # being saved is either in the new plan, or later than it (B220).
        child = await repository.lock_child(db, child_id)
        await repository.lock_round(db, plan.round_id)
        await repository.lock_plan(db, plan_id)
        plan = await _untouched(db, child_id, plan_id)
        if plan is None or child is None or plan.round_id is None:
            return "skipped: started, replaced or gone meanwhile"
        # The answers as they are now: the rules check the AI's choice against them once more.
        answers, health, therapist = await form.plan_inputs(db, child_id, plan.round_id)
        new = await create_plan(
            db, child, plan.round_id, answers, health, therapist, quick=bool(plan.quick), picked=(choice, sources)
        )
        if not new.engine_version.endswith("+ai"):  # nothing of the choice was allowed: the same plan again
            await db.rollback()
            return "kept the rules' plan: nothing in the AI's choice was allowed"
        await db.commit()
        return f"saved plan {new.id}"
