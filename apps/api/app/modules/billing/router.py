"""The family's plan: Free or Pro, and the 7-day trial of Pro (spec §14)."""

import uuid
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import AppError
from app.core.schemas import ApiModel
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.access import Admin
from app.modules.accounts.models import FamilyMember, MemberRole, User
from app.modules.audit import service as audit
from app.modules.auth.session import CurrentUser
from app.modules.billing.models import FamilyPlan, ManualPayment, Payment
from app.modules.billing.schemas import PlanStatus
from app.modules.billing.service import family_of, plan_of, status_of

router = APIRouter(prefix="/family", tags=["plan"])


@router.get("/plan")
async def get_plan(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> PlanStatus:
    family_id, _ = await family_of(db, user)
    return await plan_of(db, family_id)


@router.post("/trial")
async def start_trial(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> PlanStatus:
    """The owner chooses to try Pro: 7 days, once per family (409 trial_used; 403 owner_only for a helper)."""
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

MONTH = timedelta(days=30)


async def extend(db: AsyncSession, family_id: uuid.UUID, days: timedelta) -> FamilyPlan:
    """Pro for `days` more, from today or from when Pro already ends."""
    row = await db.get(FamilyPlan, family_id)
    if row is None:
        row = FamilyPlan(family_id=family_id)
        db.add(row)
    now = datetime.now(UTC)
    row.paid_until = max(now, row.paid_until or now) + days
    return row


class PaymentIn(ApiModel):
    payment_id: uuid.UUID  # made once per payment by the app; the same id sent again changes nothing
    months: int = Field(ge=1, le=12)


@router.post("/pay")
async def pay(body: PaymentIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> PlanStatus:
    """A simulated payment: the family is Pro for 30 days per month paid. Payments stay simulated until after the
    pilot (TASKS.md section 3); the production server refuses this (403 payments_not_available)."""
    if settings.env == "prod":
        raise AppError(403, "payments_not_available")
    family_id, role = await family_of(db, user)
    if role != MemberRole.owner:
        raise AppError(403, "owner_only")
    new = await db.scalar(
        insert(Payment)
        .values(id=body.payment_id, family_id=family_id, months=body.months)
        .on_conflict_do_nothing()
        .returning(Payment.id)
    )
    if new is None:  # this payment was already counted
        return status_of(await db.get(FamilyPlan, family_id))
    row = await extend(db, family_id, MONTH * body.months)
    audit.record(db, user.id, "plan.paid_simulated", family_id, months=body.months)
    await db.commit()
    return status_of(row)


admin_router = APIRouter(prefix="/admin", tags=["admin"])


class Upgrade(ApiModel):
    days: int = Field(ge=1, le=400)


@admin_router.post("/users/{user_id}/pro")
async def upgrade(
    user_id: uuid.UUID, body: Upgrade, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> PlanStatus:
    """An admin makes the family this parent owns Pro for some days (for example after a payment by hand)."""
    family_id = await db.scalar(
        select(FamilyMember.family_id).where(FamilyMember.user_id == user_id, FamilyMember.role == MemberRole.owner)
    )
    if family_id is None:
        raise AppError(404, "no_family")
    row = await extend(db, family_id, timedelta(days=body.days))
    audit.record(db, admin.id, "plan.upgraded", family_id, days=body.days, owner=str(user_id))
    await db.commit()
    return status_of(row)


# ---------------------------------------------------------------- payments taken by hand (B114, Update 4 spec 5.2)


class ManualPaymentIn(ApiModel):
    amount_uzs: int = Field(ge=1, le=1_000_000_000)
    method: str = Field(min_length=1, max_length=40)  # free text: Payme, Click, card transfer, cash
    paid_until: date
    note: str = Field(default="", max_length=300)


class ManualPaymentOut(ApiModel):
    id: uuid.UUID
    amount_uzs: int
    method: str
    paid_until: date
    note: str
    created_at: datetime


class FamilyBilling(ApiModel):
    family_id: uuid.UUID
    owner_id: uuid.UUID
    owner_name: str | None
    owner_email: str | None  # B124
    owner_phone: str | None
    signed_up_at: datetime | None  # the free month runs from here (apps/web src/content/offer.ts)
    plan: PlanStatus
    payments: list[ManualPaymentOut]  # newest first


async def _billing(db: AsyncSession, family_id: uuid.UUID | None = None) -> list[FamilyBilling]:
    q = (
        select(User, FamilyMember.family_id)
        .join(FamilyMember, (FamilyMember.user_id == User.id) & (FamilyMember.role == MemberRole.owner))
        .order_by(User.created_at.desc())
    )
    if family_id is not None:
        q = q.where(FamilyMember.family_id == family_id)
    owners = (await db.execute(q)).all()
    ids = [f for _, f in owners]
    plans = {p.family_id: p for p in (await db.scalars(select(FamilyPlan).where(FamilyPlan.family_id.in_(ids)))).all()}
    paid: dict[uuid.UUID, list[ManualPaymentOut]] = {}
    rows = await db.scalars(
        select(ManualPayment).where(ManualPayment.family_id.in_(ids)).order_by(ManualPayment.created_at.desc())
    )
    for m in rows.all():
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


@admin_router.get("/billing")
async def billing(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[FamilyBilling]:
    """Every family, newest owner first: its plan now and the payments the team took by hand."""
    return await _billing(db)


@admin_router.post("/families/{family_id}/payments", status_code=201)
async def record_payment(
    family_id: uuid.UUID, body: ManualPaymentIn, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> FamilyBilling:
    """Marks the family paid: keeps the payment and makes it Pro until the end of `paidUntil` (Tashkent), or longer
    if it already was. 404 no_family."""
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
