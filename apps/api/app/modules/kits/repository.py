"""The database queries of the Home Kit."""

import uuid
from typing import Any

from sqlalchemy import CursorResult, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.kits.models import KitOrder, KitProduct, KitStatus


async def active_kits(db: AsyncSession) -> list[KitProduct]:
    """Only the boxes that can be ordered today."""
    query = select(KitProduct).where(KitProduct.active).order_by(KitProduct.slug)
    return list(await db.scalars(query))


async def orders_of(db: AsyncSession, family_id: uuid.UUID) -> list[KitOrder]:
    """Newest first."""
    query = select(KitOrder).where(KitOrder.family_id == family_id).order_by(KitOrder.created_at.desc())
    return list(await db.scalars(query))


async def all_orders(db: AsyncSession) -> list[KitOrder]:
    """The open ones first, because they still need work; in both groups the newest first."""
    done = KitOrder.status.in_([KitStatus.delivered, KitStatus.cancelled])
    query = select(KitOrder).order_by(done, KitOrder.created_at.desc())
    return list(await db.scalars(query))


async def upsert_kits(db: AsyncSession, rows: list[dict[str, Any]]) -> None:
    """Add new boxes and update known ones, so that loading the file twice is safe."""
    stmt = insert(KitProduct).values(rows)
    changed = {c: stmt.excluded[c] for c in ("name", "items", "price_som", "active")}
    await db.execute(stmt.on_conflict_do_update(index_elements=["slug"], set_=changed | {"updated_at": func.now()}))


async def hide_kits_except(db: AsyncSession, slugs: list[str]) -> None:
    """Hide, not delete: old orders still name these boxes."""
    await db.execute(update(KitProduct).where(KitProduct.slug.not_in(slugs)).values(active=False))


async def clear_orders_without_family(db: AsyncSession) -> int:
    """Only finished orders: an open one still needs the phone and the address. Returns how many."""
    query = (
        update(KitOrder)
        .where(
            KitOrder.family_id.is_(None),
            KitOrder.status.in_([KitStatus.delivered, KitStatus.cancelled]),
            KitOrder.phone != "",
        )
        .values(phone="", address=None, allergy_secret="")
    )
    result: CursorResult[Any] = await db.execute(query)  # type: ignore[assignment]
    return result.rowcount
