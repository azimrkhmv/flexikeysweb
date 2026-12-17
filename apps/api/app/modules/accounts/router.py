"""Your own account: who you are, the sign-up step, and changing your details."""

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from pydantic import Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import AppError
from app.core.schemas import ApiModel
from app.modules.accounts import consent
from app.modules.accounts.models import Lang, Role, User
from app.modules.auth.router import UserOut
from app.modules.auth.session import CurrentUser, SignedInUser
from app.modules.pilot.router import link_for

router = APIRouter(tags=["me"])

# Region ids and their districts, copied from the website (apps/web/src/content/backend/districts.json).
_REGIONS: dict[str, set[str]] = {
    r["id"]: set(r["districts"])
    for r in json.loads((Path(__file__).parents[2] / "content" / "districts.json").read_text("utf-8"))
}


def _check_place(region: str | None, district: str | None) -> None:
    """A region on its own is fine (B113: an older account asked only for its region); a district needs its region."""
    if region is None and district is None:
        return
    if region not in _REGIONS or (district is not None and district not in _REGIONS[region]):
        raise AppError(422, "invalid_district")


class Me(UserOut):
    name: str | None
    consent_version: str | None
    signed_up_at: datetime | None = None  # when sign-up finished; the free month runs from here (B114)
    needs_signup: bool  # true until the basic consent is given: the website shows the sign-up step
    needs_second_step: bool = False  # an admin signed in with the SMS code only: ask for the authenticator code


def _me(user: User) -> Me:
    out = UserOut.model_validate(user, from_attributes=True).model_dump()
    return Me(
        **out,
        name=user.name,
        consent_version=user.consent_version,
        signed_up_at=user.consent_at,
        needs_signup=user.role == Role.parent and user.consent_version is None,
    )


class ConsentText(ApiModel):
    version: str
    text: str
    detail: str


@router.get("/consents/basic")
async def basic_consent(lang: Lang = Lang.uz) -> ConsentText:
    """The basic consent text to show at sign-up."""
    text, detail = consent.TEXTS[lang]
    return ConsentText(version=consent.VERSION, text=text, detail=detail)


@router.get("/me")
async def get_me(user: SignedInUser, request: Request) -> Me:
    me = _me(user)
    me.needs_second_step = user.role == Role.admin and not getattr(request.state, "mfa", False)
    return me


class Signup(ApiModel):
    name: str = Field(default="", max_length=80)
    region: str
    district: str
    consent: bool
    ref: str | None = Field(default=None, max_length=64)  # B113: the centre link's code the device kept, if any


@router.patch("/me/signup")
async def signup(body: Signup, user: SignedInUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Me:
    """The sign-up step: basic consent, city and district (spec §4). Required before anything else. `ref`: a centre
    link's code (B113), kept on the account the first time a known one is sent."""
    if not body.consent:
        raise AppError(422, "consent_required")
    _check_place(body.region, body.district)
    user.name = body.name.strip() or user.name
    user.region, user.district = body.region, body.district
    user.consent_version, user.consent_at = consent.VERSION, datetime.now(UTC)
    if user.ref_code is None and (link := await link_for(db, body.ref)):  # first code wins; unknown codes are ignored
        user.ref_code = link.code
    await db.commit()
    return _me(user)


class MeChange(ApiModel):
    name: str | None = Field(default=None, max_length=80)
    lang: Lang | None = None
    region: str | None = None
    district: str | None = None


@router.patch("/me")
async def change_me(body: MeChange, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Me:
    """Change your name, language, city or district. Only the fields sent are changed."""
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if "region" in changes and "district" not in changes and user.district not in _REGIONS.get(changes["region"], ()):
        changes["district"] = None  # a new region alone: the old district belonged to the old region
        user.district = None
    if "region" in changes or "district" in changes:
        _check_place(changes.get("region", user.region), changes.get("district", user.district))
    for field, value in changes.items():
        setattr(user, field, value)
    await db.commit()
    return _me(user)
