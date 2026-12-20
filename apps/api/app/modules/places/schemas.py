"""What the addresses of the places, the clinics' free times and the bookings take and return."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import Field, model_validator

from app.core.schemas import ApiModel
from app.modules.places.models import BookingMode, BookingStatus, Need, PlaceKind, ReportReason

PlaceLang = Literal["uz", "ru", "en", "kaa"]  # kaa: Karakalpak


class PlaceIn(ApiModel):
    name: str = Field(min_length=1, max_length=120)
    kind: PlaceKind
    region: str
    district: str
    address: str | None = Field(default=None, max_length=200)
    map_url: str | None = Field(default=None, max_length=500, pattern=r"^https://")
    lat: Decimal | None = Field(default=None, ge=-90, le=90)
    lng: Decimal | None = Field(default=None, ge=-180, le=180)
    phone: str | None = None
    telegram: str | None = Field(default=None, max_length=64)
    languages: list[PlaceLang] = Field(min_length=1)
    needs: list[Need] = Field(min_length=1)
    age_min: int = Field(ge=0, le=30)
    age_max: int = Field(ge=0, le=30)
    works_with_cp: bool
    price_min: int | None = Field(default=None, ge=0)
    price_max: int | None = Field(default=None, ge=0)
    checked_at: date
    active: bool = True
    clinic_id: uuid.UUID | None = None  # the clinic account that publishes free times (role clinic)


class PlaceChange(ApiModel):
    """Only what is sent changes."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    kind: PlaceKind | None = None
    region: str | None = None
    district: str | None = None
    address: str | None = Field(default=None, max_length=200)
    map_url: str | None = Field(default=None, max_length=500, pattern=r"^https://")
    lat: Decimal | None = Field(default=None, ge=-90, le=90)
    lng: Decimal | None = Field(default=None, ge=-180, le=180)
    phone: str | None = None
    telegram: str | None = Field(default=None, max_length=64)
    languages: list[PlaceLang] | None = Field(default=None, min_length=1)
    needs: list[Need] | None = Field(default=None, min_length=1)
    age_min: int | None = Field(default=None, ge=0, le=30)
    age_max: int | None = Field(default=None, ge=0, le=30)
    works_with_cp: bool | None = None
    price_min: int | None = Field(default=None, ge=0)
    price_max: int | None = Field(default=None, ge=0)
    checked_at: date | None = None
    active: bool | None = None
    clinic_id: uuid.UUID | None = None


class PlaceOut(PlaceIn):
    id: uuid.UUID
    flagged_at: datetime | None  # a parent reported wrong information since the last check


class PlaceView(ApiModel):
    id: uuid.UUID
    name: str
    kind: PlaceKind
    region: str
    district: str
    address: str | None
    map_url: str | None
    phone: str | None
    telegram: str | None
    languages: list[str]
    needs: list[str]
    age_min: int
    age_max: int
    works_with_cp: bool
    price_min: int | None
    price_max: int | None
    checked_at: date
    lat: float | None
    lng: float | None
    price_not_recently_checked: bool  # checked more than 6 months ago
    distance_km: float | None  # when the parent's position and the place's are known
    reported: bool  # this person already reported wrong information about it


class ReportIn(ApiModel):
    reason: ReportReason
    note: str | None = Field(default=None, max_length=500)


# ---------------------------------------------------------------- a clinic's places and free times


class MyPlace(ApiModel):
    id: uuid.UUID
    name: str
    district: str


class SlotIn(ApiModel):
    starts_at: datetime
    minutes: int = Field(ge=10, le=240)
    specialist: str | None = Field(default=None, max_length=80)
    in_person: bool = True
    online: bool = False

    @model_validator(mode="after")
    def _mode(self) -> "SlotIn":
        if not (self.in_person or self.online):
            raise ValueError("in person, online, or both")
        if self.starts_at.tzinfo is None:
            raise ValueError("a time with its zone")
        return self


class SlotOut(SlotIn):
    __module__ = "app.modules.places.clinic"  # keeps its name in openapi.json

    id: uuid.UUID


# ---------------------------------------------------------------- bookings


class FreeSlot(ApiModel):
    id: uuid.UUID
    starts_at: datetime
    minutes: int
    specialist: str | None
    in_person: bool
    online: bool


class BookingIn(ApiModel):
    slot_id: uuid.UUID
    mode: BookingMode


class BookingOut(ApiModel):
    id: uuid.UUID
    slot_id: uuid.UUID
    place_id: uuid.UUID
    place_name: str
    starts_at: datetime
    minutes: int
    specialist: str | None
    mode: BookingMode
    status: BookingStatus
    online_link: str | None
    cancelled_by: str | None


class ClinicBooking(BookingOut):
    child_name: str
    child_birth_date: date
    parent_phone: str | None


class Decision(ApiModel):
    __module__ = "app.modules.places.bookings"  # keeps its name in openapi.json

    online_link: str | None = Field(default=None, max_length=500, pattern=r"^https://")
