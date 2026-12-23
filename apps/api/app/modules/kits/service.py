"""Home Kit orders (A11.1, spec §9): the family's owner orders the standard box for a child, by courier to an address
or for pickup at a partner centre; an admin moves the order on until it is delivered. No money passes here yet
(payments are simulated until after the pilot); the order keeps the price and the items of the day."""

import json
import uuid
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json, encrypt_json
from app.core.errors import AppError
from app.modules.accounts.models import MemberRole, User
from app.modules.accounts.service import check_place
from app.modules.audit import service as audit
from app.modules.auth.service import normalize_phone
from app.modules.billing.service import family_of
from app.modules.children.service import get_visible_child
from app.modules.kits import repository
from app.modules.kits.models import Delivery, KitOrder, KitProduct, KitStatus
from app.modules.kits.schemas import KitOrderIn, KitOrderOut, KitOut, StatusChange
from app.modules.places.models import Place

KITS = Path(__file__).parents[2] / "content" / "kits.json"
# What an admin may move an order to next; a cancelled or delivered order stays as it is.
NEXT = {
    KitStatus.placed: {KitStatus.confirmed, KitStatus.cancelled},
    KitStatus.confirmed: {KitStatus.shipped, KitStatus.cancelled},
    KitStatus.shipped: {KitStatus.delivered},
}


def _out(o: KitOrder) -> KitOrderOut:
    """The allergy answer is stored encrypted, so it is opened here."""
    # Empty: the family is deleted and the answer with it (`forget_deleted_families`). The address knows only yes or no.
    allergy = decrypt_json(o.allergy_secret) if o.allergy_secret else {"answer": "no", "which": None}
    return KitOrderOut.model_validate(
        {**o.__dict__, "allergy": allergy["answer"], "allergy_which": allergy["which"],
         "allergy_checked": o.allergy_checked_at is not None}
    )  # fmt: skip


async def _owner_family(db: AsyncSession, user: User) -> uuid.UUID:
    """Only the owner orders or cancels; a helper only sees the orders."""
    family_id, role = await family_of(db, user)
    if role != MemberRole.owner:
        raise AppError(403, "owner_only")
    return family_id


def _which_allergy(body: KitOrderIn) -> str | None:
    """The materials the parent named, or None. No order without an answer, and a "yes" must name them."""
    which = (body.allergy_which or "").strip() or None
    if body.allergy is None or (body.allergy == "yes" and which is None):  # product rule 2
        raise AppError(422, "allergy_needed")  # spec: material allergies are checked before the kit is sent
    return which


async def _check_delivery(db: AsyncSession, body: KitOrderIn) -> None:
    """The box must be able to arrive: a courier needs an address, a pickup needs a centre that is not hidden."""
    check_place(body.region, body.district)
    if body.delivery == Delivery.courier and not (body.address or "").strip():
        raise AppError(422, "address_needed")
    if body.delivery == Delivery.pickup:
        place = await db.get(Place, body.pickup_place_id) if body.pickup_place_id else None
        if place is None or not place.active:
            raise AppError(422, "unknown_place")


async def kits(db: AsyncSession) -> list[KitOut]:
    """The boxes a family can choose from."""
    return [KitOut.model_validate(k, from_attributes=True) for k in await repository.active_kits(db)]


