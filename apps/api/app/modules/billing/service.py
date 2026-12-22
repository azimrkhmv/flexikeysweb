"""The family's plan: Free or Pro, the first 14 days of Pro for free (B216), and the payments. Other modules ask
here whose family it is and whether it is on Pro now."""

import uuid
from datetime import UTC, datetime, time, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.models import MemberRole, User
from app.modules.audit import service as audit
from app.modules.billing import repository
from app.modules.billing.models import FamilyPlan, ManualPayment
from app.modules.billing.schemas import (
    FamilyBilling,
    ManualPaymentIn,
    ManualPaymentOut,
    PaymentIn,
    PlanStatus,
    Upgrade,
)

TRIAL = timedelta(days=14)  # the website's copy: TRIAL_DAYS in apps/web/src/content/plans.ts
MONTH = timedelta(days=30)


def status_of(row: FamilyPlan | None, now: datetime | None = None) -> PlanStatus:
    """Counted from the dates each time, so that nothing has to run when a trial or a paid time ends."""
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
    row = await repository.family_and_role(db, user.id)
    if row is None:
        raise AppError(404, "no_family")
    return row[0], row[1]


async def plan_of(db: AsyncSession, family_id: uuid.UUID) -> PlanStatus:
    """Free or Pro for this family now; what every Free limit (A7.2) asks."""
    return status_of(await db.get(FamilyPlan, family_id))


async def is_pro(db: AsyncSession, child_id: uuid.UUID) -> bool:
    """Whether this child's family is on Pro now (paid or trial)."""
    family_id = await repository.family_of_child(db, child_id)
    return family_id is not None and (await plan_of(db, family_id)).plan == "pro"


async def require_pro(db: AsyncSession, child_id: uuid.UUID, *, free_allows: bool = False) -> None:
    """A Free limit (A7.2): 403 pro_only unless the family is on Pro or Free includes it (`free_allows`)."""
    if not free_allows and not await is_pro(db, child_id):
        raise AppError(403, "pro_only")


async def extend(db: AsyncSession, family_id: uuid.UUID, days: timedelta) -> FamilyPlan:
    """Pro for `days` more, from today or from when Pro already ends."""
    row = await db.get(FamilyPlan, family_id)
    if row is None:
        row = FamilyPlan(family_id=family_id)
        db.add(row)
    now = datetime.now(UTC)
    row.paid_until = max(now, row.paid_until or now) + days
    return row


async def get_plan(db: AsyncSession, user: User) -> PlanStatus:
    """Every member of the family, because a helper meets the same Free limits. Not `family_of`: a helper also owns
    a family since their first sign-in, usually an empty one, and its plan says nothing about the child they help."""
    family_id = await repository.plan_family(db, user.id)
    if family_id is None:
        raise AppError(404, "no_family")
    return await plan_of(db, family_id)


async def begin_free_pro(db: AsyncSession, user: User) -> None:
    """At the end of sign-up: Pro is free for the first 14 days, with no button to press (B216). The caller commits.
    Staff and a family that already had its trial: nothing changes."""
    family_id = await repository.owned_family(db, user.id)
    if family_id is not None:
        await repository.start_trial_once(db, family_id, datetime.now(UTC))


async def start_trial(db: AsyncSession, user: User) -> PlanStatus:
    """For families that signed up before B216 and never tried Pro. The start stays in the row for good, so that a
    family has only one trial."""
    family_id, role = await family_of(db, user)
    if role != MemberRole.owner:
        raise AppError(403, "owner_only")
    row = await db.get(FamilyPlan, family_id)
    if row is not None and row.trial_started_at is not None:
        raise AppError(409, "trial_used")
    if row is None:
        row = FamilyPlan(family_id=family_id)
        db.add(row)
    row.trial_started_at = datetime.now(UTC)
    await db.commit()
    return status_of(row)


# ---------------------------------------------------------------- paying (simulated until after the pilot)


async def pay(db: AsyncSession, user: User, body: PaymentIn) -> PlanStatus:
    """Refused in production before anything else, because no money moves here."""
    if settings.env == "prod":
        raise AppError(403, "payments_not_available")
    family_id, role = await family_of(db, user)
    if role != MemberRole.owner:
        raise AppError(403, "owner_only")
    new = await repository.add_payment(db, body.payment_id, family_id, body.months)
    if not new:  # this payment was already counted
        return status_of(await db.get(FamilyPlan, family_id))
    row = await extend(db, family_id, MONTH * body.months)
    audit.record(db, user.id, "plan.paid_simulated", family_id, months=body.months)
    await db.commit()
    return status_of(row)


async def upgrade(db: AsyncSession, admin: User, user_id: uuid.UUID, body: Upgrade) -> PlanStatus:
    """By the owner's account, because our team knows the parent and not the family's id."""
    family_id = await repository.owned_family(db, user_id)
    if family_id is None:
        raise AppError(404, "no_family")
    row = await extend(db, family_id, timedelta(days=body.days))
    audit.record(db, admin.id, "plan.upgraded", family_id, days=body.days, owner=str(user_id))
    await db.commit()
    return status_of(row)


# ---------------------------------------------------------------- payments taken by hand (B114, Update 4 spec 5.2)


async def _billing(db: AsyncSession, family_id: uuid.UUID | None = None) -> list[FamilyBilling]:
    """Three queries for all families together, not one per family."""
    owners = await repository.owners(db, family_id)
    ids = [f for _, f in owners]
    plans = {p.family_id: p for p in await repository.plans_of(db, ids)}
    paid: dict[uuid.UUID, list[ManualPaymentOut]] = {}
    for m in await repository.payments_of(db, ids):
        paid.setdefault(m.family_id, []).append(ManualPaymentOut.model_validate(m, from_attributes=True))
    return [
        FamilyBilling(
            family_id=f,
            owner_id=u.id,
            owner_name=u.name,
            owner_email=u.email,
            owner_phone=u.phone,
            signed_up_at=u.consent_at,
            plan=status_of(plans.get(f)),
            payments=paid.get(f, []),
        )
        for u, f in owners
    ]


async def billing(db: AsyncSession) -> list[FamilyBilling]:
    """The list in which our team finds the family that paid."""
    return await _billing(db)


async def record_payment(db: AsyncSession, admin: User, family_id: uuid.UUID, body: ManualPaymentIn) -> FamilyBilling:
    """Never to an earlier day: a family keeps the time it already paid for."""
    found = await _billing(db, family_id)
    if not found:
        raise AppError(404, "no_family")
    db.add(
        ManualPayment(
            family_id=family_id,
            amount_uzs=body.amount_uzs,
            method=body.method.strip(),
            paid_until=body.paid_until,
            note=body.note.strip(),
            recorded_by=admin.id,
        )
    )
    end = datetime.combine(body.paid_until + timedelta(days=1), time(), TASHKENT).astimezone(UTC)
    row = await db.get(FamilyPlan, family_id)
    if row is None:
        row = FamilyPlan(family_id=family_id)
        db.add(row)
    if row.paid_until is None or row.paid_until < end:
        row.paid_until = end
    audit.record(db, admin.id, "payment.recorded", family_id, amount_uzs=body.amount_uzs, until=str(body.paid_until))
    await db.commit()
    return (await _billing(db, family_id))[0]
