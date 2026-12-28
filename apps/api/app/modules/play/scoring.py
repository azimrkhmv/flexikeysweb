"""Storing the tries of a game (spec §7, §13), and what a batch of them changes: the games played, the skill levels,
the open tiers and this week's row of the progress panel."""

import uuid
from collections.abc import Mapping
from datetime import UTC, date, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.time import TASHKENT
from app.modules.accounts.models import User
from app.modules.children.service import get_visible_child
from app.modules.intake.bridge import rules_view
from app.modules.plans.service import mix_coming_days
from app.modules.play import repository, skill, tries
from app.modules.play.models import AreaTier, Outcome, SkillArea, SkillLevel
from app.modules.play.schemas import TriesStored, TryIn


async def first_guesses(
    db: AsyncSession, child_id: uuid.UUID, rows: Mapping[SkillArea, SkillLevel]
) -> dict[SkillArea, float]:
    """θ of the areas that have no row yet, not stored: from the ability answers of the latest finished intake round
    (spec §13, step 1). Reasoning and speed have no question: they start at the current θ of flexibility and
    attention (games spec §2.1). ponytail: a therapist's answers join here with A8.2 (they count twice)."""
    first: dict[SkillArea, float] = {}
    if len(rows) == len(skill.AREAS):
        return first
    last = await repository.last_finished_round(db, child_id)
    # the ability answers are never health answers, so the plain column has them
    plain = await repository.plain_answers(db, last.id if last else None)
    answers = rules_view(last.questionnaire if last else "p41", plain, datetime.now(TASHKENT).date())
    for area in sorted(skill.AREAS, key=lambda a: a in skill.START_FROM):  # areas with a question first
        if SkillArea(area) not in rows:
            if start := skill.START_FROM.get(area):
                base = SkillArea(start)
                first[SkillArea(area)] = rows[base].theta if base in rows else first[base]
            else:
                first[SkillArea(area)] = skill.starting_theta(area, answers)
    return first


async def skill_rows(db: AsyncSession, child_id: uuid.UUID, *, lock: bool = False) -> dict[SkillArea, SkillLevel]:
    """All areas; a missing one is stored with its first guess. lock: for a change of the levels, so that two devices
    wait for each other (B206)."""
    rows = {s.area: s for s in await repository.skill_levels(db, child_id, lock=lock)}
    if first := await first_guesses(db, child_id, rows):
        await repository.add_first_levels(db, child_id, first)
        rows = {s.area: s for s in await repository.skill_levels(db, child_id, lock=lock)}
    return rows


async def level_row(db: AsyncSession, child_id: uuid.UUID, area: SkillArea) -> SkillLevel:
    """One area, locked until the commit. Only this area's first guess is stored: the others may still get better
    answers from the family's questions."""
    rows = {s.area: s for s in await repository.skill_levels(db, child_id, lock=True)}
    if area not in rows:
        first = await first_guesses(db, child_id, rows)
        await repository.add_first_levels(db, child_id, {area: first[area]})
        rows = {s.area: s for s in await repository.skill_levels(db, child_id, lock=True)}
    return rows[area]


async def _note_games_played(db: AsyncSession, child_id: uuid.UUID, new: list[TryIn]) -> None:
    """The tries go after 90 days; which games the child knows must stay."""
    for game in {t.game for t in new}:  # first played, highest level tried: kept for good
        mine = [t for t in new if t.game == game]
        first_played = min(t.ts for t in mine).astimezone(TASHKENT).date()
        await repository.upsert_game_played(db, child_id, game, first_played, max(t.level for t in mine))


def _move_skills(levels: dict[SkillArea, SkillLevel], clean: list[TryIn]) -> None:
    """In the order in which they were played: each try counts a little less than the one before it."""
    for t in sorted(clean, key=lambda x: x.ts):
        area = skill.AREA_OF.get(t.game)
        if area is None:
            continue
        row = levels[SkillArea(area)]
        d = skill.try_difficulty(t.level, t.tier, t.step)
        correct = t.outcome == Outcome.correct
        if area == "speed":  # right only when it also came within its step's window (games spec §7.2)
            correct = skill.speed_correct(correct, t.response_ms, t.tier, t.step)
        row.theta = skill.elo(row.theta, row.n_trials, d, correct)
        if row.aim is not None:  # the level an adult picked goes on from there (B239)
            row.aim = skill.move_aim(row.aim, row.n_trials - (row.aim_from or 0), d, correct)
        row.n_trials += 1


