"""Health checks, also shown on the admin console: do the database and Redis answer?"""

import asyncio
from collections.abc import Awaitable, Callable

from redis.asyncio import Redis
from sqlalchemy import text

from app.core.db import engine
from app.core.settings import settings


async def check_db() -> None:
    async with engine.connect() as conn:
        await conn.execute(text("select 1"))


async def check_redis() -> None:
    async with Redis.from_url(settings.redis_url, socket_connect_timeout=2) as r:
        await r.ping()


CHECKS: dict[str, Callable[[], Awaitable[None]]] = {"db": check_db, "redis": check_redis}


async def run_check(check: Callable[[], Awaitable[None]]) -> str:
    try:
        await asyncio.wait_for(check(), timeout=3)
        return "ok"
    except Exception:
        return "fail"
