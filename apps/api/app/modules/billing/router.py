"""The addresses of the family's plan and its payments (spec §14, B114): for the family, and for our team. The rules are
in service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Admin
from app.modules.auth.session import CurrentUser
from app.modules.billing import service
from app.modules.billing.schemas import FamilyBilling, ManualPaymentIn, PaymentIn, PlanStatus, Upgrade

router = APIRouter(prefix="/family", tags=["plan"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/plan")
async def get_plan(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> PlanStatus:
    return await service.get_plan(db, user)


@router.post("/trial")
async def start_trial(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> PlanStatus:
    """The owner chooses to try Pro: 14 days, once per family (409 trial_used; 403 owner_only for a helper). New
    families get these days by themselves when they finish signing up."""
    return await service.start_trial(db, user)


@router.post("/pay")
async def pay(body: PaymentIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> PlanStatus:
    """A simulated payment: the family is Pro for 30 days per month paid. Payments stay simulated until after the
    pilot (TASKS.md section 3); the production server refuses this (403 payments_not_available)."""
    return await service.pay(db, user, body)


# ---------------------------------------------------------------- our team


@admin_router.post("/users/{user_id}/pro")
async def upgrade(
    user_id: uuid.UUID, body: Upgrade, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> PlanStatus:
    """An admin makes the family this parent owns Pro for some days (for example after a payment by hand)."""
    return await service.upgrade(db, admin, user_id, body)


@admin_router.get("/billing")
async def billing(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[FamilyBilling]:
    """Every family, newest owner first: its plan now and the payments the team took by hand."""
    return await service.billing(db)


@admin_router.post("/families/{family_id}/payments", status_code=201)
async def record_payment(
    family_id: uuid.UUID, body: ManualPaymentIn, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> FamilyBilling:
    """Marks the family paid: keeps the payment and makes it Pro until the end of `paidUntil` (Tashkent), or longer
    if it already was. 404 no_family."""
    return await service.record_payment(db, admin, family_id, body)
