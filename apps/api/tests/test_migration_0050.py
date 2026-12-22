"""B216: a family that signed up while the website promised 30 free days keeps them (migration 0050)."""

import asyncio
import uuid
from datetime import UTC, datetime, timedelta

from alembic import command
from alembic.config import Config
from sqlalchemy import select

from app.core.db import SessionLocal, engine
from app.modules.accounts.models import Family, FamilyMember, MemberRole, Role, User
from app.modules.billing.models import FamilyPlan
from app.modules.billing.service import status_of

NOW = datetime.now(UTC)
Row = tuple[datetime | None, datetime | None, datetime]  # trial_started_at, paid_until, updated_at


def ago(days: float) -> datetime:
    return NOW - timedelta(days=days)


async def add_family(
    signed_up: datetime | None,
    *,
    trial: datetime | None = None,
    paid: datetime | None = None,
    role: Role = Role.parent,
    helper_signed_up: datetime | None = None,
) -> uuid.UUID:
    """One owner with a family; a plan row only when it has a date, and a helper only when their sign-up is given."""
    async with SessionLocal() as db:
        family, owner = Family(), User(role=role, consent_at=signed_up)
        db.add_all([family, owner])
        await db.flush()
        db.add(FamilyMember(family_id=family.id, user_id=owner.id, role=MemberRole.owner))
        if trial or paid:
            db.add(FamilyPlan(family_id=family.id, trial_started_at=trial, paid_until=paid))
        if helper_signed_up:
            helper = User(role=Role.parent, consent_at=helper_signed_up)
            db.add(helper)
            await db.flush()
            db.add(FamilyMember(family_id=family.id, user_id=helper.id, role=MemberRole.helper))
        await db.commit()
        return family.id


async def add_all() -> dict[str, uuid.UUID]:
    families = {
        "5 days, no row": await add_family(ago(5)),
        "10 days, used trial": await add_family(ago(10), trial=ago(9)),
        "20 days, paid": await add_family(ago(20), paid=NOW + timedelta(days=60)),
        "29.9 days": await add_family(ago(29.9)),
        "1 day, later start": await add_family(ago(1), trial=NOW + timedelta(days=20)),
        "40 days, no row": await add_family(ago(40)),
        "40 days, used trial": await add_family(ago(40), trial=ago(39)),
        "never signed up": await add_family(None),
        "staff": await add_family(ago(5), role=Role.therapist),
        "40 days, new helper": await add_family(ago(40), helper_signed_up=ago(5)),
    }
    await engine.dispose()
    return families


async def rows(families: dict[str, uuid.UUID]) -> dict[str, Row]:
    """The plan rows there are, by the names above."""
    names = {family: name for name, family in families.items()}
    async with SessionLocal() as db:
        found = await db.scalars(select(FamilyPlan).where(FamilyPlan.family_id.in_(names)))
        out = {names[p.family_id]: (p.trial_started_at, p.paid_until, p.updated_at) for p in found}
    await engine.dispose()
    return out


def migrate() -> None:
    config = Config("alembic.ini")
    command.downgrade(config, "0049")
    command.upgrade(config, "head")


def test_a_family_of_the_last_30_days_keeps_its_30_free_days() -> None:
    families = asyncio.run(add_all())
    before = asyncio.run(rows(families))
    migrate()
    after = asyncio.run(rows(families))

    def ends(name: str) -> datetime | None:
        trial, paid, _ = after[name]
        return status_of(FamilyPlan(trial_started_at=trial, paid_until=paid)).trial_ends_at

    signed_up = {"5 days, no row": 5, "10 days, used trial": 10, "20 days, paid": 20, "29.9 days": 29.9}
    for name, days in signed_up.items():
        assert ends(name) == ago(days) + timedelta(days=30), name
    assert after["20 days, paid"][1] == NOW + timedelta(days=60)
    fresh = status_of(FamilyPlan(trial_started_at=after["5 days, no row"][0]))  # its start lies in the future
    assert (fresh.plan, fresh.trial, fresh.trial_used) == ("pro", True, True)

    unchanged = {"1 day, later start", "40 days, used trial"}
    assert {n: after[n] for n in unchanged} == {n: before[n] for n in unchanged}
    assert set(after) == set(signed_up) | unchanged  # nobody else got a row: 40 days, not signed up, staff, a helper

    migrate()
    assert asyncio.run(rows(families)) == after  # a second run changes nothing, not even updated_at
