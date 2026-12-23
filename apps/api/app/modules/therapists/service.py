"""Sharing a child with a therapist (A8.1, spec §6).

The owner: invite by email (B124; by phone before) or by a one-time link (needs the child's `therapist_share`
consent), see the shares, stop one. The therapist: see invites, accept one, see the shared children.

A share gives the therapist the child only through `get_shared_child`; the family addresses (`get_visible_child`)
stay closed to them. Every request checks the share again, so stopping it, or taking back the consent, cuts access at
once. Every time a therapist opens a child it goes into the audit log.
"""

import logging
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import Lang, Role, User
from app.modules.audit import service as audit
from app.modules.auth.mail import MailError, MailSender
from app.modules.auth.service import normalize_email, normalize_phone
from app.modules.auth.sms import SmsError, SmsSender
from app.modules.billing.service import is_pro, require_pro
from app.modules.children.consents import has_consent, require_consent
from app.modules.children.models import Child, ConsentKind
from app.modules.children.service import get_visible_child, lock_child, require_owner
from app.modules.therapists import repository
from app.modules.therapists.models import CareLink, ShareStatus, code_hash, link_for_code
from app.modules.therapists.schemas import Accept, InviteOut, SharedChild, ShareOut, TherapistInvite

log = logging.getLogger("app.therapists")

INVITE_TTL = timedelta(days=7)
MAX_OPEN = 5  # open invites and shares per child
# G9: a phone invite tells the therapist by SMS, in the inviting parent's language. No child's name: an SMS passes
# through the provider. The invite waits for that number, so signing in is all the therapist does.
INVITE_SMS = {
    Lang.uz: "FlexiKeys: sizni bolaning terapevti sifatida taklif qilishdi. Shu raqam bilan kiring: {url}",
    Lang.ru: "FlexiKeys: вас пригласили как терапевта ребёнка. Войдите с этим номером: {url}",  # noqa: RUF001
    Lang.en: "FlexiKeys: a family invites you as their child's therapist. Sign in with this number: {url}",
}
# B124: the same invite by email (no child's name either).
INVITE_SUBJECT = {
    Lang.uz: "FlexiKeys: terapevt sifatida taklif",
    Lang.ru: "FlexiKeys: приглашение для терапевта",
    Lang.en: "FlexiKeys: an invite for a therapist",
}
INVITE_EMAIL = {
    Lang.uz: "Sizni FlexiKeys'da bolaning terapevti sifatida taklif qilishdi. Shu email bilan kiring: {url}",
    Lang.ru: "Вас пригласили в FlexiKeys как терапевта ребёнка. Войдите с этим email: {url}",  # noqa: RUF001
    Lang.en: "A family invites you to FlexiKeys as their child's therapist. Sign in with this email: {url}",
}


async def get_shared_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> tuple[Child, CareLink]:
    """The child, if it is shared with this therapist right now; 404 otherwise, like a child that does not exist."""
    found = await repository.shared_with(db, child_id, user.id)
    # product rule 6: no active share, no child
    if user.role != Role.therapist or found is None or not await has_consent(db, child_id, ConsentKind.therapist_share):
        raise AppError(404, "not_found")
    if not settings.free_therapist_sharing and not await is_pro(db, child_id):
        raise AppError(403, "pro_only")  # the family is on Free now: the share waits until it is on Pro again
    return found[0], found[1]


# ---------------------------------------------------------------- the owner


async def _out(db: AsyncSession, link: CareLink) -> ShareOut:
    """Shows the therapist's own email and phone only once they accepted; before that, what the owner typed."""
    therapist = await db.get(User, link.therapist_id) if link.therapist_id else None
    return ShareOut(
        id=link.id,
        status=link.status,
        email=therapist.email if therapist and link.status == ShareStatus.active else link.email,
        phone=therapist.phone if therapist and link.status == ShareStatus.active else link.phone,
        therapist_name=therapist.name if therapist else None,
        invited_at=link.created_at,
        expires_at=link.expires_at,
        accepted_at=link.accepted_at,
    )


async def _whom(
    db: AsyncSession, child_id: uuid.UUID, body: TherapistInvite
) -> tuple[str | None, str | None, uuid.UUID | None]:
    """The invited email or phone, and the id of the therapist who already has an account with it. All None for a link
    invite: nobody knows yet who will use it."""
    email = phone = None
    if body.email is not None:
        email = normalize_email(body.email)
        if not email:
            raise AppError(422, "invalid_email")
    elif body.phone is not None:
        phone = normalize_phone(body.phone)
        if not phone:
            raise AppError(422, "invalid_phone")
    else:
        return None, None, None
    person = await repository.person_with(db, email, phone)
    if person is not None and person.role != Role.therapist:
        raise AppError(409, "not_a_therapist")  # one account or number, one role; an admin can change the role
    therapist_id = person.id if person else None
    if await repository.has_open_link(db, child_id, email, phone, therapist_id):
        raise AppError(409, "already_invited")
    return email, phone, therapist_id


