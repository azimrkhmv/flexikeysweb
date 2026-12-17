"""What the plan and payment addresses take and return."""

import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import Field

from app.core.schemas import ApiModel


class PlanStatus(ApiModel):
    plan: Literal["free", "pro"]
    trial: bool  # Pro because of the trial
    trial_used: bool  # the family has had its trial (it is once per family)
    trial_ends_at: datetime | None
    paid_until: datetime | None


class PaymentIn(ApiModel):
    payment_id: uuid.UUID  # made once per payment by the app; the same id sent again changes nothing
    months: int = Field(ge=1, le=12)


class Upgrade(ApiModel):
    days: int = Field(ge=1, le=400)


# ---------------------------------------------------------------- payments taken by hand (B114, Update 4 spec 5.2)


class ManualPaymentIn(ApiModel):
    amount_uzs: int = Field(ge=1, le=1_000_000_000)
    method: str = Field(min_length=1, max_length=40)  # free text: Payme, Click, card transfer, cash
    paid_until: date
    note: str = Field(default="", max_length=300)


class ManualPaymentOut(ApiModel):
    id: uuid.UUID
    amount_uzs: int
    method: str
    paid_until: date
    note: str
    created_at: datetime


class FamilyBilling(ApiModel):
    family_id: uuid.UUID
    owner_id: uuid.UUID
    owner_name: str | None
    owner_email: str | None  # B124
    owner_phone: str | None
    signed_up_at: datetime | None  # the free month runs from here (apps/web src/content/offer.ts)
    plan: PlanStatus
    payments: list[ManualPaymentOut]  # newest first
