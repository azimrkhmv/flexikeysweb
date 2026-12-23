"""The address for reports from the browser (B169). The rules are in service.py."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from redis.asyncio import Redis

from app.core.redis import get_redis
from app.modules.client_log import service
from app.modules.client_log.schemas import ClientLogIn

router = APIRouter(tags=["client-log"])


@router.post("/client-log", status_code=204)
async def client_log(body: ClientLogIn, request: Request, redis: Annotated[Redis, Depends(get_redis)]) -> Response:
    """One report from the website, signed in or not. 429 too_many_requests past 10 a minute from one address."""
    ip = request.client.host if request.client else "unknown"
    await service.client_log(redis, ip, body)
    return Response(status_code=204)
