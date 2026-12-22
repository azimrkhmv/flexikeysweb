"""Free and Pro (spec §14), one plan per family. Payments are simulated until after the pilot (TASKS.md section 3)."""

import uuid
from datetime import date, datetime

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, IdTimeMixin, TimeMixin


class FamilyPlan(TimeMixin, Base):
    """A family without a row is on Free and has not tried Pro yet."""

    __tablename__ = "family_plans"

    family_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), primary_key=True)
    # The 14 free days of Pro, once per family: from the end of sign-up (B216; before it, when the parent chose it).
    trial_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Pro until this moment: a payment (A7.3) or an admin's upgrade.
    paid_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Payment(TimeMixin, Base):
    """One payment message, kept so the same message never makes a family Pro twice."""

    __tablename__ = "payments"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)  # the payment's own id, sent with the message
    family_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    months: Mapped[int]


class ManualPayment(IdTimeMixin, Base):
    """A payment the team took by hand (B114: Payme, Click, card transfer or cash; no payment provider yet). Recording
    one makes the family paid (Pro) until the end of `paid_until`, Tashkent time."""

    __tablename__ = "manual_payments"

    family_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("families.id", ondelete="CASCADE"), index=True)
    amount_uzs: Mapped[int] = mapped_column(BigInteger)
    method: Mapped[str] = mapped_column(String(40))
    paid_until: Mapped[date] = mapped_column(Date)
    note: Mapped[str] = mapped_column(String(300), default="")
    recorded_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
