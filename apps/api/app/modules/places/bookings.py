"""Booking (A10.4, spec §11): a family books a free time, in person or online; the clinic confirms or cancels and adds
the online link; either side can cancel. The database refuses a second booking of the same time
(uq_bookings_one_per_slot), so two families pressing at once cannot both get it.

The family pays the clinic directly; no money passes here. The clinic sees the child's name and birth date and the
phone of the person who booked, which the family gives by booking (empty if the account has only an email).
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.models import User
from app.modules.audit import service as audit
from app.modules.children.models import Child
from app.modules.children.service import get_visible_child
from app.modules.places import repository
from app.modules.places.clinic import my_place
from app.modules.places.models import OPEN, Booking, BookingMode, BookingStatus, Place, Slot
from app.modules.places.schemas import BookingIn, BookingOut, ClinicBooking, Decision, FreeSlot


async def _out(db: AsyncSession, b: Booking) -> BookingOut:
    """With the time and the place, so that the website does not have to ask for them."""
    slot = await db.get(Slot, b.slot_id)
    assert slot is not None  # noqa: S101 (a booking's slot goes only with the booking; a removed one stays)
    place = await db.get(Place, slot.place_id)
    return BookingOut(
        id=b.id,
        slot_id=b.slot_id,
        place_id=slot.place_id,
        place_name=place.name if place else "",
        starts_at=slot.starts_at,
        minutes=slot.minutes,
        specialist=slot.specialist,
        mode=b.mode,
        status=b.status,
        online_link=b.online_link,
        cancelled_by=b.cancelled_by,
    )


# ---------------------------------------------------------------- the family


async def free_slots(db: AsyncSession, place_id: uuid.UUID) -> list[FreeSlot]:
    """What a family can still book at this place; nothing for a hidden place."""
    rows = await repository.free_slots(db, place_id, datetime.now(UTC))
    return [FreeSlot.model_validate(s, from_attributes=True) for s in rows]


async def book(db: AsyncSession, user: User, child_id: uuid.UUID, body: BookingIn) -> BookingOut:
    """Nobody looks first whether the time is taken: only the database can decide between two at the same moment. The
    time is locked, so that the clinic cannot remove it in that moment."""
    await get_visible_child(db, user, child_id)
    slot = await repository.lock_slot(db, body.slot_id)
    if slot is None or slot.removed_at is not None or slot.starts_at <= datetime.now(UTC):
        raise AppError(422, "slot_gone")
    place = await db.get(Place, slot.place_id)
    if place is None or not place.active:
        raise AppError(422, "slot_gone")
    if not (slot.online if body.mode == BookingMode.online else slot.in_person):
        raise AppError(422, "mode_not_offered")
    booking = Booking(slot_id=slot.id, child_id=child_id, booked_by=user.id, mode=body.mode)
    db.add(booking)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise AppError(409, "slot_taken") from None
    audit.record(db, user.id, "booking.made", child_id, booking=str(booking.id))
    await db.commit()
    return await _out(db, booking)


async def family_bookings(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[BookingOut]:
    """Every member of the family, so that a helper knows when the visit is."""
    await get_visible_child(db, user, child_id)
    return [await _out(db, b) for b in await repository.bookings_of_child(db, child_id)]


async def family_cancel(db: AsyncSession, user: User, child_id: uuid.UUID, booking_id: uuid.UUID) -> BookingOut:
    """Cancelling twice is no error and changes nothing the second time."""
    await get_visible_child(db, user, child_id)
    b = await repository.lock_booking(db, booking_id)
    if b is None or b.child_id != child_id:  # product rule 6
        raise AppError(404, "not_found")
    if b.status in OPEN:
        b.status, b.cancelled_by = BookingStatus.cancelled, "family"
        audit.record(db, user.id, "booking.cancelled", child_id, booking=str(b.id), by="family")
        await db.commit()
    return await _out(db, b)


# ---------------------------------------------------------------- the clinic


async def _clinic_out(db: AsyncSession, b: Booking) -> ClinicBooking:
    """Only what the clinic needs for the visit: who the child is and whom to call."""
    child = await db.get(Child, b.child_id)
    parent = await db.get(User, b.booked_by) if b.booked_by else None
    assert child is not None  # noqa: S101 (a child's bookings go with the child)
    return ClinicBooking(
        **(await _out(db, b)).model_dump(), child_name=child.name, child_birth_date=child.birth_date,
        parent_phone=parent.phone if parent else None,
    )  # fmt: skip


async def clinic_bookings(db: AsyncSession, user: User, place_id: uuid.UUID) -> list[ClinicBooking]:
    """The visits the clinic still has to prepare for."""
    await my_place(db, user, place_id)
    rows = await repository.bookings_of_place(db, place_id, datetime.now(UTC))
    return [await _clinic_out(db, b) for b in rows]


async def _clinic_booking(db: AsyncSession, user: User, booking_id: uuid.UUID) -> Booking:
    """The booking, locked for a change, if it is at a place of this clinic; 404 otherwise."""
    b = await repository.lock_booking(db, booking_id)
    slot = await db.get(Slot, b.slot_id) if b else None
    if b is None or slot is None:
        raise AppError(404, "not_found")
    await my_place(db, user, slot.place_id)  # another clinic's booking does not exist for this one
    return b


async def confirm(db: AsyncSession, user: User, booking_id: uuid.UUID, body: Decision) -> ClinicBooking:
    """Also for a confirmed booking: so the clinic can change the link."""
    b = await _clinic_booking(db, user, booking_id)
    if b.status == BookingStatus.cancelled:
        raise AppError(409, "booking_cancelled")
    link = body.online_link or b.online_link
    if b.mode == BookingMode.online and not link:
        raise AppError(422, "online_link_needed")
    b.status, b.online_link = BookingStatus.confirmed, link
    audit.record(db, user.id, "booking.confirmed", b.child_id, booking=str(b.id))
    await db.commit()
    return await _clinic_out(db, b)


async def clinic_cancel(db: AsyncSession, user: User, booking_id: uuid.UUID) -> ClinicBooking:
    """Like the family's: cancelling twice changes nothing, and the time is free again for others."""
    b = await _clinic_booking(db, user, booking_id)
    if b.status in OPEN:
        b.status, b.cancelled_by = BookingStatus.cancelled, "clinic"
        audit.record(db, user.id, "booking.cancelled", b.child_id, booking=str(b.id), by="clinic")
        await db.commit()
    return await _clinic_out(db, b)
