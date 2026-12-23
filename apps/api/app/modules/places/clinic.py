"""Clinic accounts (A10.3): a clinic sees only the places an admin linked to it, and publishes their free times.
Another clinic gets 404 for those places, as if they did not exist."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.models import User
from app.modules.places import repository
from app.modules.places.models import Place, Slot
from app.modules.places.schemas import MyPlace, SlotIn, SlotOut

AHEAD = timedelta(days=90)  # free times are published at most 3 months ahead


async def my_place(db: AsyncSession, user: User, place_id: uuid.UUID) -> Place:
    """Every address of a clinic about one place starts here, also the bookings."""
    place = await db.get(Place, place_id)
    if place is None or place.clinic_id != user.id:  # product rule 6: the bookings name the children
        raise AppError(404, "not_found")
    return place


async def my_places(db: AsyncSession, user: User) -> list[MyPlace]:
    """Hidden places too: the clinic keeps its times and bookings there."""
    return [MyPlace(id=p.id, name=p.name, district=p.district) for p in await repository.places_of_clinic(db, user.id)]


async def slots(db: AsyncSession, user: User, place_id: uuid.UUID) -> list[SlotOut]:
    """Booked times too, so that the clinic sees its whole calendar."""
    await my_place(db, user, place_id)
    rows = await repository.slots_from(db, place_id, datetime.now(UTC))
    return [SlotOut.model_validate(s, from_attributes=True) for s in rows]


async def add_slot(db: AsyncSession, user: User, place_id: uuid.UUID, body: SlotIn) -> SlotOut:
    """One specialist cannot see two children at once."""
    await my_place(db, user, place_id)
    now = datetime.now(UTC)
    if body.starts_at <= now:
        raise AppError(422, "slot_in_past")
    if body.starts_at > now + AHEAD:
        raise AppError(422, "slot_too_far")
    end = body.starts_at + timedelta(minutes=body.minutes)
    same = await repository.slots_near(db, place_id, body.specialist, body.starts_at, end)
    if any(s.starts_at + timedelta(minutes=s.minutes) > body.starts_at for s in same):
        raise AppError(409, "slot_overlaps")
    slot = Slot(place_id=place_id, **body.model_dump())
    db.add(slot)
    await db.commit()
    return SlotOut.model_validate(slot, from_attributes=True)


async def delete_slot(db: AsyncSession, user: User, place_id: uuid.UUID, slot_id: uuid.UUID) -> None:
    """Only a time nobody has booked. The row stays, because a cancelled visit is still in the family's list."""
    await my_place(db, user, place_id)
    slot = await repository.lock_slot(db, slot_id)
    if slot is None or slot.place_id != place_id or slot.removed_at is not None:
        raise AppError(404, "not_found")
    if await repository.is_booked(db, slot_id):
        raise AppError(409, "slot_booked")  # cancel the booking first, so the family is told
    slot.removed_at = datetime.now(UTC)
    await db.commit()
