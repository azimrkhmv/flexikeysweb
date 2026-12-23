"""The admin console's lists (A13.8): people, the overview numbers with service health, the audit log, feature flags,
feedback. Admins only (with the second step); the flags themselves are read by everyone signed in, and everyone signed
in can send feedback."""

import asyncio
import uuid
from datetime import UTC, date, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.models import Role, User
from app.modules.audit import service as audit
from app.modules.console import repository
from app.modules.console.models import FLAGS, FeatureFlag, Feedback
from app.modules.console.schemas import (
    AdminUser,
    AuditOut,
    FeedbackIn,
    FeedbackOut,
    FlagChange,
    FlagOut,
    Health,
    Overview,
)
from app.modules.health.service import CHECKS, run_check

AI_DAYS = 14  # the overview's AI chart


async def _flags(db: AsyncSession) -> dict[str, bool]:
    """Every known flag: what an admin stored, else its default."""
    stored = {f.key: f.enabled for f in await repository.stored_flags(db)}
    return {k: stored.get(k, on) for k, (on, _) in FLAGS.items()}


async def users(db: AsyncSession, limit: int, offset: int) -> list[AdminUser]:
    """The team finds a person's account here."""
    return [AdminUser.model_validate(u, from_attributes=True) for u in await repository.people(db, limit, offset)]


async def overview(db: AsyncSession) -> Overview:
    """The queries run one after the other, because they share one connection; each health check has its own."""
    now = datetime.now(UTC)
    by_role = await repository.ai_calls_by_role(db)
    by_day = await repository.ai_calls_by_day(db, now - timedelta(days=AI_DAYS))
    checks = await asyncio.gather(*(run_check(c) for c in CHECKS.values()))
    ok = dict(zip(CHECKS, (r == "ok" for r in checks), strict=True))
    return Overview(
        users=await repository.user_count(db),
        children=await repository.child_count(db),
        paying=await repository.paying_families(db, now),
        sessions_week=await repository.sessions_since(db, (now - timedelta(days=7)).date()),
        ai_questions_by_role={Role(r).value: n for r, n in by_role},
        ai_questions_by_day={
            (d if isinstance(d, date) else date.fromisoformat(str(d))).isoformat(): n for d, n in by_day
        },
        health=Health(database=ok["db"], redis=ok["redis"]),
    )


async def audit_logs(db: AsyncSession, limit: int, target: uuid.UUID | None) -> list[AuditOut]:
    """Who changed what, so that the team can answer a question about it later."""
    return [AuditOut.model_validate(a, from_attributes=True) for a in await repository.audit_entries(db, limit, target)]


async def flags(db: AsyncSession) -> dict[str, bool]:
    """The website hides what is off, and the assistant refuses it (B193)."""
    return await _flags(db)


async def feature_flags(db: AsyncSession) -> list[FlagOut]:
    """With the description, so that an admin knows what a flag turns off."""
    now = await _flags(db)
    return [FlagOut(key=k, enabled=now[k], description=d) for k, (_, d) in FLAGS.items()]


async def set_flag(db: AsyncSession, admin: User, body: FlagChange) -> FlagOut:
    """Only a flag of FLAGS: a wrong key would be stored and change nothing."""
    if body.key not in FLAGS:
        raise AppError(404, "not_found")
    row = await db.get(FeatureFlag, body.key)
    if row is None:
        db.add(FeatureFlag(key=body.key, enabled=body.enabled))
    else:
        row.enabled = body.enabled
    audit.record(db, admin.id, "flag.changed", None, key=body.key, enabled=body.enabled)
    await db.commit()
    return FlagOut(key=body.key, enabled=body.enabled, description=FLAGS[body.key][1])


async def send_feedback(db: AsyncSession, user: User, body: FeedbackIn) -> None:
    """Kept with the page it was sent from, so that the team can look at the same screen."""
    db.add(Feedback(user_id=user.id, page=body.page, text=body.text.strip()))
    await db.commit()


async def feedback(db: AsyncSession) -> list[FeedbackOut]:
    """With the sender's contacts, so that the team can answer."""
    return [
        FeedbackOut(id=f.id, email=email, phone=phone, name=name, page=f.page, text=f.text, created_at=f.created_at)
        for f, email, phone, name in await repository.feedback_with_sender(db)
    ]
