"""Child play on the server (spec §7, §13): access settings, play check runs, skill levels, sittings, game choice. What
a batch of tries changes is in scoring.py, the My Voice cards are in cards.py, the progress panel is in progress.py."""

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.time import TASHKENT
from app.modules.accounts.models import User
from app.modules.billing.service import is_pro
from app.modules.children.service import get_visible_child
from app.modules.play import repository, scoring, skill
from app.modules.play.models import (
    AccessProfile,
    GameSession,
    InputMode,
    PlayCheckRun,
    RunStatus,
    SkillArea,
    SkillLevel,
)
from app.modules.play.schemas import (
    AccessSettings,
    GameOut,
    GamesOut,
    Placement,
    RunChange,
    RunOut,
    SessionChange,
    SessionOut,
    SkillOut,
    SlotOut,
)


async def tier_tops(db: AsyncSession, child_id: uuid.UUID) -> dict[str, int]:
    """The highest open tier of each area; an area without a row has Seed (1) open."""
    rows = await repository.tiers(db, child_id)
    return {a: 1 for a in skill.AREAS} | {r.area.value: r.top_tier for r in rows}


async def speed_is_open(db: AsyncSession, child_id: uuid.UUID) -> bool:
    """Speed for this child now (games spec §7.1): their access settings and their latest 30 tries."""
    access = await db.get(AccessProfile, child_id)
    recent = await repository.recent_access_events(db, child_id, skill.SPEED_TRIES)
    settings = (
        {"input_mode": access.input_mode.value, "repeat_lock": access.repeat_lock, "release_ok": access.release_ok}
        if access
        else None
    )
    return skill.speed_open(settings, recent)


# ---------------------------------------------------------------- access settings


async def get_access(db: AsyncSession, user: User, child_id: uuid.UUID) -> AccessSettings:
    """No row means that the play check did not find them yet, so there is nothing to show."""
    await get_visible_child(db, user, child_id)
    row = await db.get(AccessProfile, child_id)
    if row is None:
        raise AppError(404, "no_access_settings")
    return AccessSettings.model_validate(row, from_attributes=True)


async def save_access(db: AsyncSession, user: User, child_id: uuid.UUID, body: AccessSettings) -> AccessSettings:
    """The settings and the child's access mode are one commit, so that they always say the same."""
    child = await get_visible_child(db, user, child_id)
    await repository.upsert_access(db, child_id, body.model_dump())
    mode = {InputMode.dwell: "dwell", InputMode.switch: "scan"}.get(body.input_mode, "touch")
    child.prefs = {**(child.prefs or {}), "access": mode}
    await db.commit()
    return body


# ---------------------------------------------------------------- play check runs


def _run_out(r: PlayCheckRun) -> RunOut:
    """The start of a run is the moment its row was made."""
    return RunOut(
        id=r.id,
        status=r.status,
        stage=r.stage,
        helped_by_adult=r.helped_by_adult,
        started_at=r.created_at,
        finished_at=r.finished_at,
    )


async def start_run(db: AsyncSession, user: User, child_id: uuid.UUID) -> RunOut:
    """Always a new run: an earlier one stays as it is."""
    await get_visible_child(db, user, child_id)
    run = PlayCheckRun(child_id=child_id, status=RunStatus.open, stage=1, helped_by_adult=False)
    db.add(run)
    await db.commit()
    await db.refresh(run)
    return _run_out(run)


async def latest_run(db: AsyncSession, user: User, child_id: uuid.UUID) -> RunOut:
    """Only the newest one tells where the child is now."""
    await get_visible_child(db, user, child_id)
    run = await repository.latest_run(db, child_id)
    if run is None:
        raise AppError(404, "no_play_check")
    return _run_out(run)


async def change_run(db: AsyncSession, user: User, child_id: uuid.UUID, run_id: uuid.UUID, body: RunChange) -> RunOut:
    """Only an open run changes, so a finished or stopped one stays a true record."""
    await get_visible_child(db, user, child_id)
    run = await db.get(PlayCheckRun, run_id)
    if run is None or run.child_id != child_id:  # product rule 6
        raise AppError(404, "not_found")
    if run.status != RunStatus.open:
        raise AppError(409, "play_check_closed")
    if body.stage is not None:
        run.stage = body.stage
    if body.helped_by_adult is not None:
        run.helped_by_adult = body.helped_by_adult
    if body.status is not None and body.status != RunStatus.open:
        run.status = body.status
        run.finished_at = datetime.now(UTC)
    await db.commit()
    return _run_out(run)


# ---------------------------------------------------------------- skill levels


