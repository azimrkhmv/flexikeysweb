"""The background worker (ARQ): jobs that run on a schedule or after a request, outside the server.

Run: `uv run arq app.worker.WorkerSettings` (Docker Compose starts it as `worker`). New job = an async function
here, listed in `functions` (run on request) or `cron_jobs` (run on schedule).
"""

import uuid
from datetime import UTC, datetime
from typing import Any, ClassVar

from arq import cron
from arq.connections import RedisSettings

from app.core import logs
from app.core.db import SessionLocal
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.assistant.ai import make_ai
from app.modules.auth.sms import get_sms
from app.modules.kits import service as kits
from app.modules.places import reminders
from app.modules.plans import refine
from app.modules.play import tries
from app.modules.privacy.service import purge_files

logs.hide_values()  # arq writes a failed job's error into the log (B195); logs.setup() would write its lines twice

HEARTBEAT_KEY = "worker:heartbeat"


async def heartbeat(ctx: dict[str, Any]) -> str:
    """Every minute: write the time, so anyone can check the worker is alive and on schedule."""
    now = datetime.now(UTC).isoformat()
    await ctx["redis"].set(HEARTBEAT_KEY, now)
    return now


async def clean_old_tries(ctx: dict[str, Any]) -> str:
    """Every night: tries older than 90 days are deleted, whole months at once (A6.2)."""
    async with SessionLocal() as db:
        dropped = await tries.clean(db, datetime.now(TASHKENT).date())
    return f"dropped {len(dropped)} months"


async def remind_visits(ctx: dict[str, Any]) -> str:
    """Every 5 minutes: visit reminders 1 day and 2 hours before (A10.5; no SMS for now, G10)."""
    async with SessionLocal() as db:
        handled = await reminders.send_due(db, get_sms(), datetime.now(UTC))
    return f"handled {handled} reminders"


async def purge_deleted_files(ctx: dict[str, Any]) -> str:
    """Every night: the files of deleted children leave storage (A12.2)."""
    async with SessionLocal() as db:
        return f"removed {await purge_files(db)} files"


async def clear_old_kit_orders(ctx: dict[str, Any]) -> str:
    """Every night: finished Home Kit orders of deleted families lose the phone, address and allergy answer (B187)."""
    async with SessionLocal() as db:
        return f"cleared {await kits.forget_deleted_families(db)} orders"


async def refine_plan(ctx: dict[str, Any], child_id: str, plan_id: str) -> str:
    """After a finished questionnaire (B169) or a therapist's form (B176): the AI's choice for the new plan, 30 s at
    most for each AI call."""
    return await refine.refine(uuid.UUID(child_id), uuid.UUID(plan_id), make_ai(timeout=30))


class WorkerSettings:
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
    functions: ClassVar[list[Any]] = [refine_plan]
    cron_jobs: ClassVar[list[Any]] = [
        cron(heartbeat, second=0, run_at_startup=True),
        cron(clean_old_tries, hour=22, minute=0, second=0),  # 03:00 in Tashkent
        cron(remind_visits, minute=set(range(0, 60, 5)), second=30),
        cron(purge_deleted_files, hour=22, minute=30, second=0),  # 03:30 in Tashkent
        cron(clear_old_kit_orders, hour=22, minute=45, second=0),  # 03:45 in Tashkent
    ]
