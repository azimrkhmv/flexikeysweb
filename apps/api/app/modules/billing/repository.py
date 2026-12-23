"""The database queries of the family's plan and payments."""

import uuid
from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import Row, case, func, select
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


async def plan_family(db: AsyncSession, user_id: uuid.UUID) -> uuid.UUID | None:
    """The own family if it has a child, else the family this person helps, else the own, still empty one. Of two
    helped families the one with the oldest child entry, as in the website's list of children (`familyOf`)."""
    oldest_child = select(func.min(Child.created_at)).where(Child.family_id == FamilyMember.family_id).scalar_subquery()
    own = FamilyMember.role == MemberRole.owner
    query = (
        select(FamilyMember.family_id)
        .where(FamilyMember.user_id == user_id)
        .order_by(
            case((own & oldest_child.is_not(None), 0), (~own, 1), else_=2),
            oldest_child.nulls_last(),
            FamilyMember.created_at,
        )
        .limit(1)
    )
    return await db.scalar(query)


async def family_of_child(db: AsyncSession, child_id: uuid.UUID) -> uuid.UUID | None:
    """The plan belongs to the family, not to the child."""
    query = select(Child.family_id).where(Child.id == child_id)
    return await db.scalar(query)


async def start_trial_once(db: AsyncSession, family_id: uuid.UUID, now: datetime) -> None:
    """One statement, so that sign-up sent twice at once neither fails nor starts the days again."""
    query = insert(FamilyPlan).values(family_id=family_id, trial_started_at=now)
    started = func.coalesce(FamilyPlan.trial_started_at, query.excluded.trial_started_at)
    await db.execute(query.on_conflict_do_update(index_elements=["family_id"], set_={"trial_started_at": started}))


async def lock_family_plan(db: AsyncSession, family_id: uuid.UUID) -> FamilyPlan:
    """The family's row, made when it is missing. Two payments at once count one after the other: the second one waits
    here until the first is saved, and then reads its new date."""
    await db.execute(insert(FamilyPlan).values(family_id=family_id).on_conflict_do_nothing())
    query = select(FamilyPlan).where(FamilyPlan.family_id == family_id).with_for_update()
    return (await db.scalars(query.execution_options(populate_existing=True))).one()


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
