"""What the account, helper and staff addresses take and return."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import Field

from app.core.schemas import ApiModel
from app.modules.accounts.models import Lang, Role, UserStatus
from app.modules.auth.schemas import UserOut


class Me(UserOut):
    name: str | None
    consent_version: str | None
    signed_up_at: datetime | None = None  # when sign-up finished; the free days of Pro run from here (B216)
    needs_signup: bool  # true until the basic consent is given: the website shows the sign-up step
    needs_second_step: bool = False  # an admin signed in with the SMS code only: ask for the authenticator code


class ConsentText(ApiModel):
    version: str
    text: str
    detail: str


class Signup(ApiModel):
    name: str = Field(default="", max_length=80)
    region: str
    district: str
    consent: bool
    ref: str | None = Field(default=None, max_length=64)  # B113: the centre link's code the device kept, if any


class MeChange(ApiModel):
    name: str | None = Field(default=None, max_length=80)
    lang: Lang | None = None
    region: str | None = None
    district: str | None = None


# ---------------------------------------------------------------- helpers


class HelperIn(ApiModel):
    email: str | None = None  # B124: the way to invite
    phone: str | None = None  # before B124; still accepted


class InviteOut(ApiModel):
    __module__ = "app.modules.accounts.helpers"  # keeps its name in openapi.json

    id: uuid.UUID
    email: str | None
    phone: str | None
    expires_at: datetime


class HelperOut(ApiModel):
    user_id: uuid.UUID
    name: str | None
    email: str | None
    phone: str | None
    since: datetime


class Helpers(ApiModel):
    family_id: uuid.UUID  # the family these are of (the person's own family first)
    helpers: list[HelperOut]
    invites: list[InviteOut]  # not yet accepted, not expired


class InviteForMe(ApiModel):
    id: uuid.UUID
    owner_name: str | None
    expires_at: datetime


# ---------------------------------------------------------------- our team


class NewStaff(ApiModel):
    email: str | None = None  # B124: how staff sign in
    phone: str | None = None  # before B124; still accepted
    role: Literal[Role.physio, Role.clinic, Role.admin]
    name: str | None = None
    lang: Lang = Lang.uz


class UserChange(ApiModel):
    role: Role | None = None
    status: UserStatus | None = None
