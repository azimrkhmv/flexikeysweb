"""The addresses of the admin console (A13.8), and the flags and feedback for everyone signed in. The rules are in
service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Admin
from app.modules.auth.session import CurrentUser
from app.modules.console import service
from app.modules.console.schemas import AdminUser, AuditOut, FeedbackIn, FeedbackOut, FlagChange, FlagOut, Overview

router = APIRouter(prefix="/admin", tags=["admin"])
flags_router = APIRouter(tags=["admin"])


@router.get("/users")
async def users(
    _: Admin,
    db: Annotated[AsyncSession, Depends(get_session)],
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[AdminUser]:
    """Everyone, newest first."""
    return await service.users(db, limit, offset)


@router.get("/overview")
async def overview(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> Overview:
    return await service.overview(db)


@router.get("/audit-logs")
async def audit_logs(
    _: Admin,
    db: Annotated[AsyncSession, Depends(get_session)],
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    target: uuid.UUID | None = None,
) -> list[AuditOut]:
    """Newest first; `target` keeps one person's, child's or order's entries."""
    return await service.audit_logs(db, limit, target)


@flags_router.get("/flags")
async def flags(_: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> dict[str, bool]:
    """Which features are on, for every signed-in person."""
    return await service.flags(db)


@router.get("/feature-flags")
async def feature_flags(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[FlagOut]:
    return await service.feature_flags(db)


@router.put("/feature-flags")
async def set_flag(body: FlagChange, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> FlagOut:
    """404 for a flag that does not exist. The change goes into the audit log."""
    return await service.set_flag(db, admin, body)


@flags_router.post("/feedback", status_code=204)
async def send_feedback(
    body: FeedbackIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """Anyone signed in tells the team something (the pilot's feedback box)."""
    await service.send_feedback(db, user, body)
    return Response(status_code=204)


@router.get("/feedback")
async def feedback(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[FeedbackOut]:
    """Every message, newest first."""
    return await service.feedback(db)
