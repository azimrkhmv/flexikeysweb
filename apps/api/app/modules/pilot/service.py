"""The pilot numbers and the centre links (B113, Update 4 spec 4). Admins only (with the second step); only the sign-up
step also asks here, for the centre link behind a ref code."""

import re
import uuid
from collections import Counter, defaultdict
from collections.abc import Sequence
from datetime import date, datetime

from sqlalchemy import Row
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.time import TASHKENT
from app.modules.accounts.models import User
from app.modules.audit import service as audit
from app.modules.pilot import repository, rules
from app.modules.pilot.models import CenterLink
from app.modules.pilot.schemas import (
    CenterCount,
    CenterLinkIn,
    CenterLinkOut,
    DayCount,
    PilotOut,
    QuietFamily,
    RegionCount,
)

CODE = re.compile(r"^[a-z0-9][a-z0-9-]{1,31}$")


def clean_code(raw: str | None) -> str | None:
    """A ref code as the website sends it: trimmed, lowercase; None if it cannot be one."""
    code = (raw or "").strip().lower()
    return code if CODE.fullmatch(code) else None


async def link_for(db: AsyncSession, raw: str | None) -> CenterLink | None:
    """None for an unknown code, so that a wrong link never stops a sign-up."""
    code = clean_code(raw)
    return await repository.link_by_code(db, code) if code else None


# ---------------------------------------------------------------- centre links


async def _links(db: AsyncSession) -> list[CenterLinkOut]:
    """A link that brought nobody yet is in the list too, with 0."""
    counts = await repository.signups_by_code(db)
    rows = await repository.center_links(db)
    return [
        CenterLinkOut(id=r.id, name=r.name, code=r.code, created_at=r.created_at, signups=counts.get(r.code, 0))
        for r in rows
    ]


async def center_links(db: AsyncSession) -> list[CenterLinkOut]:
    """Shows our team which centre brings families."""
    return await _links(db)


async def add_center_link(db: AsyncSession, admin: User, body: CenterLinkIn) -> list[CenterLinkOut]:
    """The database decides whether the code is taken, so that two admins cannot take it at once."""
    code = clean_code(body.code)
    if not code:
        raise AppError(422, "invalid_ref_code")
    link = CenterLink(name=body.name.strip(), code=code)
    db.add(link)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise AppError(409, "code_taken") from None
    audit.record(db, admin.id, "center_link.created", link.id, code=code)
    await db.commit()
    return await _links(db)


# ---------------------------------------------------------------- pilot numbers


async def active_days(db: AsyncSession) -> dict[uuid.UUID, set[date]]:
    """Per family, the Tashkent days with a finished exercise or game: a task marked done or a game try."""
    days: dict[uuid.UUID, set[date]] = defaultdict(set)
    for family_id, day in [*await repository.done_days(db), *await repository.tried_days(db)]:
        days[family_id].add(day)
    return days


def _quiet(
    parents: Sequence[Row[User, uuid.UUID]],
    days: dict[uuid.UUID, set[date]],
    signed_on: dict[uuid.UUID, date],
    today: date,
) -> list[QuietFamily]:
    """The families our team should call, with how to reach them."""
    return [
        QuietFamily(
            user_id=u.id,
            name=u.name,
            email=u.email,
            phone=u.phone,
            region=u.region,
            district=u.district,
            ref_code=u.ref_code,
            signed_up=signed_on[u.id],
            last_active=rules.last_active(days.get(f, set()), today),
        )
        for u, f in parents
        if rules.is_quiet(days.get(f, set()), today)
    ]


async def pilot(db: AsyncSession) -> PilotOut:
    """Counted from the saved records each time, never from what parents say."""
    today = datetime.now(TASHKENT).date()
    parents = await repository.parents(db)
    days = await active_days(db)
    names = await repository.link_names(db)
    signed_on = {u.id: u.consent_at.astimezone(TASHKENT).date() for u, _ in parents if u.consent_at}
    by_day = Counter(signed_on.values())
    by_region = Counter(u.region for u, _ in parents)
    by_center = Counter(u.ref_code for u, _ in parents)
    quiet = _quiet(parents, days, signed_on, today)
    revenue, paying = await repository.revenue(db)
    return PilotOut(
        today=today,
        signed_up=len(parents),
        signups_by_day=[DayCount(day=d, count=n) for d, n in sorted(by_day.items())],
        by_region=[RegionCount(region=r, count=n) for r, n in by_region.most_common()],
        by_center=[CenterCount(code=c, name=names.get(c) if c else None, count=n) for c, n in by_center.most_common()],
        retained=sum(rules.is_retained(days.get(f, set()), today) for _, f in parents),
        quiet=sorted(quiet, key=lambda q: q.last_active or date.min),
        revenue_uzs=int(revenue),
        paying_families=int(paying),
    )
