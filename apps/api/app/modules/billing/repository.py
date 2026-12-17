"""The database queries of the family's plan and payments."""

import uuid
from collections.abc import Sequence

from sqlalchemy import Row, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import FamilyMember, MemberRole, User
from app.modules.billing.models import FamilyPlan, ManualPayment, Payment
from app.modules.children.models import Child


async def family_and_role(db: AsyncSession, user_id: uuid.UUID) -> Row[uuid.UUID, MemberRole] | None:
    """The family this person owns first, because a parent can also help in another one."""
    query = (
        select(FamilyMember.family_id, FamilyMember.role)
        .where(FamilyMember.user_id == user_id)
        .order_by(FamilyMember.role != MemberRole.owner)
        .limit(1)
    )
    return (await db.execute(query)).first()


async def family_of_child(db: AsyncSession, child_id: uuid.UUID) -> uuid.UUID | None:
    """The plan belongs to the family, not to the child."""
    query = select(Child.family_id).where(Child.id == child_id)
    return await db.scalar(query)


async def add_payment(db: AsyncSession, payment_id: uuid.UUID, family_id: uuid.UUID, months: int) -> bool:
    """Whether it is new: one statement, so that the same payment sent twice at once counts once."""
    query = (
        insert(Payment)
        .values(id=payment_id, family_id=family_id, months=months)
        .on_conflict_do_nothing()
        .returning(Payment.id)
    )
    return await db.scalar(query) is not None


async def owned_family(db: AsyncSession, user_id: uuid.UUID) -> uuid.UUID | None:
    """Not a family where this person only helps."""
    query = select(FamilyMember.family_id).where(FamilyMember.user_id == user_id, FamilyMember.role == MemberRole.owner)
    return await db.scalar(query)


async def owners(db: AsyncSession, family_id: uuid.UUID | None = None) -> Sequence[Row[User, uuid.UUID]]:
    """Each owner with the family, the newest first; with `family_id` only that family."""
    query = (
        select(User, FamilyMember.family_id)
        .join(FamilyMember, (FamilyMember.user_id == User.id) & (FamilyMember.role == MemberRole.owner))
        .order_by(User.created_at.desc())
    )
    if family_id is not None:
        query = query.where(FamilyMember.family_id == family_id)
    return (await db.execute(query)).all()


async def plans_of(db: AsyncSession, family_ids: list[uuid.UUID]) -> list[FamilyPlan]:
    """A family that never left Free has no row here."""
    query = select(FamilyPlan).where(FamilyPlan.family_id.in_(family_ids))
    return list(await db.scalars(query))


async def payments_of(db: AsyncSession, family_ids: list[uuid.UUID]) -> list[ManualPayment]:
    """The payments taken by hand, newest first."""
    query = (
        select(ManualPayment).where(ManualPayment.family_id.in_(family_ids)).order_by(ManualPayment.created_at.desc())
    )
    return list(await db.scalars(query))
