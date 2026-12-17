"""The family's plan, for the other modules: whose family, Free or Pro now, and the Pro limit (spec §14)."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.models import FamilyMember, MemberRole, User
from app.modules.billing.models import FamilyPlan
from app.modules.billing.schemas import PlanStatus
from app.modules.children.models import Child

TRIAL = timedelta(days=7)


def status_of(row: FamilyPlan | None, now: datetime | None = None) -> PlanStatus:
    now = now or datetime.now(UTC)
    trial_end = row.trial_started_at + TRIAL if row and row.trial_started_at else None
    paid = row.paid_until if row else None
    pro_paid = paid is not None and paid > now
    in_trial = trial_end is not None and trial_end > now
    return PlanStatus(
        plan="pro" if pro_paid or in_trial else "free",
        trial=in_trial and not pro_paid,
        trial_used=trial_end is not None,
        trial_ends_at=trial_end,
        paid_until=paid,
    )


async def family_of(db: AsyncSession, user: User) -> tuple[uuid.UUID, MemberRole]:
    """The family this person belongs to (their own first); 404 no_family for staff and new parents."""
    row = (
        await db.execute(
            select(FamilyMember.family_id, FamilyMember.role)
            .where(FamilyMember.user_id == user.id)
            .order_by(FamilyMember.role != MemberRole.owner)
            .limit(1)
        )
    ).first()
    if row is None:
        raise AppError(404, "no_family")
    return row[0], row[1]


async def plan_of(db: AsyncSession, family_id: uuid.UUID) -> PlanStatus:
    """Free or Pro for this family now; what every Free limit (A7.2) asks."""
    return status_of(await db.get(FamilyPlan, family_id))


async def is_pro(db: AsyncSession, child_id: uuid.UUID) -> bool:
    """Whether this child's family is on Pro now (paid or trial)."""
    family_id = await db.scalar(select(Child.family_id).where(Child.id == child_id))
    return family_id is not None and (await plan_of(db, family_id)).plan == "pro"


async def require_pro(db: AsyncSession, child_id: uuid.UUID, *, free_allows: bool = False) -> None:
    """A Free limit (A7.2): 403 pro_only unless the family is on Pro or Free includes it (`free_allows`)."""
    if not free_allows and not await is_pro(db, child_id):
        raise AppError(403, "pro_only")
