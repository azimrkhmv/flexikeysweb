"""Two things at the same moment: a change that is made but not committed yet while a request arrives."""

import asyncio
import threading
from collections.abc import Awaitable, Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import SessionLocal

WAITS = text("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")


def during(
    client: TestClient, work: Callable[[AsyncSession], Awaitable[Any]], request: Callable[[], Response]
) -> Response:
    """Sends `request` when `work` is done but not committed. The commit comes only when the request waits for a lock in
    the database, or has its answer already."""
    done, answered = threading.Event(), threading.Event()

    async def waits() -> bool:
        async with SessionLocal() as db:
            return bool(await db.scalar(WAITS))

    async def first() -> None:
        async with SessionLocal() as db:
            await work(db)
            await db.flush()
            done.set()
            for _ in range(200):
                if answered.is_set() or await waits():
                    break
                await asyncio.sleep(0.05)
            else:
                raise AssertionError("the request neither waited nor answered")
            await db.commit()

    def second() -> Response:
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
        running.result(timeout=20)
        return response.result(timeout=20)
