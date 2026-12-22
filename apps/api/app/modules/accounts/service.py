"""Your own account: who you are, the sign-up step, and changing your details. Other modules check a region and its
district here too (`check_place`)."""

import json
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts import consent
from app.modules.accounts.models import Lang, Role, User
from app.modules.accounts.schemas import ConsentText, Me, MeChange, Signup
from app.modules.auth.schemas import UserOut
from app.modules.billing.service import begin_free_pro
from app.modules.pilot.service import link_for

# Region ids and their districts, copied from the website (apps/web/src/content/backend/districts.json).
_REGIONS: dict[str, set[str]] = {
    r["id"]: set(r["districts"])
    for r in json.loads((Path(__file__).parents[2] / "content" / "districts.json").read_text("utf-8"))
}


def check_place(region: str | None, district: str | None) -> None:
    """A region on its own is fine (B113: an older account asked only for its region); a district needs its region."""
    if region is None and district is None:
        return
    if region not in _REGIONS or (district is not None and district not in _REGIONS[region]):
        raise AppError(422, "invalid_district")


def _me(user: User) -> Me:
    """What the sign-in answers show, plus what only the person themselves needs."""
    out = UserOut.model_validate(user, from_attributes=True).model_dump()
    return Me(
        **out,
        name=user.name,
        consent_version=user.consent_version,
        signed_up_at=user.consent_at,
        needs_signup=user.role == Role.parent and user.consent_version is None,
    )


def basic_consent(lang: Lang) -> ConsentText:
    """With its version, so that the account can keep which text the person agreed to."""
    text, detail = consent.TEXTS[lang]
    return ConsentText(version=consent.VERSION, text=text, detail=detail)


def get_me(user: User, second_step_done: bool) -> Me:
    """Tells the website which step is still open: the sign-up, or an admin's authenticator code."""
    me = _me(user)
    me.needs_second_step = user.role == Role.admin and not second_step_done
    return me


async def signup(db: AsyncSession, user: User, body: Signup) -> Me:
    """No account is used without the basic consent, so the consent is checked first."""
    if not body.consent:
        raise AppError(422, "consent_required")
    check_place(body.region, body.district)
    user.name = body.name.strip() or user.name
    user.region, user.district = body.region, body.district
    user.consent_version, user.consent_at = consent.VERSION, datetime.now(UTC)
    if user.ref_code is None and (link := await link_for(db, body.ref)):  # first code wins; unknown codes are ignored
        user.ref_code = link.code
    await begin_free_pro(db, user)
    await db.commit()
    return _me(user)


async def change_me(db: AsyncSession, user: User, body: MeChange) -> Me:
    """The region and the district must still fit together after the change."""
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if "region" in changes and "district" not in changes and user.district not in _REGIONS.get(changes["region"], ()):
        changes["district"] = None  # a new region alone: the old district belonged to the old region
        user.district = None
    if "region" in changes or "district" in changes:
        check_place(changes.get("region", user.region), changes.get("district", user.district))
    for field, value in changes.items():
        setattr(user, field, value)
    await db.commit()
    return _me(user)
