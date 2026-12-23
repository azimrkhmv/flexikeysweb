"""The addresses of Find help: the places, a clinic's free times, and the bookings. The rules are in service.py,
clinic.py and bookings.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Admin, require_role
from app.modules.accounts.models import Role, User
from app.modules.auth.session import CurrentUser
from app.modules.places import bookings, clinic, service
from app.modules.places.models import Need
from app.modules.places.schemas import (
    BookingIn,
    BookingOut,
    ClinicBooking,
    Decision,
    FreeSlot,
    MyPlace,
    PlaceChange,
    PlaceIn,
    PlaceOut,
    PlaceView,
    ReportIn,
    SlotIn,
    SlotOut,
)

admin_router = APIRouter(prefix="/admin/places", tags=["places"])
router = APIRouter(prefix="/places", tags=["places"])
clinic_router = APIRouter(prefix="/clinic", tags=["clinic"])
bookings_router = APIRouter(tags=["booking"])
Clinic = Annotated[User, Depends(require_role(Role.clinic))]


@admin_router.get("")
async def list_places(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[PlaceOut]:
    """Every place, hidden ones too: flagged ones first, then by region, district and name."""
    return await service.list_places(db)


@admin_router.post("", status_code=201)
async def add_place(body: PlaceIn, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> PlaceOut:
    return await service.add_place(db, admin, body)


@admin_router.patch("/{place_id}")
async def change_place(
    place_id: uuid.UUID, body: PlaceChange, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> PlaceOut:
    return await service.change_place(db, admin, place_id, body)


# ---------------------------------------------------------------- parents


@router.get("")
async def search(
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    need: Need | None = None,
    lat: float | None = None,
    lng: float | None = None,
    region: str | None = None,
    district: str | None = None,
) -> list[PlaceView]:
    """Places that help with this need (all places without one): free state centres first, then by distance from
    the parent's position, or without it the parent's district, then region, first. Hidden places never show."""
    return await service.search(db, user, need, lat, lng, region, district)


@router.post("/{place_id}/reports", status_code=204)
async def report(
    place_id: uuid.UUID, body: ReportIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """A wrong price or a closed place: the place is flagged for our team. A second report by the same person
    changes nothing."""
    await service.report(db, user, place_id, body)


# ---------------------------------------------------------------- a clinic's places and free times


@clinic_router.get("/places")
async def my_places(user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]) -> list[MyPlace]:
    return await clinic.my_places(db, user)


@clinic_router.get("/places/{place_id}/slots")
async def slots(place_id: uuid.UUID, user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]) -> list[SlotOut]:
    """This place's free times from now on, earliest first."""
    return await clinic.slots(db, user, place_id)


@clinic_router.post("/places/{place_id}/slots", status_code=201)
async def add_slot(
    place_id: uuid.UUID, body: SlotIn, user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]
) -> SlotOut:
    """422 slot_in_past, slot_too_far (more than 3 months ahead); 409 slot_overlaps when the same specialist (or
    the place, when no specialist is named) already has a time then."""
    return await clinic.add_slot(db, user, place_id, body)


@clinic_router.delete("/places/{place_id}/slots/{slot_id}", status_code=204)
async def delete_slot(
    place_id: uuid.UUID, slot_id: uuid.UUID, user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    await clinic.delete_slot(db, user, place_id, slot_id)
    return Response(status_code=204)


# ---------------------------------------------------------------- bookings: the family


@bookings_router.get("/places/{place_id}/slots")
async def free_slots(
    place_id: uuid.UUID, _: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[FreeSlot]:
    """The free times still to come, earliest first. A taken time is not listed."""
    return await bookings.free_slots(db, place_id)


@bookings_router.post("/children/{child_id}/bookings", status_code=201)
async def book(
    child_id: uuid.UUID, body: BookingIn, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> BookingOut:
    """409 slot_taken when someone booked it first; 422 slot_gone (past or removed), mode_not_offered."""
    return await bookings.book(db, user, child_id, body)


@bookings_router.get("/children/{child_id}/bookings")
async def family_bookings(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[BookingOut]:
    """This child's bookings, cancelled ones too, by time."""
    return await bookings.family_bookings(db, user, child_id)


@bookings_router.post("/children/{child_id}/bookings/{booking_id}/cancel")
async def family_cancel(
    child_id: uuid.UUID, booking_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> BookingOut:
    """The time is free again for others."""
    return await bookings.family_cancel(db, user, child_id, booking_id)


# ---------------------------------------------------------------- bookings: the clinic


@bookings_router.get("/clinic/places/{place_id}/bookings")
async def clinic_bookings(
    place_id: uuid.UUID, user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[ClinicBooking]:
    """Bookings of this place from now on, earliest first; cancelled ones too."""
    return await bookings.clinic_bookings(db, user, place_id)


@bookings_router.post("/clinic/bookings/{booking_id}/confirm")
async def confirm(
    booking_id: uuid.UUID, body: Decision, user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]
) -> ClinicBooking:
    """Confirm, and for an online session give the link (422 online_link_needed without one)."""
    return await bookings.confirm(db, user, booking_id, body)


@bookings_router.post("/clinic/bookings/{booking_id}/cancel")
async def clinic_cancel(
    booking_id: uuid.UUID, user: Clinic, db: Annotated[AsyncSession, Depends(get_session)]
) -> ClinicBooking:
    return await bookings.clinic_cancel(db, user, booking_id)
