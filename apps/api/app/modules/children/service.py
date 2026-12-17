"""Children, for the other modules: the child a person may see, the owner check, forgetting a child's files."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.access import family_role, require_child_access
from app.modules.accounts.models import MemberRole, User
from app.modules.children.models import Child
from app.modules.privacy.models import StorageCleanup


async def get_visible_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> Child:
    """The child, if this person may see it; 404 otherwise (also when the id does not exist)."""
    child = await db.get(Child, child_id)
    if child is None:
        raise AppError(404, "not_found")
    await require_child_access(db, user, child.family_id)
    return child


def forget_files(db: AsyncSession, child_id: uuid.UUID) -> None:
    """The child's files (clips, photos, voice) go from storage with the next nightly cleanup (A12.2)."""
    db.add(StorageCleanup(prefix=f"children/{child_id}/"))


async def require_owner(db: AsyncSession, user: User, family_id: uuid.UUID) -> None:
    if await family_role(db, user, family_id) != MemberRole.owner:
        raise AppError(403, "owner_only")
