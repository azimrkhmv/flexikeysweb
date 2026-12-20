"""The addresses of the clips: for the family, and for the therapist. The rules are in service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.auth.session import CurrentUser
from app.modules.clips import service
from app.modules.clips.schemas import ClipIn, ClipOut, ClipUpload, ReplyIn, ReplyOut

router = APIRouter(prefix="/children", tags=["clips"])
therapist_router = APIRouter(prefix="/therapist", tags=["clips"])


@router.post("/{child_id}/clips/upload-link")
async def upload_link(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ClipUpload:
    return await service.upload_link(db, user, child_id)


@router.post("/{child_id}/clips", status_code=201)
async def add_clip(
    child_id: uuid.UUID, body: ClipIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ClipOut:
    """Add an uploaded clip. 409 too_many_clips beyond 3 movement or 30 feedback clips."""
    return await service.add_clip(db, user, child_id, body)


@router.get("/{child_id}/clips")
async def family_clips(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[ClipOut]:
    """The family's own clips with the therapists' replies, oldest first."""
    return await service.family_clips(db, user, child_id)


@router.delete("/{child_id}/clips/{clip_id}", status_code=204)
async def delete_clip(
    child_id: uuid.UUID, clip_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """The clip, its replies and its file are gone at once (A12.3): a link given out before stops working. If storage
    does not answer, the file goes with the nightly cleanup instead."""
    await service.delete_clip(db, user, child_id, clip_id)
    return Response(status_code=204)


# ---------------------------------------------------------------- the therapist


@therapist_router.get("/children/{child_id}/clips")
async def therapist_clips(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[ClipOut]:
    return await service.therapist_clips(db, user, child_id)


@therapist_router.post("/children/{child_id}/clips/{clip_id}/replies", status_code=201)
async def reply(
    child_id: uuid.UUID,
    clip_id: uuid.UUID,
    body: ReplyIn,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> ReplyOut:
    return await service.reply(db, user, child_id, clip_id, body)
