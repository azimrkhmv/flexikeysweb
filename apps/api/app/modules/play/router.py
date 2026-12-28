"""The addresses of the child's games (spec §7, §13), the My Voice cards and the progress panel. The rules are in
service.py, scoring.py, cards.py, progress.py and levels.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.auth.session import CurrentUser
from app.modules.play import cards, levels, progress, scoring, service
from app.modules.play.models import SkillArea
from app.modules.play.schemas import (
    AccessSettings,
    CardChange,
    CardIn,
    CardOut,
    CardUpload,
    GameLevel,
    GamesOut,
    Placement,
    ProgressOut,
    RunChange,
    RunOut,
    SessionChange,
    SessionOut,
    SkillOut,
    TherapistProgressOut,
    TriesStored,
    TryIn,
    UploadKind,
)

router = APIRouter(prefix="/children", tags=["play"])
cards_router = APIRouter(prefix="/children", tags=["my voice"])
progress_router = APIRouter(prefix="/children", tags=["play"])
progress_therapist_router = APIRouter(prefix="/therapist", tags=["play"])


@router.get("/{child_id}/access")
async def get_access(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> AccessSettings:
    """The child's access settings; 404 no_access_settings before the play check found them."""
    return await service.get_access(db, user, child_id)


@router.put("/{child_id}/access")
async def save_access(
    child_id: uuid.UUID, body: AccessSettings, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> AccessSettings:
    """Save what the play check found (or what an adult corrected). Every game reads them. The child's access mode
    in its settings follows (B126): the later of the check and the Settings tab is the one kept."""
    return await service.save_access(db, user, child_id, body)


# ---------------------------------------------------------------- play check runs


@router.post("/{child_id}/play-check", status_code=201)
async def start_run(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> RunOut:
    """Start a play check (again: a stopped one may be retried, spec §7)."""
    return await service.start_run(db, user, child_id)


@router.get("/{child_id}/play-check")
async def latest_run(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> RunOut:
    """The latest play check; 404 no_play_check before the first one."""
    return await service.latest_run(db, user, child_id)


@router.patch("/{child_id}/play-check/{run_id}")
async def change_run(
    child_id: uuid.UUID,
    run_id: uuid.UUID,
    body: RunChange,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> RunOut:
    """Next stage, the parent helped, stopped (upset or tired) or finished. A closed run cannot be opened again."""
    return await service.change_run(db, user, child_id, run_id, body)


# ---------------------------------------------------------------- tries


@router.post("/{child_id}/tries")
async def save_tries(
    child_id: uuid.UUID,
    body: Annotated[list[TryIn], Field(max_length=500)],
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> TriesStored:
    """A batch of tries, sent when the device is online. Tries older than 90 days are not kept. Every new clean try
    moves θ of its area (Elo, spec §13); an access event never does (product rule 5)."""
    return await scoring.save_tries(db, user, child_id, body)


# ---------------------------------------------------------------- skill levels


@router.get("/{child_id}/skills")
async def get_skills(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[SkillOut]:
    """θ of every area, for choosing games. Parents see levels 1-100 from /progress, never θ itself (rule 1)."""
    return await service.get_skills(db, user, child_id)


@router.post("/{child_id}/skills/placement")
async def place(
    child_id: uuid.UUID, body: Placement, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[SkillOut]:
    """Correct the first guess with the play check: it wins over the intake by one step at most (spec §13, step 2)."""
    return await service.place(db, user, child_id, body)


# ---------------------------------------------------------------- game sessions and game choice


@router.post("/{child_id}/game-sessions", status_code=201)
async def start_session(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> SessionOut:
    """A sitting of play. 409 daily_limit once today's 20 minutes are played: the games sleep until tomorrow."""
    return await service.start_session(db, user, child_id)


@router.patch("/{child_id}/game-sessions/{session_id}")
async def update_session(
    child_id: uuid.UUID,
    session_id: uuid.UUID,
    body: SessionChange,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> SessionOut:
    """The session's game time so far. It never goes back, and never beyond the time since the session started (plus
    a minute for clocks), so a device cannot fake more or less play."""
    return await service.update_session(db, user, child_id, session_id, body)


@router.get("/{child_id}/games")
async def choose(child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> GamesOut:
    """Today's games: an easy win, a growth game and the child's choice (spec §13). Open games are the theme-world
    levels up to one past the highest tried, plus every skill-game step in an open tier (Seed free, the rest Pro; games
    spec §3.3), Speed only while `speed_open` (§7.1); at most one new kind of game a week; a game already played is
    never taken away."""
    return await service.choose(db, user, child_id)


# ---------------------------------------------------------------- My Voice cards


@cards_router.post("/{child_id}/voice-cards/upload-link")
async def upload_link(
    child_id: uuid.UUID, body: UploadKind, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> CardUpload:
    return await cards.upload_link(db, user, child_id, body)


@cards_router.get("/{child_id}/voice-cards")
async def list_cards(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[CardOut]:
    return await cards.list_cards(db, user, child_id)


@cards_router.post("/{child_id}/voice-cards", status_code=201)
async def add_card(
    child_id: uuid.UUID, body: CardIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> CardOut:
    """A new card. 409 too_many_cards beyond 200."""
    return await cards.add_card(db, user, child_id, body)


@cards_router.patch("/{child_id}/voice-cards/{card_id}")
async def change_card(
    child_id: uuid.UUID,
    card_id: uuid.UUID,
    body: CardChange,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> CardOut:
    """Change what was sent; a new photo or recording replaces the old file."""
    return await cards.change_card(db, user, child_id, card_id, body)


@cards_router.delete("/{child_id}/voice-cards/{card_id}", status_code=204)
async def delete_card(
    child_id: uuid.UUID, card_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """The card and its files are gone."""
    await cards.delete_card(db, user, child_id, card_id)


# ---------------------------------------------------------------- the progress panel


@progress_router.get("/{child_id}/progress")
async def get_progress(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ProgressOut:
    """The progress panel for the family (§8.3): per shown area, the level now, the last 8 weeks and what the child
    can do now and 4 weeks ago."""
    return await progress.get_progress(db, user, child_id)


@progress_router.put("/{child_id}/levels/{area}")
async def set_level(
    child_id: uuid.UUID,
    area: SkillArea,
    body: GameLevel,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> ProgressOut:
    """How hard an area's games are, 1 to 10 (B239), picked by the family; the games go on adjusting from there. Null
    goes back to what the child's answers say. 403 pro_only above level 3 on Free, 409 level_by_therapist while a
    therapist's level stands."""
    return await levels.set_level(db, user, child_id, area, body.level)


@progress_therapist_router.get("/children/{child_id}/progress")
async def get_therapist_progress(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> TherapistProgressOut:
    """The same for a therapist the child is shared with (§8.4), plus each area's tries and access events of the
    last 4 weeks and its open tier. 404 for anyone else."""
    return await progress.get_therapist_progress(db, user, child_id)


@progress_therapist_router.put("/children/{child_id}/levels/{area}")
async def set_therapist_level(
    child_id: uuid.UUID,
    area: SkillArea,
    body: GameLevel,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> TherapistProgressOut:
    """The same, picked by a therapist the child is shared with. It stands against the family's until the child's
    answers have taken over. 403 pro_only above level 3 on Free, 404 for anyone else."""
    return await levels.set_therapist_level(db, user, child_id, area, body.level)
