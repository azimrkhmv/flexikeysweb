"""The progress panel (games spec 8 Nov 2026 §8, B89): a level 1-100 per skill area, its last 8 weeks, what the child
can do now and 4 weeks ago, and how hard its games are now (1-10, B239). For the family and for a therapist the child is
shared with (who also sees the tries, access events and open tier). Never a percentage, never a comparison with other
children (product rule 1)."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import User
from app.modules.billing.service import is_pro
from app.modules.children.service import get_visible_child
from app.modules.play import repository, scoring, skill
from app.modules.play.models import SkillArea
from app.modules.play.schemas import ProgressOut, TherapistProgressOut
from app.modules.play.service import speed_is_open, tier_tops
from app.modules.therapists.service import get_shared_child

# The areas people see, in this order: access never (it is a setting), speed only while open (§8.1).
SHOWN_AREAS = ("attention", "memory", "flexibility", "reasoning", "literacy", "numeracy", "speed")
THERAPIST_DAYS = 28  # the tries and access events a therapist sees: the last 4 weeks


def _kinds(area: str) -> list[str]:
    """The kinds of game that train this area."""
    return [k for k, a in skill.AREA_OF.items() if a == area]


async def _areas(db: AsyncSession, child_id: uuid.UUID) -> list[dict[str, Any]]:
    """The same numbers for the family and the therapist."""
    rows = {r.area: r for r in await repository.skill_levels(db, child_id)}
    first = await scoring.first_guesses(db, child_id, rows)
    snaps: dict[str, list[dict[str, Any]]] = {}
    for s in await repository.snapshots(db, child_id):
        top = (
            {"activity_id": s.top_activity_id, "tier": s.top_tier, "step": s.top_step}
            if s.top_activity_id and s.top_tier and s.top_step
            else None
        )
        snaps.setdefault(s.area.value, []).append(
            {"week_start": s.week_start, "theta": s.theta, "n": s.n_trials, "top": top}
        )
    tops = await tier_tops(db, child_id)
    this_week = skill.week_start(datetime.now(UTC))
    speed = await speed_is_open(db, child_id)
    pro = await is_pro(db, child_id)
    out = []
    for area in SHOWN_AREAS:
        if area == "speed" and not speed:
            continue
        row = rows.get(SkillArea(area))
        theta = row.theta if row else first[SkillArea(area)]
        mine = snaps.get(area, [])
        level = skill.shown_level(row.theta, row.n_trials) if row else None  # product rule 1
        h = skill.history(mine, this_week)
        latest = skill.snapshot_at(mine, this_week)
        out.append(
            {
                "area": SkillArea(area),
                "level": level,
                "best": skill.best_level(mine, level),
                "weeks": h["weeks"],
                "now": latest["top"] if latest else None,
                "before": h["before"],
                "top_tier": tops[area],
                "game_level": skill.played_level(theta, tops[area], pro, row.aim if row else None),
                "found_level": skill.played_level(theta, tops[area], pro),
                "set_by": row.aim_by if row and skill.still_set(row.n_trials, row.aim, row.aim_from) else None,
            }
        )
    return out


async def get_progress(db: AsyncSession, user: User, child_id: uuid.UUID) -> ProgressOut:
    """For every member of the family."""
    await get_visible_child(db, user, child_id)
    return ProgressOut.model_validate({"areas": await _areas(db, child_id)})


async def get_therapist_progress(db: AsyncSession, user: User, child_id: uuid.UUID) -> TherapistProgressOut:
    """A therapist also sees how often the touch itself was the problem (access events)."""
    await get_shared_child(db, user, child_id)
    areas = await _areas(db, child_id)
    since = datetime.now(UTC) - timedelta(days=THERAPIST_DAYS)
    counts = {game: (int(n), int(events or 0)) for game, n, events in await repository.try_counts(db, child_id, since)}
    for a in areas:
        mine = [counts.get(k, (0, 0)) for k in _kinds(a["area"].value)]
        a["tries"] = sum(n for n, _ in mine)
        a["access_events"] = sum(e for _, e in mine)
    return TherapistProgressOut.model_validate({"areas": areas})
