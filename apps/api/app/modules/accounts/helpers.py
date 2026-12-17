"""Helpers (A8.4): the owner invites one second adult by email (B124; by phone before); that person accepts; the owner
removes them.

A helper is for daily use only (TASKS.md section 3): answer the questions, mark tasks done, play, use the assistant.
Everything only the owner may do is checked with `require_owner` (children/service.py) or the owner role, so a helper
gets 403 owner_only there. Removing a helper deletes their family membership, and every child address checks it on
each request, so access ends at once.
"""

import logging
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts import repository
from app.modules.accounts.models import FamilyMember, HelperInvite, MemberRole, Role, User
from app.modules.accounts.schemas import HelperIn, HelperOut, Helpers, InviteForMe, InviteOut
from app.modules.audit import service as audit
from app.modules.auth.mail import MailError, MailSender
from app.modules.auth.service import normalize_email, normalize_phone
from app.modules.billing.service import family_of

log = logging.getLogger("app.helpers")
INVITE_TTL = timedelta(days=7)
# The invite email, in the inviting owner's language. No child's name in it.
INVITE_SUBJECT = {
    "uz": "FlexiKeys: oilaga taklif",
    "ru": "FlexiKeys: приглашение в семью",
    "en": "FlexiKeys: an invite",
}
INVITE_TEXT = {
    "uz": "Sizni FlexiKeys'da oilaga yordamchi sifatida taklif qilishdi. Shu email bilan kiring: {url}",
    "ru": "Вас пригласили помощником в семью в FlexiKeys. Войдите с этим email: {url}",  # noqa: RUF001
    "en": "A family invites you to help on FlexiKeys. Sign in with this email: {url}",
}


async def _own_family(db: AsyncSession, user: User) -> uuid.UUID:
    """Only the owner decides who else is in the family."""
    family_id, role = await family_of(db, user)
    if role != MemberRole.owner:
        raise AppError(403, "owner_only")
    return family_id


async def _helpers(db: AsyncSession, family_id: uuid.UUID) -> Helpers:
    """The same answer for the owner's list and for a helper who just joined."""
    members = await repository.helpers_of(db, family_id)
    invites = await repository.open_invites(db, family_id)
    return Helpers(
        family_id=family_id,
        helpers=[
            HelperOut(user_id=u.id, name=u.name, email=u.email, phone=u.phone, since=m.created_at) for m, u in members
        ],
        invites=[InviteOut(id=i.id, email=i.email, phone=i.phone, expires_at=i.expires_at) for i in invites],
    )


def _address(body: HelperIn) -> tuple[str | None, str | None]:
    """The email or the phone to invite, never both: an email that was sent wins over a phone."""
    email = normalize_email(body.email) if body.email is not None else None
    phone = normalize_phone(body.phone) if body.phone is not None and body.email is None else None
    if body.email is not None and not email:
        raise AppError(422, "invalid_email")
    if not email and not phone:
        raise AppError(422, "invalid_phone" if body.phone is not None else "invalid_email")
    return email, phone


async def _check_person(db: AsyncSession, family_id: uuid.UUID, email: str | None, phone: str | None) -> None:
    """Somebody without an account may be invited; staff, members and people with an open invite may not."""
    person = await repository.person_with(db, email, phone)
    if person is not None:
        if person.role != Role.parent:
            raise AppError(409, "not_a_parent")
        if await repository.is_member(db, family_id, person.id):
            raise AppError(409, "already_member")
    if await repository.has_open_invite(db, family_id, email, phone):
        raise AppError(409, "already_invited")


async def _tell(mail: MailSender, user: User, email: str) -> None:
    """The invite stays even if the email fails: the owner can tell the person themselves."""
    try:
        text = INVITE_TEXT[user.lang].format(url=f"{settings.site_url}/login")
        await mail.send(email, INVITE_SUBJECT[user.lang], text)
    except MailError as e:
        log.error("helper invite email failed: %s", e)


async def invite_helper(db: AsyncSession, mail: MailSender, user: User, body: HelperIn) -> InviteOut:
    """The email goes out only after the commit, so that nobody is told about an invite that was not saved."""
    family_id = await _own_family(db, user)
    email, phone = _address(body)
    if await repository.helper_count(db, family_id) >= settings.max_helpers_per_family:
        raise AppError(409, "too_many_helpers", max=settings.max_helpers_per_family)
    await _check_person(db, family_id, email, phone)
    invite = HelperInvite(
        family_id=family_id, email=email, phone=phone, invited_by=user.id, expires_at=datetime.now(UTC) + INVITE_TTL
    )
    db.add(invite)
    await db.flush()  # gives the invite its id, for the audit entry
    audit.record(db, user.id, "family.helper_invited", family_id, invite=str(invite.id))
    await db.commit()
    if email:
        await _tell(mail, user, email)
    return InviteOut(id=invite.id, email=email, phone=phone, expires_at=invite.expires_at)


async def list_helpers(db: AsyncSession, user: User) -> Helpers:
    """Every member of the family sees who else can see the children."""
    family_id, _ = await family_of(db, user)
    return await _helpers(db, family_id)


async def remove_helper(db: AsyncSession, user: User, user_id: uuid.UUID) -> None:
    """Deletes the membership itself: every child address asks for it, so nothing else has to be switched off."""
    family_id = await _own_family(db, user)
    if not await repository.remove_helper(db, family_id, user_id):  # product rule 6
        raise AppError(404, "not_found")
    audit.record(db, user.id, "family.helper_removed", family_id, helper=str(user_id))
    await db.commit()


async def cancel_invite(db: AsyncSession, user: User, invite_id: uuid.UUID) -> None:
    """The owner can change their mind until the invite is accepted."""
    family_id = await _own_family(db, user)
    if not await repository.remove_invite(db, family_id, invite_id):  # product rule 6
        raise AppError(404, "not_found")
    await db.commit()


async def my_invites(db: AsyncSession, user: User) -> list[InviteForMe]:
    """With the owner's name, so that the person knows which family asks."""
    rows = await repository.invites_for(db, user)
    return [InviteForMe(id=i.id, owner_name=name, expires_at=i.expires_at) for i, name in rows]


async def accept_invite(db: AsyncSession, user: User, invite_id: uuid.UUID) -> Helpers:
    """Everything is checked again here: days may have passed since the invite."""
    invite = await repository.invite_for(db, invite_id, user)  # product rule 6: only the person it was made for
    if invite is None or invite.expires_at <= datetime.now(UTC):
        raise AppError(404, "invite_not_found")
    if user.role != Role.parent:
        raise AppError(409, "not_a_parent")
    # Lock the family row, so two accepts at the same moment cannot both pass the limit.
    await repository.lock_family(db, invite.family_id)
    if await repository.helper_count(db, invite.family_id) >= settings.max_helpers_per_family:
        raise AppError(409, "too_many_helpers", max=settings.max_helpers_per_family)
    if await repository.is_member(db, invite.family_id, user.id):
        raise AppError(409, "already_member")
    family_id = invite.family_id
    db.add(FamilyMember(family_id=family_id, user_id=user.id, role=MemberRole.helper))
    await db.delete(invite)
    audit.record(db, user.id, "family.helper_joined", family_id)
    await db.commit()
    return await _helpers(db, family_id)
