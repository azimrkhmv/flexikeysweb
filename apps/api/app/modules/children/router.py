"""The addresses of a family's children and of their consents. The rules are in service.py and consent_settings.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.auth.session import CurrentUser
from app.modules.children import consent_settings, service
from app.modules.children.models import ConsentKind
from app.modules.children.schemas import ChildChange, ChildIn, ChildOut, ConsentChange, Consents

router = APIRouter(prefix="/children", tags=["children"])
consents_router = APIRouter(prefix="/children", tags=["children"])


@router.post("", status_code=201)
async def add_child(body: ChildIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> ChildOut:
    return await service.add_child(db, user, body)


@router.get("")
async def list_children(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[ChildOut]:
    """The children of every family this person belongs to."""
    return await service.list_children(db, user)


@router.get("/{child_id}")
async def get_child(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ChildOut:
    return await service.get_child(db, user, child_id)


@router.patch("/{child_id}")
async def change_child(
    child_id: uuid.UUID, body: ChildChange, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> ChildOut:
    return await service.change_child(db, user, child_id, body)


@router.delete("/{child_id}", status_code=204)
async def delete_child(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """Deletes the child and, through the database, everything stored about them; the files follow overnight."""
    await service.delete_child(db, user, child_id)


# ---------------------------------------------------------------- consents


@consents_router.get("/{child_id}/consents")
async def get_consents(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Consents:
    return await consent_settings.get_consents(db, user, child_id)


@consents_router.put("/{child_id}/consents/{kind}")
async def set_consent(
    child_id: uuid.UUID,
    kind: ConsentKind,
    body: ConsentChange,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> Consents:
    """Give or take back one consent. Owner only."""
    return await consent_settings.set_consent(db, user, child_id, kind, body)
