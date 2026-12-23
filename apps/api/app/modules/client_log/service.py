"""What went wrong in somebody's browser, as one line in the server's log (B169): we see slow loading here instead of
hearing about it from parents. Nothing is stored, and nothing in the line says who it was."""

import logging
import re

from redis.asyncio import Redis

from app.core.errors import AppError
from app.modules.client_log.schemas import ClientLogIn

PER_IP_PER_MINUTE = 10
AN_ID = re.compile(r"[^/]*[0-9][^/]{7,}|[^/]{25,}")  # a uuid, a token, a key: never a page's own name

log = logging.getLogger("app.client")


def clean_path(raw: str) -> str:
    """The path with every id as [id], without a query, and only plain characters (no line breaks into the log)."""
    path = re.split(r"[?#]", raw, maxsplit=1)[0]
    parts = ("[id]" if AN_ID.fullmatch(p) else re.sub(r"[^A-Za-z0-9_\[\]-]", "", p) for p in path.split("/"))
    return "/".join(parts)[:120]


async def client_log(redis: Redis, ip: str, body: ClientLogIn) -> None:
    """Counted per ip address, because anybody can send a report without signing in."""
    key = f"client-log:ip:{ip}"
    n = int(await redis.incr(key))
    if n == 1:
        await redis.expire(key, 60)
    if n > PER_IP_PER_MINUTE:
        raise AppError(429, "too_many_requests")
    log.warning("client %s path=%s ms=%d", body.kind, clean_path(body.path), body.ms)
