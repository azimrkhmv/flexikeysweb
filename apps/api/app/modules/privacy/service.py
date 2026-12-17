"""Your data, for the other modules: deleting an account, the nightly file cleanup, the tables with a child's data."""

import uuid

from sqlalchemy import Table, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import models  # noqa: F401  # every table must be known here, also those no address imports yet
from app.core import storage
from app.core.db import Base
from app.modules.accounts.models import Family, FamilyMember, MemberRole, User
from app.modules.audit import service as audit
from app.modules.children.models import Child
from app.modules.children.service import forget_files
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


async def erase_user(db: AsyncSession, user: User, actor_id: uuid.UUID | None = None) -> None:
    """Delete an account for good: the family they own with its children and everything about them (files follow
    overnight), then the account. Sign-ins, helper places and their other links go with it (ON DELETE CASCADE / SET
    NULL). Used by a parent's own delete and by an admin (accounts/admin.py, B161)."""
    family_id = await db.scalar(
        select(FamilyMember.family_id).where(FamilyMember.user_id == user.id, FamilyMember.role == MemberRole.owner)
    )
    if family_id is not None:
        for child_id in await db.scalars(select(Child.id).where(Child.family_id == family_id)):
            forget_files(db, child_id)
        await db.execute(delete(Child).where(Child.family_id == family_id))
        await db.execute(delete(Family).where(Family.id == family_id))
    audit.record(db, actor_id, "user.deleted", user.id, role=user.role.value)
    await db.delete(user)
    await db.commit()


async def purge_files(db: AsyncSession) -> int:
    """The nightly cleanup: remove the files of deleted children; returns how many files went."""
    removed = 0
    for job in list(await db.scalars(select(StorageCleanup))):
        removed += storage.remove_prefix(job.prefix)
        await db.delete(job)
        await db.commit()  # one prefix at a time: a crash halfway redoes only what is left
    return removed
