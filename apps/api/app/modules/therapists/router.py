"""The addresses of the shares and of the therapist form. The rules are in service.py (shares) and form.py."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Therapist
from app.modules.assistant.ai import Ai, get_ai
from app.modules.auth.mail import MailSender, get_mail
from app.modules.auth.session import CurrentUser
from app.modules.auth.sms import SmsSender, get_sms
from app.modules.therapists import form, service
from app.modules.therapists.schemas import (
    Accept,
    FormIn,
    FormOut,
    InUse,
    InviteOut,
    PlanReasons,
    ProfileIn,
    ProfileOut,
    SharedChild,
    ShareOut,
    TherapistInvite,
)

# Four objects, because main.py adds them one after the other: that is the order of the addresses in openapi.json.
router = APIRouter(prefix="/children", tags=["therapists"])
therapist_router = APIRouter(prefix="/therapist", tags=["therapists"])
form_router = APIRouter(prefix="/children", tags=["therapists"])
form_therapist_router = APIRouter(prefix="/therapist", tags=["therapists"])


# ---------------------------------------------------------------- shares: the owner


@router.post("/{child_id}/therapists", status_code=201)
async def invite(
    child_id: uuid.UUID,
    body: TherapistInvite,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    sms: Annotated[SmsSender, Depends(get_sms)],
    mail: Annotated[MailSender, Depends(get_mail)],
) -> ShareOut:
    """Invite a therapist to see this child. Owner only; needs the `therapist_share` consent. An email invite (B124)
    sends the therapist an email with the sign-in link, a phone invite an SMS; a link invite sends nothing (the parent
    passes the link on). 422 invalid_email / invalid_phone, 409 not_a_therapist, already_invited, too_many_shares."""
    return await service.invite(db, sms, mail, user, child_id, body)


@router.get("/{child_id}/therapists")
async def shares(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[ShareOut]:
    """Open invites and active shares of this child, oldest first."""
    return await service.shares(db, user, child_id)


@router.delete("/{child_id}/therapists/{link_id}", status_code=204)
async def stop(
    child_id: uuid.UUID, link_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Response:
    """Stop a share or take back an invite. Owner only. The therapist's next request already gets "not found"."""
    await service.stop(db, user, child_id, link_id)
    return Response(status_code=204)


# ---------------------------------------------------------------- shares: the therapist


@therapist_router.get("/invites")
async def my_invites(user: Therapist, db: Annotated[AsyncSession, Depends(get_session)]) -> list[InviteOut]:
    """Email and phone invites waiting for this therapist."""
    return await service.my_invites(db, user)


@therapist_router.post("/invites/accept")
async def accept_link(body: Accept, user: Therapist, db: Annotated[AsyncSession, Depends(get_session)]) -> SharedChild:
    """Accept a link invite. The code works once."""
    return await service.accept_link(db, user, body)


@therapist_router.post("/invites/{link_id}/accept")
async def accept_phone(
    link_id: uuid.UUID, user: Therapist, db: Annotated[AsyncSession, Depends(get_session)]
) -> SharedChild:
    """Accept an email or phone invite made for this therapist."""
    return await service.accept_phone(db, user, link_id)


@therapist_router.get("/children")
async def my_children(user: Therapist, db: Annotated[AsyncSession, Depends(get_session)]) -> list[SharedChild]:
    """The children shared with this therapist right now."""
    return await service.my_children(db, user)


@therapist_router.get("/children/{child_id}")
async def my_child(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> SharedChild:
    """One shared child. Anyone else, and a therapist whose share stopped, gets "not found"."""
    return await service.my_child(db, user, child_id)


# ---------------------------------------------------------------- the form: the parent


@form_router.get("/{child_id}/answers-in-use")
async def in_use(child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> InUse:
    """For the parent: the latest intake answers as the plan uses them, which ones a therapist updated, and the
    therapists' messages."""
    return await form.in_use(db, user, child_id)


# ---------------------------------------------------------------- the form: the therapist


@form_therapist_router.get("/profile")
async def get_profile(user: Therapist, db: Annotated[AsyncSession, Depends(get_session)]) -> ProfileOut:
    """T1. 404 no_profile until the therapist fills it in."""
    return await form.get_profile(db, user)


@form_therapist_router.put("/profile")
async def set_profile(
    body: ProfileIn, user: Therapist, db: Annotated[AsyncSession, Depends(get_session)]
) -> ProfileOut:
    return await form.set_profile(db, user, body)


@form_therapist_router.get("/children/{child_id}/form")
async def get_form(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> FormOut:
    return await form.get_form(db, user, child_id)


@form_therapist_router.put("/children/{child_id}/form")
async def save_form(
    child_id: uuid.UUID,
    body: FormIn,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
    ai: Annotated[Ai, Depends(get_ai)],
) -> FormOut:
    """Save some answers; the others stay. All valid, or nothing is saved. The answers are used at once."""
    return await form.save_form(db, ai, user, child_id, body)


@form_therapist_router.get("/children/{child_id}/plan-reasons")
async def plan_reasons(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> PlanReasons:
    """B58: why each item of the child's current plan was chosen, and the research behind the AI's picks. The therapist
    changes anything with T6 and T8 (rule 4). 404 no_plan before the parent finishes the questions."""
    return await form.plan_reasons(db, user, child_id)