async def get_skills(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[SkillOut]:
    """A GET that may write: a new child's first guess is stored here."""
    await get_visible_child(db, user, child_id)
    return await _skills_out(db, child_id, await scoring.skill_rows(db, child_id))


async def _skills_out(db: AsyncSession, child_id: uuid.UUID, rows: dict[SkillArea, SkillLevel]) -> list[SkillOut]:
    """Commits: the rows may hold a first guess or a correction that is not stored yet."""
    tops = await tier_tops(db, child_id)
    await db.commit()
    return [
        SkillOut(area=a, theta=r.theta, n_trials=r.n_trials, top_tier=tops[a.value], aim=r.aim)
        for a, r in sorted(rows.items())
    ]


async def place(db: AsyncSession, user: User, child_id: uuid.UUID, body: Placement) -> list[SkillOut]:
    """What the child just did says more than an answer in the questions, so it corrects the first guess."""
    await get_visible_child(db, user, child_id)
    rows = await scoring.skill_rows(db, child_id, lock=True)
    for area, bucket in body.buckets.items():
        rows[area].theta = skill.corrected(rows[area].theta, bucket)
    return await _skills_out(db, child_id, rows)


# ---------------------------------------------------------------- game sessions and game choice


async def seconds_today(db: AsyncSession, child_id: uuid.UUID) -> int:
    """The day changes at midnight in Tashkent."""
    return await repository.seconds_on(db, child_id, datetime.now(TASHKENT).date())


async def _session_out(db: AsyncSession, s: GameSession) -> SessionOut:
    """The time left counts all of today's sittings, not only this one."""
    left = max(0, skill.GAME_LIMIT_S - await seconds_today(db, s.child_id))
    return SessionOut(id=s.id, day=s.day, seconds_played=s.seconds_played, seconds_left_today=left)


async def start_session(db: AsyncSession, user: User, child_id: uuid.UUID) -> SessionOut:
    """No new sitting once the day's limit is played."""
    await get_visible_child(db, user, child_id)
    if await seconds_today(db, child_id) >= skill.GAME_LIMIT_S:
        raise AppError(409, "daily_limit")
    s = GameSession(child_id=child_id, day=datetime.now(TASHKENT).date(), seconds_played=0)
    db.add(s)
    await db.commit()
    await db.refresh(s)
    return await _session_out(db, s)


async def update_session(
    db: AsyncSession, user: User, child_id: uuid.UUID, session_id: uuid.UUID, body: SessionChange
) -> SessionOut:
    """The device counts the time; the server only believes what is possible."""
    await get_visible_child(db, user, child_id)
    s = await db.get(GameSession, session_id)
    if s is None or s.child_id != child_id:  # product rule 6
        raise AppError(404, "not_found")
    elapsed = int((datetime.now(UTC) - s.created_at).total_seconds()) + 60
    s.seconds_played = max(s.seconds_played, min(body.seconds_played, elapsed))
    await db.commit()
    return await _session_out(db, s)


async def choose(db: AsyncSession, user: User, child_id: uuid.UUID) -> GamesOut:
    """First what is open for this child, then at most one new kind a week, then the three slots. A GET that may
    write: a new child's first guess is stored here."""
    await get_visible_child(db, user, child_id)
    left = max(0, skill.GAME_LIMIT_S - await seconds_today(db, child_id))
    if not left:
        return GamesOut(seconds_left_today=0, slots=[])
    played = {p.game: p for p in await repository.games_played(db, child_id)}
    reach = max((p.top_level for p in played.values()), default=0) + 1
    worlds = [g for g in skill.GAMES if g["level"] <= reach or g["kind"] in played]
    steps = skill.open_skill_steps(skill.SKILL_STEPS, await tier_tops(db, child_id), await is_pro(db, child_id))
    if not await speed_is_open(db, child_id):  # closed: Speed is in no slot (games spec §7.1)
        steps = [g for g in steps if g["area"] != "speed"]
    unlocked = worlds + steps
    today = datetime.now(TASHKENT).date().isoformat()
    games = skill.weekly_new(unlocked, {k: p.first_played.isoformat() for k, p in played.items()}, today)
    levels = await scoring.skill_rows(db, child_id)
    theta = {a.value: r.theta if r.aim is None else r.aim for a, r in levels.items()}
    await db.commit()
    slots = [
        SlotOut(
            slot=s["slot"],
            area=s["area"],
            games=[
                GameOut(activity_id=g["activity_id"], kind=g["kind"], level=g["level"], tier=g["tier"], step=g["step"])
                for g in s["games"]
            ],
        )
        for s in skill.choose_games(theta, games)
    ]
    return GamesOut(seconds_left_today=left, slots=slots)
