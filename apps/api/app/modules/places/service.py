"""Places for Find help. A10.1: an admin adds and edits them; every change goes into the audit log.
A10.2: parents search them (free state centres first, then by distance) and report wrong information."""

import math
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts.models import Role, User
from app.modules.accounts.service import check_place
from app.modules.audit import service as audit
from app.modules.auth.service import normalize_phone
from app.modules.places import repository
from app.modules.places.models import Need, Place, PlaceKind
from app.modules.places.schemas import PlaceChange, PlaceIn, PlaceOut, PlaceView, ReportIn

PRICE_FRESH = timedelta(days=183)  # spec §11: a price older than 6 months shows "price not recently checked"
REQUIRED = [name for name, f in PlaceIn.model_fields.items() if f.is_required() or f.default is True]


def _check(p: Place) -> None:
    """The rules every saved place keeps: a real district, ages and prices in order, a mobile or landline number."""
    check_place(p.region, p.district)
    if p.age_min > p.age_max:
        raise AppError(422, "invalid_ages")
    if p.price_min is not None and p.price_max is not None and p.price_min > p.price_max:
        raise AppError(422, "invalid_prices")
    if p.phone is not None:
        phone = normalize_phone(p.phone)
        if not phone:
            raise AppError(422, "invalid_phone")
        p.phone = phone


async def _check_clinic(db: AsyncSession, clinic_id: uuid.UUID | None) -> None:
    """The linked account publishes the place's free times and sees its bookings, so it must be a clinic."""
    if clinic_id is not None and (await db.get(User, clinic_id) or User()).role != Role.clinic:
        raise AppError(422, "not_a_clinic")


def _out(p: Place) -> PlaceOut:
    """For our team: also the linked clinic account and the flag."""
    return PlaceOut.model_validate(p, from_attributes=True)


async def list_places(db: AsyncSession) -> list[PlaceOut]:
    """The work list of our team: what parents reported stands at the top."""
    return [_out(p) for p in await repository.all_places(db)]


async def add_place(db: AsyncSession, admin: User, body: PlaceIn) -> PlaceOut:
    """Checked before it is added, so that nothing wrong is ever shown to parents."""
    place = Place(**body.model_dump())
    _check(place)
    await _check_clinic(db, place.clinic_id)
    db.add(place)
    await db.flush()  # gives the place its id, for the audit entry
    audit.record(db, admin.id, "place.created", place.id, name=place.name)
    await db.commit()
    return _out(place)


async def change_place(db: AsyncSession, admin: User, place_id: uuid.UUID, body: PlaceChange) -> PlaceOut:
    """The new values are set on the row and then checked together with the old ones; an error saves nothing."""
    place = await db.get(Place, place_id)
    if place is None:
        raise AppError(404, "not_found")
    changes = body.model_dump(exclude_unset=True)
    if emptied := [f for f in REQUIRED if f in changes and changes[f] is None]:
        raise AppError(422, "invalid_place", fields=emptied)  # these can change, never be emptied
    # Before the new values are set: the question to the database would save them first, also an id that nobody has.
    await _check_clinic(db, changes.get("clinic_id", place.clinic_id))
    for field, value in changes.items():
        setattr(place, field, value)
    if "checked_at" in changes:
        place.flagged_at = None  # our team checked it again
    _check(place)
    audit.record(db, admin.id, "place.changed", place.id, fields=sorted(changes))
    await db.commit()
    return _out(place)


# ---------------------------------------------------------------- parents


def _km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distance on the Earth's surface (haversine)."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


async def search(
    db: AsyncSession,
    user: User,
    need: Need | None,
    lat: float | None,
    lng: float | None,
    region: str | None,
    district: str | None,
) -> list[PlaceView]:
    """Without a region or district in the question the parent's own count, so that near places stand first."""
    if not (-90 <= (lat or 0) <= 90 and -180 <= (lng or 0) <= 180):  # also "nan" and "inf", which are numbers here
        raise AppError(422, "validation_error")
    today = datetime.now(UTC).date()
    region, district = region or user.region, district or user.district
    mine = await repository.reported_by(db, user.id)
    views = []
    for p in await repository.open_places(db, need):
        km = _km(lat, lng, float(p.lat), float(p.lng)) if None not in (lat, lng, p.lat, p.lng) else None  # type: ignore[arg-type]
        views.append(
            PlaceView.model_validate(
                {
                    **p.__dict__,
                    "price_not_recently_checked": today - p.checked_at > PRICE_FRESH,
                    "distance_km": km,
                    "reported": p.id in mine,
                }
            )
        )
    # ponytail: sorted in Python over every active place (about 40 at launch); a SQL distance order when thousands.
    views.sort(
        key=lambda v: (
            v.kind != PlaceKind.state_centre,
            v.distance_km if v.distance_km is not None else math.inf,
            v.district != district,
            v.region != region,
            v.name,
        )
    )
    return views


async def report(db: AsyncSession, user: User, place_id: uuid.UUID, body: ReportIn) -> None:
    """The flag keeps the time of the first report, so that our team sees how long it waits."""
    place = await db.get(Place, place_id)
    if place is None or not place.active:
        raise AppError(404, "not_found")
    if not await repository.add_report(db, place_id, user.id, body.reason, body.note):
        return
    place.flagged_at = place.flagged_at or datetime.now(UTC)
    audit.record(db, user.id, "place.reported", place_id, reason=body.reason.value)
    await db.commit()
