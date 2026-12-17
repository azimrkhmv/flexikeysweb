import asyncio

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.errors import problem
from app.modules.health.service import CHECKS, run_check

router = APIRouter(tags=["health"])


@router.get("/healthz")
async def healthz() -> dict[str, str]:
    """The process is up. Says nothing about the database; that is /readyz."""
    return {"status": "ok"}


@router.get("/readyz", response_model=None)
async def readyz() -> dict[str, object] | JSONResponse:
    """Ready to serve: the database and Redis both answer. 503 otherwise, so traffic waits."""
    results = dict(zip(CHECKS, await asyncio.gather(*(run_check(c) for c in CHECKS.values())), strict=True))
    if all(v == "ok" for v in results.values()):
        return {"status": "ok", "checks": results}
    return problem(503, "not_ready", checks=results)
