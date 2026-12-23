"""The addresses of the Home Kit (A11.1, spec §9): for the family, and for our team. The rules are in service.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Admin
from app.modules.auth.session import CurrentUser
from app.modules.kits import service
from app.modules.kits.schemas import KitOrderIn, KitOrderOut, KitOut, StatusChange

router = APIRouter(tags=["home kit"])
admin_router = APIRouter(prefix="/admin/kit-orders", tags=["home kit"])


@router.get("/kits")
async def kits(_: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[KitOut]:
    return await service.kits(db)


@router.post("/family/kit-orders", status_code=201)
async def order(body: KitOrderIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> KitOrderOut:
    """Owner only. 422 allergy_needed (P17a unanswered, or "yes" without which materials), unknown_kit,
    address_needed, unknown_place, invalid_phone, invalid_district."""
    return await service.order(db, user, body)


@router.get("/family/kit-orders")
async def family_orders(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[KitOrderOut]:
    """The family's orders, newest first; every member sees them."""
    return await service.family_orders(db, user)


@router.post("/family/kit-orders/{order_id}/cancel")
async def cancel(
    order_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> KitOrderOut:
    """Owner only, while the order is still placed (409 too_late after our team confirmed it)."""
    return await service.cancel(db, user, order_id)


# ---------------------------------------------------------------- our team


@admin_router.get("")
async def all_orders(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[KitOrderOut]:
    """Every order, the open ones first, newest first."""
    return await service.all_orders(db)


@admin_router.patch("/{order_id}")
async def move(
    order_id: uuid.UUID, body: StatusChange, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> KitOrderOut:
    """placed -> confirmed -> shipped -> delivered; cancelled before shipping. 409 invalid_status_change otherwise.
    An order with material allergies is confirmed only with allergyChecked (409 allergy_not_checked)."""
    return await service.move(db, admin, order_id, body)
