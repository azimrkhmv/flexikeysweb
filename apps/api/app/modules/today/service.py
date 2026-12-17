"""Daily use, for the other modules: the daily question list, and what its answers change (spec §10)."""

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.today.models import DailyAnswer, DailyQuestion

DAILY = Path(__file__).parents[2] / "content" / "daily.json"  # from apps/web/src/content/daily.ts


async def load_daily_questions(db: AsyncSession) -> int:
    """Add or update every question of daily.json. One that left the file is kept, inactive: old answers use it."""
    rows = [{**q, "active": True} for q in json.loads(DAILY.read_text("utf-8"))]
    stmt = insert(DailyQuestion).values(rows)
    changed = {k: stmt.excluded[k] for k in ("text", "options", "updates", "active")}
    await db.execute(stmt.on_conflict_do_update(index_elements=["id"], set_=changed | {"updated_at": func.now()}))
    await db.execute(
        update(DailyQuestion)
        .where(DailyQuestion.id.not_in([r["id"] for r in rows]), DailyQuestion.active)
        .values(active=False)
    )
    await db.commit()
    return len(rows)


async def daily_updates(db: AsyncSession, child_id: uuid.UUID, since: datetime) -> dict[str, Any]:
    """The intake answers that daily answers given after `since` change: question id -> the newest answer.
    ponytail: the newest answer wins; a steadier rule (for example 3 answers in a row) if one bad day moves too much."""
    rows = await db.execute(
        select(DailyQuestion.updates, DailyAnswer.value)
        .join(DailyQuestion, DailyAnswer.question_id == DailyQuestion.id)
        .where(DailyAnswer.child_id == child_id, DailyAnswer.updated_at > since, DailyQuestion.updates.is_not(None))
        .order_by(DailyAnswer.asked_on)
    )
    return {str(question): value for question, value in rows if value is not None}