async def order(db: AsyncSession, user: User, body: KitOrderIn) -> KitOrderOut:
    """The order copies the price and the items of the box, because the box may change later."""
    family_id = await _owner_family(db, user)
    child = await get_visible_child(db, user, body.child_id)
    if child.family_id != family_id:  # product rule 6: a child of a family where this person only helps
        raise AppError(404, "not_found")
    which = _which_allergy(body)
    kit = await db.get(KitProduct, body.product_slug)
    if kit is None or not kit.active:
        raise AppError(422, "unknown_kit")
    await _check_delivery(db, body)
    phone = normalize_phone(body.phone)
    if not phone:
        raise AppError(422, "invalid_phone")
    o = KitOrder(
        family_id=family_id,
        child_id=child.id,
        product_slug=kit.slug,
        items=kit.items,
        price_som=kit.price_som,
        delivery=body.delivery,
        region=body.region,
        district=body.district,
        address=body.address.strip() if body.delivery == Delivery.courier and body.address else None,
        pickup_place_id=body.pickup_place_id if body.delivery == Delivery.pickup else None,
        phone=phone,
        allergy_secret=encrypt_json({"answer": body.allergy, "which": which if body.allergy == "yes" else None}),
        status_at=datetime.now(UTC),
        ordered_by=user.id,
    )
    db.add(o)
    await db.flush()  # gives the order its id, for the audit entry
    audit.record(db, user.id, "kit.ordered", child.id, order=str(o.id), kit=kit.slug)
    await db.commit()
    return _out(o)


async def family_orders(db: AsyncSession, user: User) -> list[KitOrderOut]:
    """Every member of the family, so that a helper knows when the box comes."""
    family_id, _ = await family_of(db, user)
    return [_out(o) for o in await repository.orders_of(db, family_id)]


async def cancel(db: AsyncSession, user: User, order_id: uuid.UUID) -> KitOrderOut:
    """Only a placed order: after our team confirmed it, only our team can still cancel it."""
    family_id = await _owner_family(db, user)
    o = await db.get(KitOrder, order_id)
    if o is None or o.family_id != family_id:  # product rule 6
        raise AppError(404, "not_found")
    if o.status != KitStatus.placed:
        raise AppError(409, "too_late")
    o.status, o.status_at = KitStatus.cancelled, datetime.now(UTC)
    audit.record(db, user.id, "kit.cancelled", o.child_id, order=str(o.id), by="family")
    await db.commit()
    return _out(o)


# ---------------------------------------------------------------- our team


async def all_orders(db: AsyncSession) -> list[KitOrderOut]:
    """The work list of our team."""
    return [_out(o) for o in await repository.all_orders(db)]


async def move(db: AsyncSession, admin: User, order_id: uuid.UUID, body: StatusChange) -> KitOrderOut:
    """One step at a time (`NEXT`), so that no box is sent before our team confirmed the order."""
    o = await db.get(KitOrder, order_id)
    if o is None:
        raise AppError(404, "not_found")
    if body.status not in NEXT.get(o.status, set()):
        raise AppError(409, "invalid_status_change", now=o.status.value)
    if body.status == KitStatus.confirmed and decrypt_json(o.allergy_secret)["answer"] == "yes":  # product rule 2
        if not body.allergy_checked:
            raise AppError(409, "allergy_not_checked")
        o.allergy_checked_at = datetime.now(UTC)
    o.status, o.status_at = body.status, datetime.now(UTC)
    audit.record(db, admin.id, f"kit.{body.status.value}", o.child_id, order=str(o.id))
    await db.commit()
    return _out(o)


# ---------------------------------------------------------------- server command, nightly job


async def load_kits(db: AsyncSession) -> int:
    """Add or update every box of kits.json; one that left the file stays, inactive (old orders name it)."""
    rows = [
        {"slug": k["slug"], "name": k["name"], "items": k["items"], "price_som": k["priceSom"], "active": True}
        for k in json.loads(KITS.read_text("utf-8"))["kits"]
    ]
    await repository.upsert_kits(db, rows)
    await repository.hide_kits_except(db, [r["slug"] for r in rows])
    await db.commit()
    return len(rows)


async def forget_deleted_families(db: AsyncSession) -> int:
    """B187: a finished order stays for accounting (box, price, dates), but after the family deleted its account nobody
    needs its phone, address and allergy answer any more. An open order is cleared once it is delivered or cancelled."""
    cleared = await repository.clear_orders_without_family(db)
    await db.commit()
    return cleared