async def _tell(sms: SmsSender, mail: MailSender, user: User, link: CareLink) -> None:
    """Tells the invited therapist, in the language of the parent who invites (`user`)."""
    if link.phone:
        try:  # the invite stays even if the SMS fails: the family can tell the therapist themselves
            await sms.send(link.phone, INVITE_SMS[user.lang].format(url=f"{settings.site_url}/login"))
        except SmsError as e:
            log.error("therapist invite SMS failed: %s", e)
    if link.email:
        try:  # the same: the invite stays if the email fails
            text = INVITE_EMAIL[user.lang].format(url=f"{settings.site_url}/login")
            await mail.send(link.email, INVITE_SUBJECT[user.lang], text)
        except MailError as e:
            log.error("therapist invite email failed: %s", e)


async def invite(
    db: AsyncSession, sms: SmsSender, mail: MailSender, user: User, child_id: uuid.UUID, body: TherapistInvite
) -> ShareOut:
    """The message goes out only after the commit, so that nobody is told about an invite that was not saved."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    await require_consent(db, child_id, ConsentKind.therapist_share)
    await require_pro(db, child_id, free_allows=settings.free_therapist_sharing)
    await lock_child(db, child_id)  # two invites at once: the second one counts the first (B225)
    if len(await repository.open_links(db, child_id)) >= MAX_OPEN:
        raise AppError(409, "too_many_shares", max=MAX_OPEN)
    link = CareLink(child_id=child_id, invited_by=user.id, expires_at=datetime.now(UTC) + INVITE_TTL)
    link.email, link.phone, link.therapist_id = await _whom(db, child_id, body)
    code = None
    if link.email is None and link.phone is None:
        code = secrets.token_urlsafe(16)
        link.code_hash = code_hash(code)
    db.add(link)
    await db.flush()  # gives the invite its id, for the audit entry
    audit.record(
        db,
        user.id,
        "child.therapist_invited",
        child_id,
        link=str(link.id),
        by="link" if code else "email" if link.email else "phone",
    )
    await db.commit()
    await db.refresh(link)
    await _tell(sms, mail, user, link)
    return (await _out(db, link)).model_copy(update={"code": code})


async def shares(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[ShareOut]:
    """Every member of the family may see who has the child; only the owner changes it."""
    await get_visible_child(db, user, child_id)
    return [await _out(db, link) for link in await repository.open_links(db, child_id)]


async def stop(db: AsyncSession, user: User, child_id: uuid.UUID, link_id: uuid.UUID) -> None:
    """The row stays, as stopped: `get_shared_child` takes only an active one."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    link = await db.get(CareLink, link_id)
    if link is None or link.child_id != child_id or link.status == ShareStatus.stopped:  # product rule 6
        raise AppError(404, "not_found")
    link.status, link.stopped_at = ShareStatus.stopped, datetime.now(UTC)
    audit.record(db, user.id, "child.therapist_stopped", child_id, link=str(link.id))
    await db.commit()


# ---------------------------------------------------------------- the therapist


def _shared(child: Child, link: CareLink) -> SharedChild:
    """What the therapist sees of the child itself."""
    return SharedChild(
        id=child.id,
        name=child.name,
        birth_date=child.birth_date,
        sex=child.sex,
        lang=child.lang,
        shared_since=link.accepted_at or link.created_at,
    )


async def _accept(db: AsyncSession, user: User, link: CareLink | None) -> SharedChild:
    """The caller has checked that the invite is for this therapist. A stop or another accept at the same moment is
    seen here (B204)."""
    link = await repository.lock_invite(db, link.id, user.id) if link else None
    if link is None or link.status != ShareStatus.invited or link.expires_at <= datetime.now(UTC):
        raise AppError(404, "invite_not_found")
    if await repository.is_shared(db, link.child_id, user.id):
        raise AppError(409, "already_shared")
    link.therapist_id, link.status, link.accepted_at = user.id, ShareStatus.active, datetime.now(UTC)
    audit.record(db, user.id, "child.therapist_accepted", link.child_id, link=str(link.id))
    await db.commit()
    child, link = await get_shared_child(db, user, link.child_id)
    return _shared(child, link)


async def my_invites(db: AsyncSession, user: User) -> list[InviteOut]:
    """Only the child's name: the rest opens when the therapist accepts."""
    return [
        InviteOut(id=link.id, child_name=name, expires_at=link.expires_at)
        for link, name in await repository.waiting_invites(db, user.id)
    ]


async def accept_link(db: AsyncSession, user: User, body: Accept) -> SharedChild:
    """Whoever has the code is the invited one, so it works only once."""
    return await _accept(db, user, await link_for_code(db, body.code))


async def accept_phone(db: AsyncSession, user: User, link_id: uuid.UUID) -> SharedChild:
    """Somebody else's invite looks like one that does not exist."""
    link = await db.get(CareLink, link_id)
    # product rule 6: only the invited therapist
    mine = link is not None and link.therapist_id == user.id and link.status == ShareStatus.invited
    return await _accept(db, user, link if mine else None)


async def my_children(db: AsyncSession, user: User) -> list[SharedChild]:
    """Without the children whose consent was taken back."""
    return [
        _shared(child, link)
        for child, link in await repository.shared_children(db, user.id)
        if await has_consent(db, child.id, ConsentKind.therapist_share)
    ]


async def my_child(db: AsyncSession, user: User, child_id: uuid.UUID) -> SharedChild:
    """Every view goes into the audit log."""
    child, link = await get_shared_child(db, user, child_id)
    audit.record(db, user.id, "therapist.child_viewed", child_id)
    await db.commit()
    return _shared(child, link)
