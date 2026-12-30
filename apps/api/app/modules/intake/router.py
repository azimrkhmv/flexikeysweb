"""The addresses of the questions about the child (spec §5). The rules are in service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.auth.session import CurrentUser
from app.modules.intake import service
from app.modules.intake.schemas import (
    AnswersIn,
    FileLink,
    QuestionnaireOut,
    RoundOut,
    RoundSummary,
    VoiceLink,
    VoiceNote,
)

router = APIRouter(prefix="/children", tags=["intake"])
sets = APIRouter(prefix="/intake", tags=["intake"])


@router.get("/{child_id}/intake/{number}")
async def get_round(
    child_id: uuid.UUID, number: int, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> RoundOut:
    """The answers saved so far, to continue where the parent stopped."""
    return await service.get_round(db, user, child_id, number)


@router.put("/{child_id}/intake/{number}")
async def save_answers(
    child_id: uuid.UUID,
    number: int,
    body: AnswersIn,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> RoundOut:
    """Save some answers. Answers already saved for other questions stay; the same question is overwritten."""
    return await service.save_answers(db, user, child_id, number, body)


@router.get("/{child_id}/intake")
async def list_rounds(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[RoundSummary]:
    """Every round of this child, oldest first. Old rounds are never deleted (the child's history)."""
    return await service.list_rounds(db, user, child_id)


@router.post("/{child_id}/intake/{number}/finish")
async def finish_round(
    child_id: uuid.UUID,
    number: int,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    quick: bool = False,
    skip: bool = False,
) -> RoundOut:
    """Close the round once every required question has an answer ("Not sure" counts), and build the plan (A4.4).
    A round of the CEO's questionnaire also needs the health consent: 403 child_consent_required (B67).
    ?quick=true (B103): a first plan from the quick start's questions (questionnaire.quick_visible). The round stays
    open for the rest of the questions and the plan is marked quick; 409 quick_not_offered for a P1-P41 round.
    ?skip=true (B260): the parent skipped the questions. A quick plan with games only, from the child's age: no health
    consent and no answers but step A's (name, date of birth, boy or girl, languages). A child with a plan keeps it.
    The plan comes from the rules alone, at once; with AI_PLAN on, the AI looks at it afterwards in the background
    worker (plans/refine.py, B169). Safe to send again when the answer got lost: 200 and no second plan.
    409 round_finished only for a finished round without a plan."""
    return await service.finish_round(db, user, child_id, number, quick or skip, skip)


@router.post("/{child_id}/intake", status_code=201)
async def start_next_round(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> RoundOut:
    """The repeat every 3 months: a new round, filled in with last time's answers, updated by the daily questions
    answered since, for the parent to check."""
    return await service.start_next_round(db, user, child_id)


@router.post("/{child_id}/intake/voice-link")
async def voice_link(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> VoiceLink:
    """Where to upload the parent's P39 voice note (at most 2 minutes), straight to storage."""
    return await service.voice_link(db, user, child_id)


@router.get("/{child_id}/intake/{number}/voice")
async def voice_note(
    child_id: uuid.UUID, number: int, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> VoiceNote:
    """The round's P39 voice note, for every member of the family; 404 when there is none."""
    return await service.voice_note(db, user, child_id, number)


@router.post("/{child_id}/intake/file-link")
async def file_link(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> FileLink:
    """Where to upload a document or photo for a questionnaire answer (B10, B13, CP21, DD3, I4), straight to storage."""
    return await service.file_link(db, user, child_id)


@sets.get("/questionnaire")
async def active_questionnaire(_: CurrentUser) -> QuestionnaireOut:
    """Which questions a parent adding a child is asked (IQ4); a round keeps its own set (RoundOut.questionnaire)."""
    return service.active_questionnaire()
