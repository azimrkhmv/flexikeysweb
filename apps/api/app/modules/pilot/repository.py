"""The database queries of the pilot numbers and the centre links."""

import uuid
from collections.abc import Sequence
from datetime import date

from sqlalchemy import Row, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.time import TASHKENT
from app.modules.accounts.models import FamilyMember, MemberRole, Role, User
from app.modules.billing.models import ManualPayment
from app.modules.children.models import Child
from app.modules.pilot.models import CenterLink
from app.modules.play.models import Try
from app.modules.today.models import TaskDone


async def link_by_code(db: AsyncSession, code: str) -> CenterLink | None:
    """The code as it is stored: trimmed and lowercase."""
    query = select(CenterLink).where(CenterLink.code == code)
    return (await db.execute(query)).scalar_one_or_none()


async def signups_by_code(db: AsyncSession) -> dict[str | None, int]:
    """How many accounts each code brought; a code without one is not in here."""
    query = select(User.ref_code, func.count()).where(User.ref_code.is_not(None)).group_by(User.ref_code)
    return dict((await db.execute(query)).all())


async def center_links(db: AsyncSession) -> list[CenterLink]:
    """Oldest first."""
    query = select(CenterLink).order_by(CenterLink.created_at)
    return list(await db.scalars(query))


async def done_days(db: AsyncSession) -> Sequence[Row[uuid.UUID, date]]:
    """Family and day of every task marked done, each pair once."""
    query = select(Child.family_id, TaskDone.done_on).join(Child, Child.id == TaskDone.child_id).distinct()
    return (await db.execute(query)).all()


async def tried_days(db: AsyncSession) -> Sequence[Row[uuid.UUID, date]]:
    """Family and Tashkent day of every game try, each pair once."""
    query = (
        select(Child.family_id, func.date(func.timezone(TASHKENT.key, Try.ts)))
        .join(Child, Child.id == Try.child_id)
        .distinct()
    )
    return (await db.execute(query)).all()


async def parents(db: AsyncSession) -> Sequence[Row[User, uuid.UUID]]:
    """Each owner with the family, only who finished sign-up, the first one first."""
    query = (
        select(User, FamilyMember.family_id)
        .join(FamilyMember, (FamilyMember.user_id == User.id) & (FamilyMember.role == MemberRole.owner))
        .where(User.role == Role.parent, User.consent_at.is_not(None))
        .order_by(User.consent_at)
    )
    return (await db.execute(query)).all()


async def link_names(db: AsyncSession) -> dict[str, str]:
    """The centre's name for each code."""
    query = select(CenterLink.code, CenterLink.name)
    return dict((await db.execute(query)).all())


async def revenue(db: AsyncSession) -> Row[int, int]:
    """The sum of the payments taken by hand (0 without any) and the number of families that paid."""
    query = select(
        func.coalesce(func.sum(ManualPayment.amount_uzs), 0), func.count(func.distinct(ManualPayment.family_id))
    )
    return (await db.execute(query)).one()