async def _open_tiers(
    db: AsyncSession, child_id: uuid.UUID, levels: dict[SkillArea, SkillLevel], areas: set[str], now: datetime
) -> None:
    """After new clean tries: open the next tier of each area they moved, if θ and the tries allow (games spec §3.2).
    The clean tries counted are the area's since its top tier opened (all kept tries while only Seed is open)."""
    rows = {r.area: r for r in await repository.tiers(db, child_id)}
    for area in sorted(areas):
        row = rows.get(SkillArea(area))
        top = row.top_tier if row else 1
        if top >= 4:
            continue
        games = [k for k, a in skill.AREA_OF.items() if a == area]
        count = await repository.count_clean_tries(db, child_id, games, row.opened_at if row else None)
        new = skill.open_tiers(top, levels[SkillArea(area)].theta, count)
        if area != "speed":  # its answers count only within their time (games spec §7.2)
            recent = await repository.can_do_tries(db, child_id, games, now - timedelta(days=skill.CAN_DO_DAYS))
            right = [tier for _, tier, _, outcome, _ in recent if outcome == Outcome.correct and tier]
            new = max(new, skill.proven_tier(top, right))
        if new == top:
            continue
        if row:
            row.top_tier, row.opened_at = new, now
        else:
            db.add(AreaTier(child_id=child_id, area=SkillArea(area), top_tier=new, opened_at=now))


async def _write_snapshots(
    db: AsyncSession, child_id: uuid.UUID, levels: dict[SkillArea, SkillLevel], areas: set[str], now: datetime
) -> None:
    """After new clean tries: this week's row of each area they moved (games spec §8.2, the progress panel), with the
    hardest skill-game step that had at least 3 right clean tries in the last 14 days (Speed judged by its window)."""
    week = skill.week_start(now)
    since = now - timedelta(days=skill.CAN_DO_DAYS)
    for area in sorted(areas):
        games = [k for k, a in skill.AREA_OF.items() if a == area]
        done = [
            {
                "activity_id": f"{game}-skill",
                "tier": tier,
                "step": step,
                "correct": skill.speed_correct(outcome == Outcome.correct, ms, tier, step)
                if area == "speed"
                else outcome == Outcome.correct,
            }
            for game, tier, step, outcome, ms in await repository.can_do_tries(db, child_id, games, since)
        ]
        top = skill.top_step(done) or {}
        row = levels[SkillArea(area)]
        values = {
            "theta": row.theta,
            "n_trials": row.n_trials,
            "top_activity_id": top.get("activity_id"),
            "top_tier": top.get("tier"),
            "top_step": top.get("step"),
        }
        await repository.upsert_snapshot(db, child_id, SkillArea(area), week, values)


async def save_tries(db: AsyncSession, user: User, child_id: uuid.UUID, body: list[TryIn]) -> TriesStored:
    """Everything a batch changes is one commit. Only tries that are new go on, so a batch sent twice moves nothing."""
    await get_visible_child(db, user, child_id)
    now = datetime.now(UTC)
    once = {t.id: t for t in reversed(body)}  # the same try twice in one batch is one try, the first one (B207)
    keep = [t for t in once.values() if now - timedelta(days=tries.KEEP_DAYS) <= t.ts <= now + timedelta(days=1)]
    if not keep:
        return TriesStored(stored=0)
    for month in {date(t.ts.year, t.ts.month, 1) for t in keep}:
        await tries.add_month(db, month)
    sessions = {str(s) for s in await repository.session_ids(db, child_id)}
    rows = [
        {
            **t.model_dump(exclude={"session_id"}),
            "child_id": child_id,
            "session_id": uuid.UUID(t.session_id) if t.session_id in sessions else None,
        }
        for t in keep
    ]
    levels = await skill_rows(db, child_id, lock=True)  # before the tries: a second batch of this child waits here
    added = await repository.add_tries(db, rows)
    new = [t for t in keep if t.id in added]
    await _note_games_played(db, child_id, new)
    clean = [t for t in new if not t.access_event and t.outcome != Outcome.skipped]  # product rule 5
    _move_skills(levels, clean)
    moved = {a for t in clean if (a := skill.AREA_OF.get(t.game))}
    await _open_tiers(db, child_id, levels, moved, now)  # counts the tries, so after they are stored
    await _write_snapshots(db, child_id, levels, moved, now)
    if moved:
        await mix_coming_days(db, child_id)  # B239
    await db.commit()
    return TriesStored(stored=len(added))
