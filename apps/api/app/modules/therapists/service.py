"""Therapists, for the other modules: who is a therapist, and the child shared with them right now."""

import uuid
from typing import Annotated

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.access import require_role
from app.modules.accounts.models import Role, User
from app.modules.billing.service import is_pro
from app.modules.children.consents import ConsentKind, has_consent
from app.modules.children.models import Child
from app.modules.therapists.models import CareLink, ShareStatus

Therapist = Annotated[User, Depends(require_role(Role.therapist))]


async def get_shared_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> tuple[Child, CareLink]:
    """The child, if it is shared with this therapist right now; 404 otherwise, like a child that does not exist."""
    found = (
        await db.execute(
            select(Child, CareLink)
            .join(CareLink, CareLink.child_id == Child.id)
            .where(
                Child.id == child_id,
                CareLink.therapist_id == user.id,
                CareLink.status == ShareStatus.active,
            )
        )
    ).first()
    if user.role != Role.therapist or found is None or not await has_consent(db, child_id, ConsentKind.therapist_share):
        raise AppError(404, "not_found")
    if not settings.free_therapist_sharing and not await is_pro(db, child_id):
        raise AppError(403, "pro_only")  # the family is on Free now: the share waits until it is on Pro again
    return found[0], found[1]
