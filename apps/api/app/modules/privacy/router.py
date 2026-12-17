"""The addresses of "your data" (A12): a child's data as a file, and deleting the own account. The rules: service.py."""

import re
import uuid
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.auth import session
from app.modules.auth.session import CurrentUser
from app.modules.privacy import service

router = APIRouter(prefix="/children", tags=["your data"])
me_router = APIRouter(prefix="/me", tags=["your data"])


def _download_as(name: str) -> str:
    """The header that names the file. A header takes only plain letters; every other name (Мадина, Gʻulom) goes into
    `filename*`, percent-encoded, which all browsers read (B182)."""
    if re.fullmatch(r"[A-Za-z0-9 ._-]+", name):
        return f'attachment; filename="{name}"'
    return f"attachment; filename=\"flexikeys.json\"; filename*=UTF-8''{quote(name, safe='')}"


@router.get("/{child_id}/export")
async def export(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> JSONResponse:
    """Owner only. A JSON file with the child and, per table, every row about them."""
    name, data = await service.export(db, user, child_id)
    return JSONResponse(jsonable_encoder(data), headers={"Content-Disposition": _download_as(name)})


@me_router.delete("", status_code=204)
async def delete_account(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Response:
    """A parent deletes their account: their own family, its children with everything about them, and the account
    itself, at once; the files follow overnight. Helping in another family ends too. Staff and therapist accounts
    are closed by an admin (403 ask_admin)."""
    await service.delete_account(db, user)
    response = Response(status_code=204)
    session.clear(response)
    return response
