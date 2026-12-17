"""Your data (A12.1): everything stored about a child, in one file the owner can read and keep.

The file is built from the database's own description: every table with a `child_id`, and every table that hangs
off one of those (a round's answers, a plan's items, a chat's messages, a clip's replies). A table added later is in
the file without changing this code. Encrypted health answers and chat texts are written out readable. Two things stay
out (B185): the therapist's section L (scores, product rule 1) and other people's own chats about the child.
"""

import re
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any
from urllib.parse import quote

from fastapi import APIRouter, Depends, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json
from app.core.db import Base, get_session
from app.core.errors import AppError
from app.modules.accounts.models import Role
from app.modules.audit import service as audit
from app.modules.auth import session
from app.modules.auth.session import CurrentUser
from app.modules.children.service import get_visible_child, require_owner
from app.modules.privacy.service import child_tables, erase_user

router = APIRouter(prefix="/children", tags=["your data"])
me_router = APIRouter(prefix="/me", tags=["your data"])


def _readable(row: dict[str, Any]) -> dict[str, Any]:
    for k, v in list(row.items()):
        if (k == "secret" or k.endswith("_secret")) and isinstance(v, str):
            row[k.removesuffix("_secret") if k != "secret" else "decrypted"] = decrypt_json(v)
            del row[k]
    return row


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
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    data: dict[str, Any] = {"exportedAt": datetime.now(UTC), "child": {}, "tables": {}}
    data["child"] = dict(
        (
            await db.execute(
                select(Base.metadata.tables["children"]).where(Base.metadata.tables["children"].c.id == child_id)
            )
        )
        .mappings()
        .one()
    )
    ids: dict[str, list[Any]] = {}
    for table, parent in child_tables():
        if parent is None:
            stmt = select(table).where(table.c.child_id == child_id)
            if table.name == "therapist_answers":  # product rule 1: section L holds scores and percentages
                stmt = stmt.where(table.c.question_id != "L")
            if table.name == "chats":  # the helper's and the therapist's own chats stay theirs; so do the messages
                stmt = stmt.where(table.c.user_id == user.id)
        else:
            fk = next(fk for fk in table.foreign_keys if fk.column.table is parent)
            stmt = select(table).where(fk.parent.in_(ids.get(parent.name, [])))
        rows = [_readable(dict(r)) for r in (await db.execute(stmt)).mappings()]
        ids[table.name] = [r["id"] for r in rows if "id" in r]
        data["tables"][table.name] = rows
    audit.record(db, user.id, "child.exported", child_id)
    await db.commit()
    name = f"flexikeys-{child.name}-{datetime.now(UTC).date()}.json"
    return JSONResponse(jsonable_encoder(data), headers={"Content-Disposition": _download_as(name)})


@me_router.delete("", status_code=204)
async def delete_account(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Response:
    """A parent deletes their account: their own family, its children with everything about them, and the account
    itself, at once; the files follow overnight. Helping in another family ends too. Staff and therapist accounts
    are closed by an admin (403 ask_admin)."""
    if user.role != Role.parent:
        raise AppError(403, "ask_admin")
    await erase_user(db, user)
    response = Response(status_code=204)
    session.clear(response)
    return response
