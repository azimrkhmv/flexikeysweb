"""The database queries of the child's games: settings, tries, levels, sittings, My Voice cards, the monthly parts."""

import uuid
from collections.abc import Sequence
from datetime import date, datetime
from typing import Any

from sqlalchemy import Row, delete, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection, AsyncSession

from app.modules.intake.models import IntakeAnswer, IntakeRound
from app.modules.play.models import (
    AccessProfile,
    AreaTier,
    GamePlayed,
    GameSession,
    Outcome,
    PlayCheckRun,
    SkillArea,
    SkillLevel,
    SkillSnapshot,
    Try,
    VoiceCard,
)

# ---------------------------------------------------------------- settings, open tiers, play check, games


async def tiers(db: AsyncSession, child_id: uuid.UUID) -> list[AreaTier]:
    """Only the areas with more than Seed open have a row."""
    query = select(AreaTier).where(AreaTier.child_id == child_id)
    return list(await db.scalars(query))


async def recent_access_events(db: AsyncSession, child_id: uuid.UUID, limit: int) -> list[bool]:
    """For each of the latest tries, newest first: was it an access event?"""
    query = select(Try.access_event).where(Try.child_id == child_id).order_by(Try.ts.desc()).limit(limit)
    return list(await db.scalars(query))


async def upsert_access(db: AsyncSession, child_id: uuid.UUID, values: dict[str, Any]) -> None:
    """A child has one row of access settings."""
    stmt = insert(AccessProfile).values(child_id=child_id, **values)
    await db.execute(stmt.on_conflict_do_update(index_elements=[AccessProfile.child_id], set_=values))


async def latest_run(db: AsyncSession, child_id: uuid.UUID) -> PlayCheckRun | None:
    """The play check that was started last, open or closed."""
    query = select(PlayCheckRun).where(PlayCheckRun.child_id == child_id).order_by(PlayCheckRun.created_at.desc())
    return await db.scalar(query.limit(1))


async def seconds_on(db: AsyncSession, child_id: uuid.UUID, day: date) -> int:
    """The game time of all sittings of this day together."""
    query = select(func.coalesce(func.sum(GameSession.seconds_played), 0)).where(
        GameSession.child_id == child_id, GameSession.day == day
    )
    return int(await db.scalar(query) or 0)


async def games_played(db: AsyncSession, child_id: uuid.UUID) -> list[GamePlayed]:
    """Every kind of game this child ever played."""
    query = select(GamePlayed).where(GamePlayed.child_id == child_id)
    return list(await db.scalars(query))


# ---------------------------------------------------------------- tries and what they change


async def skill_levels(db: AsyncSession, child_id: uuid.UUID, *, lock: bool = False) -> list[SkillLevel]:
    """The areas that already have a level. lock: until the commit, a second one that locks them waits here and then
    reads what the first one saved."""
    query = select(SkillLevel).where(SkillLevel.child_id == child_id).order_by(SkillLevel.area)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    return list(await db.scalars(query))


async def add_first_levels(db: AsyncSession, child_id: uuid.UUID, thetas: dict[SkillArea, float]) -> None:
    """A level that another request made meanwhile stays as it is."""
    rows = [{"child_id": child_id, "area": a, "theta": thetas[a], "n_trials": 0} for a in sorted(thetas)]
    await db.execute(insert(SkillLevel).values(rows).on_conflict_do_nothing())


async def last_finished_round(db: AsyncSession, child_id: uuid.UUID) -> IntakeRound | None:
    """The newest round of questions that the family finished."""
    query = (
        select(IntakeRound)
        .where(IntakeRound.child_id == child_id, IntakeRound.completed_at.is_not(None))
        .order_by(IntakeRound.number.desc())
        .limit(1)
    )
    return await db.scalar(query)


async def plain_answers(db: AsyncSession, round_id: uuid.UUID | None) -> dict[str, Any]:
    """The answers that are stored without encryption. No round: no answers."""
    query = select(IntakeAnswer.question_id, IntakeAnswer.value).where(IntakeAnswer.round_id == round_id)
    return {question: value for question, value in await db.execute(query)}


async def count_clean_tries(db: AsyncSession, child_id: uuid.UUID, games: Sequence[str], since: datetime | None) -> int:
    """The tries of these games that count for a level; without `since` all that are still kept."""
    query = (
        select(func.count())
        .select_from(Try)
        .where(
            Try.child_id == child_id,
            Try.game.in_(games),
            Try.access_event.is_(False),  # product rule 5
            Try.outcome != Outcome.skipped,
        )
    )
    if since is not None:
        query = query.where(Try.ts >= since)
    return int(await db.scalar(query) or 0)


