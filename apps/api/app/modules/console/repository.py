"""The database queries of the admin console."""

import uuid
from collections.abc import Sequence
from datetime import date, datetime
from typing import Any

from sqlalchemy import Row, Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import Role, User
from app.modules.assistant.models import AiUsage
from app.modules.audit.models import AuditEntry
from app.modules.billing.models import FamilyPlan
from app.modules.children.models import Child
from app.modules.console.models import FeatureFlag, Feedback
from app.modules.play.models import GameSession


async def people(db: AsyncSession, limit: int, offset: int) -> list[User]:
    """Newest first; the id keeps the order the same from page to page."""
    query = select(User).order_by(User.created_at.desc(), User.id).limit(limit).offset(offset)
    return list(await db.scalars(query))


async def ai_calls_by_role(db: AsyncSession) -> Sequence[Row[Role, int]]:
    """Since the start, by the asker's role."""
    query = (
        select(User.role, func.count()).select_from(AiUsage).join(User, User.id == AiUsage.user_id).group_by(User.role)
    )
    return (await db.execute(query)).all()


async def ai_calls_by_day(db: AsyncSession, since: datetime) -> Sequence[Row[Any, int]]:
    """By the day in Tashkent; a day without a call is not in here."""
    day = func.date(func.timezone("Asia/Tashkent", AiUsage.created_at))
    query = select(day, func.count()).where(AiUsage.created_at >= since).group_by(day)
    return (await db.execute(query)).all()


async def _count(db: AsyncSession, stmt: Select[Any]) -> int:
    return await db.scalar(select(func.count()).select_from(stmt.subquery())) or 0


async def user_count(db: AsyncSession) -> int:
    """Every account, whatever its role."""
    return await _count(db, select(User.id))


async def child_count(db: AsyncSession) -> int:
    """The children of all families."""
    return await _count(db, select(Child.id))


async def paying_families(db: AsyncSession, now: datetime) -> int:
    """A trial does not count."""
    return await _count(db, select(FamilyPlan.family_id).where(FamilyPlan.paid_until > now))


async def sessions_since(db: AsyncSession, day: date) -> int:
    """Game sittings on this day or later."""
    return await _count(db, select(GameSession.id).where(GameSession.day >= day))


async def audit_entries(db: AsyncSession, limit: int, target: uuid.UUID | None) -> list[AuditEntry]:
    """Newest first; with `target` only the entries about that person, child or order."""
    query = select(AuditEntry).order_by(AuditEntry.created_at.desc()).limit(limit)
    if target is not None:
        query = query.where(AuditEntry.target_id == target)
    return list(await db.scalars(query))


async def stored_flags(db: AsyncSession) -> list[FeatureFlag]:
    """Only the flags an admin changed at least once."""
    query = select(FeatureFlag)
    return list(await db.scalars(query))


async def feedback_with_sender(db: AsyncSession) -> Sequence[Row[Feedback, str | None, str | None, str | None]]:
    """The newest 500 messages with the sender's email, phone and name, empty once the account is deleted."""
    query = (
        select(Feedback, User.email, User.phone, User.name)
        .outerjoin(User, User.id == Feedback.user_id)
        .order_by(Feedback.created_at.desc())
        .limit(500)
    )
    return (await db.execute(query)).all()
