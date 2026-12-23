"""The database queries of the children and their consents."""

import uuid
from collections.abc import Sequence

from sqlalchemy import Row, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import Family, FamilyMember, MemberRole
from app.modules.children.models import Child, ChildConsent, ConsentKind
from app.modules.plans.models import Plan
from app.modules.play.models import AccessProfile


async def has_plan(db: AsyncSession, child_id: uuid.UUID) -> bool:
    """Any plan counts, also an old one."""
    query = select(exists().where(Plan.child_id == child_id))
    return bool(await db.scalar(query))


async def has_access_settings(db: AsyncSession, child_id: uuid.UUID) -> bool:
    """True once the access settings of the games were saved for this child."""
    query = select(exists().where(AccessProfile.child_id == child_id))
    return bool(await db.scalar(query))


async def owned_family(db: AsyncSession, user_id: uuid.UUID) -> uuid.UUID | None:
    """The family this person owns, not one where they only help."""
    query = select(FamilyMember.family_id).where(FamilyMember.user_id == user_id, FamilyMember.role == MemberRole.owner)
    return await db.scalar(query)


async def lock_family(db: AsyncSession, family_id: uuid.UUID) -> None:
    """Until the commit, a second change that also locks this family waits."""
    await db.execute(select(Family.id).where(Family.id == family_id).with_for_update())


async def lock_child(db: AsyncSession, child_id: uuid.UUID) -> None:
    """Until the commit, another change that also locks this child waits. Used by the health consent
    (consent_settings.py) and through service.lock_child; the worker's new plan has its own (plans/refine.py)."""
    # NO KEY UPDATE: rows that point at the child can still be saved meanwhile
    await db.execute(select(Child.id).where(Child.id == child_id).with_for_update(key_share=True))


async def child_count(db: AsyncSession, family_id: uuid.UUID) -> int:
    """For the limit of children per family."""
    query = select(func.count()).select_from(Child).where(Child.family_id == family_id)
    return await db.scalar(query) or 0


async def children_of_member(db: AsyncSession, user_id: uuid.UUID) -> list[Child]:
    """From every family this person owns or helps in, the oldest entry first."""
    query = (
        select(Child)
        .join(FamilyMember, FamilyMember.family_id == Child.family_id)
        .where(FamilyMember.user_id == user_id)
        .order_by(Child.created_at)
    )
    return list(await db.scalars(query))


# ---------------------------------------------------------------- consents


async def consent_granted(db: AsyncSession, child_id: uuid.UUID, kind: ConsentKind) -> bool:
    """A consent that was never asked has no row: that is a no."""
    query = select(ChildConsent.granted).where(ChildConsent.child_id == child_id, ChildConsent.kind == kind)
    return bool(await db.scalar(query))


async def consent_states(db: AsyncSession, child_id: uuid.UUID) -> Sequence[Row[ConsentKind, bool]]:
    """Only the consents that were given or taken back at least once."""
    query = select(ChildConsent.kind, ChildConsent.granted).where(ChildConsent.child_id == child_id)
    return (await db.execute(query)).all()


async def consent_row(db: AsyncSession, child_id: uuid.UUID, kind: ConsentKind) -> ChildConsent | None:
    """The whole row, to change it."""
    query = select(ChildConsent).where(ChildConsent.child_id == child_id, ChildConsent.kind == kind)
    return await db.scalar(query)
