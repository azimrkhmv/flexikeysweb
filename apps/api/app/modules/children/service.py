"""Children: add, list, see, change, delete.

Seeing a child: any member of its family (owner or helper); everyone else gets 404 (accounts/access.py).
Adding, changing and deleting: the family's owner only (TASKS.md section 3, "Families").
"""

import uuid
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.access import family_role, require_child_access
from app.modules.accounts.models import MemberRole, User
from app.modules.audit import service as audit
from app.modules.children import repository
from app.modules.children.models import Child
from app.modules.children.schemas import ChildChange, ChildIn, ChildOut, ChildPrefs
from app.modules.privacy.models import StorageCleanup


async def get_visible_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> Child:
    """The child, if this person may see it; 404 otherwise (also when the id does not exist)."""
    child = await db.get(Child, child_id)
    if child is None:
        raise AppError(404, "not_found")
    await require_child_access(db, user, child.family_id)  # product rule 6
    return child


async def lock_child(db: AsyncSession, child_id: uuid.UUID) -> None:
    """Until the commit, another change of this child that also locks it waits. Check first who may see the child."""
    await repository.lock_child(db, child_id)


def forget_files(db: AsyncSession, child_id: uuid.UUID) -> None:
    """The child's files (clips, photos, voice) go from storage with the next nightly cleanup (A12.2)."""
    db.add(StorageCleanup(prefix=f"children/{child_id}/"))


def forget_file(db: AsyncSession, key: str) -> None:
    """One file of a child, also with the next nightly cleanup."""
    db.add(StorageCleanup(prefix=key))


async def require_owner(db: AsyncSession, user: User, family_id: uuid.UUID) -> None:
    """A helper sees the child, but what changes it or hands out its data is for the owner."""
    if await family_role(db, user, family_id) != MemberRole.owner:
        raise AppError(403, "owner_only")


async def _out(db: AsyncSession, child: Child) -> ChildOut:
    """With two answers from other modules, so that the website does not have to ask for them."""
    return ChildOut(
        id=child.id,
        family_id=child.family_id,
        name=child.name,
        birth_date=child.birth_date,
        sex=child.sex,
        color=child.color,
        lang=child.lang,
        prefs=ChildPrefs.model_validate(child.prefs or {}),
        has_plan=await repository.has_plan(db, child.id),
        has_access_settings=await repository.has_access_settings(db, child.id),
    )


def _check_birth_date(d: date) -> None:
    """A typing mistake here would give a plan for the wrong age."""
    if d > date.today() or d.year < 1990:
        raise AppError(422, "invalid_birth_date")


async def add_child(db: AsyncSession, user: User, body: ChildIn) -> ChildOut:
    """Always into the family this person owns, never into one where they only help."""
    family_id = await repository.owned_family(db, user.id)
    if family_id is None:
        raise AppError(403, "owner_only")
    _check_birth_date(body.birth_date)
    # Lock the family row, so two adds at the same moment cannot both pass the limit.
    await repository.lock_family(db, family_id)
    if await repository.child_count(db, family_id) >= settings.max_children_per_family:
        raise AppError(409, "too_many_children", max=settings.max_children_per_family)
    child = Child(family_id=family_id, **body.model_dump())
    db.add(child)
    await db.flush()  # gives the child its id, for the audit entry
    audit.record(db, user.id, "child.created", child.id)
    await db.commit()
    return await _out(db, child)


async def list_children(db: AsyncSession, user: User) -> list[ChildOut]:
    """A helper also sees the children of the family they help."""
    return [await _out(db, c) for c in await repository.children_of_member(db, user.id)]


async def get_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> ChildOut:
    """Every member of the family may see the child."""
    return await _out(db, await get_visible_child(db, user, child_id))


async def change_child(db: AsyncSession, user: User, child_id: uuid.UUID, body: ChildChange) -> ChildOut:
    """Only the fields that were sent change; `prefs` is merged with what is stored."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    changes = body.model_dump(exclude_unset=True, exclude_none=True, exclude={"prefs"})
    if "birth_date" in changes:
        _check_birth_date(changes["birth_date"])
    for field, value in changes.items():
        setattr(child, field, value)
    if body.prefs is not None:
        child.prefs = {**(child.prefs or {}), **body.prefs.model_dump(mode="json", exclude_unset=True)}
    await db.commit()
    return await _out(db, child)


async def delete_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> None:
    """One commit for the row and the note about its files, so that no file is forgotten."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    audit.record(db, user.id, "child.deleted", child.id)
    forget_files(db, child.id)
    await db.delete(child)
    await db.commit()
