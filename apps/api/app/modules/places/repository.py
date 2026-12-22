"""The database queries of the places, their free times, the bookings and the visit reminders."""

import uuid
from collections.abc import Sequence
from datetime import datetime, timedelta

from sqlalchemy import Row, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import User
from app.modules.places.models import OPEN, Booking, BookingStatus, Need, Place, PlaceReport, ReportReason, Slot


async def all_places(db: AsyncSession) -> list[Place]:
    """Hidden ones too: the flagged ones first, then by region, district and name."""
    query = select(Place).order_by(Place.flagged_at.is_(None), Place.region, Place.district, Place.name)
    return list(await db.scalars(query))


async def reported_by(db: AsyncSession, user_id: uuid.UUID) -> set[uuid.UUID]:
    """The ids of the places this person already reported."""
    query = select(PlaceReport.place_id).where(PlaceReport.user_id == user_id)
    return set(await db.scalars(query))


async def open_places(db: AsyncSession, need: Need | None) -> list[Place]:
    """Never a hidden one; every need when none is given."""
    query = select(Place).where(Place.active)
    if need is not None:
        query = query.where(Place.needs.contains([need.value]))
    return list(await db.scalars(query))


async def add_report(
    db: AsyncSession, place_id: uuid.UUID, user_id: uuid.UUID, reason: ReportReason, note: str | None
) -> bool:
    """Whether it is new: one report per person and place is enough, also when two arrive at once."""
    query = (
        insert(PlaceReport)
        .values(id=uuid.uuid4(), place_id=place_id, user_id=user_id, reason=reason, note=note)
        .on_conflict_do_nothing(index_elements=[PlaceReport.place_id, PlaceReport.user_id])
        .returning(PlaceReport.id)
    )
    return await db.scalar(query) is not None


# ---------------------------------------------------------------- a clinic's places and free times


async def places_of_clinic(db: AsyncSession, user_id: uuid.UUID) -> list[Place]:
    """The places an admin linked to this clinic account, by name."""
    query = select(Place).where(Place.clinic_id == user_id).order_by(Place.name)
    return list(await db.scalars(query))


async def slots_from(db: AsyncSession, place_id: uuid.UUID, start: datetime) -> list[Slot]:
    """Booked ones too, never a removed one; earliest first."""
    query = (
        select(Slot)
        .where(Slot.place_id == place_id, Slot.starts_at >= start, Slot.removed_at.is_(None))
        .order_by(Slot.starts_at)
    )
    return list(await db.scalars(query))


async def slots_near(
    db: AsyncSession, place_id: uuid.UUID, specialist: str | None, start: datetime, end: datetime
) -> list[Slot]:
    """The times of the same specialist that could overlap start-end: a time lasts at most 240 minutes. A removed one
    does not count, so that the clinic can publish the same hour again."""
    query = select(Slot).where(
        Slot.place_id == place_id,
        Slot.removed_at.is_(None),
        Slot.specialist.is_(None) if specialist is None else Slot.specialist == specialist,
        Slot.starts_at < end,
        Slot.starts_at > start - timedelta(minutes=240),
    )
    return list(await db.scalars(query))


async def lock_slot(db: AsyncSession, slot_id: uuid.UUID) -> Slot | None:
    """Booking a time and removing it wait for each other here. Always before a booking of the time is locked."""
    query = select(Slot).where(Slot.id == slot_id).with_for_update(key_share=True)
    return await db.scalar(query.execution_options(populate_existing=True))


async def is_booked(db: AsyncSession, slot_id: uuid.UUID) -> bool:
    """A cancelled booking does not count."""
    query = select(Booking.id).where(Booking.slot_id == slot_id, Booking.status != BookingStatus.cancelled)
    return await db.scalar(query) is not None


# ---------------------------------------------------------------- bookings


async def lock_booking(db: AsyncSession, booking_id: uuid.UUID) -> Booking | None:
    """The family and the clinic change a booking one after the other, and the second one sees what the first did."""
    query = select(Booking).where(Booking.id == booking_id).with_for_update(key_share=True)
    return await db.scalar(query.execution_options(populate_existing=True))


async def free_slots(db: AsyncSession, place_id: uuid.UUID, now: datetime) -> list[Slot]:
    """Still to come, not taken, not removed and not at a hidden place; earliest first."""
    taken = select(Booking.slot_id).where(Booking.status.in_(OPEN))
    query = (
        select(Slot)
        .join(Place, Place.id == Slot.place_id)
        .where(
            Slot.place_id == place_id,
            Place.active,
            Slot.starts_at > now,
            Slot.removed_at.is_(None),
            Slot.id.not_in(taken),
        )
        .order_by(Slot.starts_at)
    )
    return list(await db.scalars(query))


async def bookings_of_child(db: AsyncSession, child_id: uuid.UUID) -> list[Booking]:
    """Past and cancelled ones too, by the time of the visit."""
    query = (
        select(Booking)
        .join(Slot, Slot.id == Booking.slot_id)
        .where(Booking.child_id == child_id)
        .order_by(Slot.starts_at)
    )
    return list(await db.scalars(query))


async def bookings_of_place(db: AsyncSession, place_id: uuid.UUID, now: datetime) -> list[Booking]:
    """From now on, cancelled ones too, by the time of the visit."""
    query = (
        select(Booking)
        .join(Slot, Slot.id == Booking.slot_id)
        .where(Slot.place_id == place_id, Slot.starts_at >= now)
        .order_by(Slot.starts_at)
    )
    return list(await db.scalars(query))


# ---------------------------------------------------------------- visit reminders


async def due_reminders(db: AsyncSession, now: datetime, until: datetime) -> Sequence[Row[Booking, Slot, Place, User]]:
    """Every visit up to `until` whose last reminder is not handled yet, with the person who booked it."""
    query = (
        select(Booking, Slot, Place, User)
        .join(Slot, Slot.id == Booking.slot_id)
        .join(Place, Place.id == Slot.place_id)
        .join(User, User.id == Booking.booked_by)
        .where(
            Booking.status != BookingStatus.cancelled,
            Slot.starts_at > now,
            Slot.starts_at <= until,
            Booking.reminded_soon_at.is_(None),
        )
    )
    return (await db.execute(query)).all()