async def can_do_tries(
    db: AsyncSession, child_id: uuid.UUID, games: Sequence[str], since: datetime
) -> Sequence[Row[str, int | None, int | None, Outcome, int | None]]:
    """Game, tier, step, outcome and response time of the clean skill-game tries since then."""
    query = select(Try.game, Try.tier, Try.step, Try.outcome, Try.response_ms).where(
        Try.child_id == child_id,
        Try.game.in_(games),
        Try.level == 0,  # skill games: their steps have the "can do" sentences
        Try.tier.is_not(None),
        Try.step.is_not(None),
        Try.access_event.is_(False),  # product rule 5
        Try.outcome != Outcome.skipped,
        Try.ts >= since,
    )
    return (await db.execute(query)).all()


async def upsert_snapshot(
    db: AsyncSession, child_id: uuid.UUID, area: SkillArea, week: date, values: dict[str, Any]
) -> None:
    """One row per area and week: a later batch of the same week takes its place."""
    stmt = insert(SkillSnapshot).values(child_id=child_id, area=area, week_start=week, **values)
    await db.execute(
        stmt.on_conflict_do_update(
            index_elements=[SkillSnapshot.child_id, SkillSnapshot.area, SkillSnapshot.week_start], set_=values
        )
    )


async def session_ids(db: AsyncSession, child_id: uuid.UUID) -> list[uuid.UUID]:
    """Every sitting of this child."""
    query = select(GameSession.id).where(GameSession.child_id == child_id)
    return list(await db.scalars(query))


async def add_tries(db: AsyncSession, rows: list[dict[str, Any]]) -> set[uuid.UUID]:
    """Returns the ids that are new; a try that is already there stays as it is."""
    stmt = insert(Try).values(rows).on_conflict_do_nothing(index_elements=["id", "ts"]).returning(Try.id)
    return set(await db.scalars(stmt))


async def upsert_game_played(
    db: AsyncSession, child_id: uuid.UUID, game: str, first_played: date, top_level: int
) -> None:
    """Keeps the earliest day and the highest level, so late tries from an offline device cannot spoil them."""
    stmt = insert(GamePlayed).values(child_id=child_id, game=game, first_played=first_played, top_level=top_level)
    await db.execute(
        stmt.on_conflict_do_update(
            index_elements=[GamePlayed.child_id, GamePlayed.game],
            set_={
                "first_played": func.least(GamePlayed.first_played, stmt.excluded.first_played),
                "top_level": func.greatest(GamePlayed.top_level, stmt.excluded.top_level),
            },
        )
    )


# ---------------------------------------------------------------- My Voice cards


async def cards_of(db: AsyncSession, child_id: uuid.UUID) -> list[VoiceCard]:
    """Oldest first."""
    query = select(VoiceCard).where(VoiceCard.child_id == child_id).order_by(VoiceCard.created_at)
    return list(await db.scalars(query))


async def card_count(db: AsyncSession, child_id: uuid.UUID) -> int:
    """For the limit of cards per child."""
    query = select(func.count()).select_from(VoiceCard).where(VoiceCard.child_id == child_id)
    return await db.scalar(query) or 0


# ---------------------------------------------------------------- the progress panel


async def snapshots(db: AsyncSession, child_id: uuid.UUID) -> list[SkillSnapshot]:
    """Every week of every area, in no order."""
    query = select(SkillSnapshot).where(SkillSnapshot.child_id == child_id)
    return list(await db.scalars(query))


async def try_counts(db: AsyncSession, child_id: uuid.UUID, since: datetime) -> Sequence[Row[str, int, int]]:
    """For each game: all tries since then, and how many of them were access events."""
    query = (
        select(Try.game, func.count(), func.count().filter(Try.access_event.is_(True)))
        .where(Try.child_id == child_id, Try.ts >= since)
        .group_by(Try.game)
    )
    return (await db.execute(query)).all()


# ---------------------------------------------------------------- the monthly parts of the tries table


async def add_part(db: AsyncSession | AsyncConnection, table: str, start: date, end: date) -> None:
    """A part for the tries from `start` up to, but not with, `end`. Nothing happens if it exists."""
    query = text(f"create table if not exists {table} partition of tries for values from ('{start}') to ('{end}')")
    await db.execute(query)


async def drop_part(db: AsyncSession | AsyncConnection, table: str) -> None:
    """The part and every try in it."""
    await db.execute(text(f"drop table if exists {table}"))


async def part_names(db: AsyncSession) -> list[str]:
    """The table names of the parts, in no order."""
    query = text(
        "select c.relname from pg_inherits i join pg_class c on c.oid = i.inhrelid "
        "join pg_class p on p.oid = i.inhparent where p.relname = 'tries'"
    )
    return list(await db.scalars(query))


async def remove_tries_before(db: AsyncSession, moment: datetime) -> None:
    """For the part on the edge: its newer tries stay."""
    await db.execute(delete(Try).where(Try.ts < moment))
