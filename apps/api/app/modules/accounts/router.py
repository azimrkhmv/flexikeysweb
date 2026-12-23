"""The addresses of your own account, the family's helpers and our team's staff accounts. The rules are in service.py,
helpers.py and admin.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts import admin as staff  # `admin` is the person in the addresses below
from app.modules.accounts import helpers, service
from app.modules.accounts.access import Admin
from app.modules.accounts.models import Lang
from app.modules.accounts.schemas import (
    ConsentText,
    HelperIn,
    Helpers,
    InviteForMe,
    InviteOut,
    Me,
    MeChange,
    NewStaff,
    Signup,
    UserChange,
)
from app.modules.auth.mail import MailSender, get_mail
from app.modules.auth.schemas import UserOut
from app.modules.auth.session import CurrentUser, SignedInUser

router = APIRouter(tags=["me"])
helpers_router = APIRouter(tags=["helpers"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/consents/basic")
async def basic_consent(lang: Lang = Lang.uz) -> ConsentText:
    """The basic consent text to show at sign-up."""
    return service.basic_consent(lang)


@router.get("/me")
async def get_me(user: SignedInUser, request: Request) -> Me:
    return service.get_me(user, getattr(request.state, "mfa", False))


@router.patch("/me/signup")
async def signup(body: Signup, user: SignedInUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Me:
    """The sign-up step: basic consent, city and district (spec §4). Required before anything else. `ref`: a centre
    link's code (B113), kept on the account the first time a known one is sent."""
    return await service.signup(db, user, body)


@router.patch("/me")
async def change_me(body: MeChange, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Me:
    """Change your name, language, city or district. Only the fields sent are changed."""
    return await service.change_me(db, user, body)


# ---------------------------------------------------------------- helpers


@helpers_router.post("/family/helpers", status_code=201)
async def invite_helper(
    body: HelperIn,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    mail: Annotated[MailSender, Depends(get_mail)],
) -> InviteOut:
    """Owner only. By email (B124: an email tells the person) or, for older accounts, by phone. 422 invalid_email /
    invalid_phone; 409 too_many_helpers (the limit is a setting, 1 now), already_member, already_invited,
    not_a_parent (staff and therapists cannot be helpers)."""
    return await helpers.invite_helper(db, mail, user, body)


@helpers_router.get("/family/helpers")
async def list_helpers(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> Helpers:
    """The helpers and open invites of the family this person belongs to (their own first)."""
    return await helpers.list_helpers(db, user)


@helpers_router.delete("/family/helpers/{user_id}", status_code=204)
async def remove_helper(
    user_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """Owner only. The helper's next request already gets "not found" for the family's children."""
    await helpers.remove_helper(db, user, user_id)
    return Response(status_code=204)


@helpers_router.delete("/family/helper-invites/{invite_id}", status_code=204)
async def cancel_invite(
    invite_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    await helpers.cancel_invite(db, user, invite_id)
    return Response(status_code=204)


@helpers_router.get("/me/helper-invites")
async def my_invites(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[InviteForMe]:
    """Invites to help in another family, made for this person's email (or number)."""
    return await helpers.my_invites(db, user)


@helpers_router.post("/me/helper-invites/{invite_id}/accept")
async def accept_invite(
    invite_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Helpers:
    """Join the family as its helper. The family's children then appear in GET /children."""
    return await helpers.accept_invite(db, user, invite_id)


# ---------------------------------------------------------------- our team


@admin_router.post("/users", status_code=201)
async def add_staff(body: NewStaff, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> UserOut:
    """Create a physiotherapist, clinic or admin account by email (B124) or phone. 422 invalid_email /
    invalid_phone, 409 email_taken / phone_taken."""
    return await staff.add_staff(db, admin, body)


@admin_router.patch("/users/{user_id}")
async def change_user(
    user_id: uuid.UUID, body: UserChange, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> UserOut:
    """Change a person's role, or disable / enable their account. Every change goes into the audit log."""
    return await staff.change_user(db, admin, user_id, body)


@admin_router.delete("/users/{user_id}", status_code=204)
async def delete_user(user_id: uuid.UUID, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> Response:
    """Delete a person's account for good (B161): a parent with the family they own, its children and everything about
    them (files follow overnight); a staff account with its sign-ins and links. Recorded in the audit log.
    404 not_found, 409 cannot_change_self (an admin cannot delete their own account here)."""
    await staff.delete_user(db, admin, user_id)
    return Response(status_code=204)
