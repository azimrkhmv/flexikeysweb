"""What went wrong in somebody's browser, as one line in the server's log (B169): we see slow loading here instead of
hearing about it from parents. Nothing is stored, and nothing in the line says who it was."""

import logging
import re
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import Field
from redis.asyncio import Redis

from app.core.errors import AppError
from app.core.redis import get_redis
from app.core.schemas import ApiModel

router = APIRouter(tags=["client-log"])
log = logging.getLogger("app.client")

PER_IP_PER_MINUTE = 10
AN_ID = re.compile(r"[^/]*[0-9][^/]{7,}|[^/]{25,}")  # a uuid, a token, a key: never a page's own name


class ClientLogIn(ApiModel):
    kind: Literal["slow_load"]  # the page showed "Still loading"
    path: str = Field(min_length=1, max_length=300)  # the page's path; ids are replaced here too
    ms: int = Field(ge=0, le=3_600_000)  # how long it had been loading


def clean_path(raw: str) -> str:
    """The path with every id as [id], without a query, and only plain characters (no line breaks into the log)."""
    path = re.split(r"[?#]", raw, maxsplit=1)[0]
    parts = ("[id]" if AN_ID.fullmatch(p) else re.sub(r"[^A-Za-z0-9_\[\]-]", "", p) for p in path.split("/"))
    return "/".join(parts)[:120]


@router.post("/client-log", status_code=204)
async def client_log(body: ClientLogIn, request: Request, redis: Annotated[Redis, Depends(get_redis)]) -> Response:
    """One report from the website, signed in or not. 429 too_many_requests past 10 a minute from one address."""
    ip = request.client.host if request.client else "unknown"
    key = f"client-log:ip:{ip}"
    n = int(await redis.incr(key))
    if n == 1:
        await redis.expire(key, 60)
    if n > PER_IP_PER_MINUTE:
        raise AppError(429, "too_many_requests")
    log.warning("client %s path=%s ms=%d", body.kind, clean_path(body.path), body.ms)
    return Response(status_code=204)
