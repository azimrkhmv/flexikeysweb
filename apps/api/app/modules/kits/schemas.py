"""What the Home Kit addresses take and return."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.kits.models import Delivery, KitStatus


class KitOut(ApiModel):
    slug: str
    name: dict[str, str]
    items: list[str]
    price_som: int


class KitOrderIn(ApiModel):
    product_slug: str
    child_id: uuid.UUID
    delivery: Delivery
    region: str
    district: str
    address: str | None = Field(default=None, max_length=300)  # needed for a courier
    pickup_place_id: uuid.UUID | None = None  # needed for a pickup
    phone: str
    # P17a "Allergies to materials (latex, rubber, dyes)?" Required to order (A11.2); "yes" names them.
    allergy: Literal["yes", "no"] | None = None
    allergy_which: str | None = Field(default=None, max_length=200)


class KitOrderOut(ApiModel):
    id: uuid.UUID
    product_slug: str
    child_id: uuid.UUID | None
    items: list[str]
    price_som: int
    delivery: Delivery
    region: str
    district: str
    address: str | None
    pickup_place_id: uuid.UUID | None
    phone: str
    allergy: Literal["yes", "no"]
    allergy_which: str | None
    allergy_checked: bool
    status: KitStatus
    status_at: datetime
    created_at: datetime


class StatusChange(ApiModel):
    status: KitStatus
    allergy_checked: bool = False  # confirming an order with material allergies: our team checked the box's materials
