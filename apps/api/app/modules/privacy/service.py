"""Your data (A12.1): everything stored about a child, in one file the owner can read and keep.

The file is built from the database's own description: every table with a `child_id`, and every table that hangs
off one of those (a round's answers, a plan's items, a chat's messages, a clip's replies). A table added later is in
the file without changing this code. Encrypted health answers and chat texts are written out readable. Two things stay
out (B185): the therapist's section L (scores, product rule 1) and other people's own chats about the child.

Also here (A12.2): deleting an account, and the nightly cleanup of files.
"""

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Table
from sqlalchemy.ext.asyncio import AsyncSession

from app import models  # noqa: F401  # every table must be known here, also those no address imports yet
from app.core import storage
from app.core.crypto import decrypt_json
from app.core.db import Base
from app.core.errors import AppError
from app.modules.accounts.models import Role, User
from app.modules.audit import service as audit
from app.modules.children.service import forget_files, get_visible_child, require_owner
from app.modules.privacy import repository
from app.modules.privacy.models import StorageCleanup


def child_tables() -> list[tuple[Table, Table | None]]:
    """(table, parent): tables with a child_id (parent None), then the tables that point at one of them."""
    direct = [t for t in Base.metadata.sorted_tables if "child_id" in t.c]
    nested: list[tuple[Table, Table | None]] = [
        (t, parent)
        for t in Base.metadata.sorted_tables
        if "child_id" not in t.c
        for parent in direct
        if any(fk.column.table is parent for fk in t.foreign_keys)
    ]
    return [(t, None) for t in direct] + nested  # parents first: their ids select the nested rows


async def _forget_voice(db: AsyncSession, user_id: uuid.UUID) -> None:
    """This person's recorded voice about a child of another family (B189). The cards stay, without the recording;
    the files go with the nightly cleanup, so that they are only deleted when the account really is."""
    for card in await repository.recorded_cards(db, user_id):
        db.add(StorageCleanup(prefix=card.audio_key))
        card.audio_key = None
    for note in await repository.voice_notes(db, user_id):
        if note.value:
            db.add(StorageCleanup(prefix=note.value))
        await db.delete(note)


async def erase_user(db: AsyncSession, user: User, actor_id: uuid.UUID | None = None) -> None:
    """Delete an account for good: the family they own with its children and everything about them (files follow
    overnight), then the account. Sign-ins, helper places and their other links go with it (ON DELETE CASCADE / SET
    NULL). Some rows stay and only lose their link: Home Kit orders, the audit log, feedback, reports about a place,
    what the AI cost, and what this person added for a child of another family or did as staff; their recorded
    voice goes (B189).
    Used by a parent's own delete and by an admin (accounts/admin.py, B161)."""
    family_id = await repository.owned_family(db, user.id)
    if family_id is not None:
        for child_id in await repository.child_ids(db, family_id):
            forget_files(db, child_id)
        await repository.remove_children(db, family_id)
        await repository.remove_family(db, family_id)
    await _forget_voice(db, user.id)
    audit.record(db, actor_id, "user.deleted", user.id, role=user.role.value)
    await db.delete(user)
    await db.commit()


def _readable(row: dict[str, Any]) -> dict[str, Any]:
    """The parent gets the answers themselves, not the encrypted text."""
    for k, v in list(row.items()):
        if (k == "secret" or k.endswith("_secret")) and isinstance(v, str):
            row[k.removesuffix("_secret") if k != "secret" else "decrypted"] = decrypt_json(v)
            del row[k]
    return row


async def export(db: AsyncSession, user: User, child_id: uuid.UUID) -> tuple[str, dict[str, Any]]:
    """The name of the file and its data. The audit entry is stored before the answer is sent."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    data: dict[str, Any] = {"exportedAt": datetime.now(UTC), "child": {}, "tables": {}}
    data["child"] = await repository.child_row(db, child_id)
    ids: dict[str, list[Any]] = {}
    for table, parent in child_tables():
        parent_ids = ids.get(parent.name, []) if parent is not None else []
        rows = [_readable(r) for r in await repository.rows_about(db, table, parent, child_id, user.id, parent_ids)]
        ids[table.name] = [r["id"] for r in rows if "id" in r]
        data["tables"][table.name] = rows
    audit.record(db, user.id, "child.exported", child_id)
    await db.commit()
    return f"flexikeys-{child.name}-{datetime.now(UTC).date()}.json", data


async def delete_account(db: AsyncSession, user: User) -> None:
    """Only a parent: staff and therapist accounts are closed by an admin."""
    if user.role != Role.parent:
        raise AppError(403, "ask_admin")
    await erase_user(db, user)


# ---------------------------------------------------------------- nightly job


async def purge_files(db: AsyncSession) -> int:
    """The nightly cleanup: remove the files of deleted children; returns how many files went."""
    removed = 0
    for job in await repository.cleanup_jobs(db):
        removed += storage.remove_prefix(job.prefix)
        await db.delete(job)
        await db.commit()  # one prefix at a time: a crash halfway redoes only what is left
    return removed
