"""Two things at the same moment: a change that is made but not committed yet while a request arrives."""

import asyncio
import threading
from collections.abc import Awaitable, Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import SessionLocal

WAITS = text("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")


def during[T](client: TestClient, work: Callable[[AsyncSession], Awaitable[Any]], request: Callable[[], T]) -> T:
    """Sends `request` when `work` is done but not committed, and commits when the request waits for a lock in the
    database. A request that answers without waiting fails the test: nothing happened at the same moment then."""
    done, answered = threading.Event(), threading.Event()

    async def waits() -> bool:
        async with SessionLocal() as db:
            return bool(await db.scalar(WAITS))

    async def first() -> bool:
        """Whether the request waited."""
        async with SessionLocal() as db:
            await db.execute(text("SET LOCAL lock_timeout = '10s'"))  # `work` itself must not hang
            await work(db)
            await db.flush()
            done.set()
            for _ in range(200):
                if answered.is_set() or await waits():
                    break
                await asyncio.sleep(0.05)
            else:
                raise AssertionError("the request neither waited nor answered")
            waited = not answered.is_set()
            await db.commit()
            return waited

    def second() -> T:
        try:
            return request()
        finally:
            answered.set()

    with ThreadPoolExecutor(2) as pool:
        running = pool.submit(client.portal.call, first)  # type: ignore[union-attr]
        while not done.wait(0.1):
            if running.done():
                running.result()  # `work` failed: show its own error
        response = pool.submit(second)
        waited = running.result(timeout=20)
        answer = response.result(timeout=20)
        assert waited, f"the request did not wait for the first change; it answered {answer!r}"
        return answer
