"""The database queries of accounts, families, helpers and invites."""

import uuid
from collections.abc import Sequence

from sqlalchemy import ColumnElement, Row, delete, false, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import Family, FamilyMember, HelperInvite, MemberRole, User

# ---------------------------------------------------------------- access.py


async def member_role(db: AsyncSession, family_id: uuid.UUID, user_id: uuid.UUID) -> MemberRole | None:
    """None when the person is not in that family."""
    query = select(FamilyMember.role).where(FamilyMember.family_id == family_id, FamilyMember.user_id == user_id)
    return await db.scalar(query)


# ---------------------------------------------------------------- helpers.py


async def helper_count(db: AsyncSession, family_id: uuid.UUID) -> int:
    """Only the helpers who joined: an open invite does not count."""
    query = select(func.count()).where(FamilyMember.family_id == family_id, FamilyMember.role == MemberRole.helper)
    return await db.scalar(query) or 0


async def helpers_of(db: AsyncSession, family_id: uuid.UUID) -> Sequence[Row[FamilyMember, User]]:
    """Each helper's membership (since when) and the person; who joined first comes first."""
    query = (
        select(FamilyMember, User)
        .join(User, User.id == FamilyMember.user_id)
        .where(FamilyMember.family_id == family_id, FamilyMember.role == MemberRole.helper)
        .order_by(FamilyMember.created_at)
    )
    return (await db.execute(query)).all()


async def open_invites(db: AsyncSession, family_id: uuid.UUID) -> list[HelperInvite]:
    """Not expired; an accepted invite is deleted, so it is never here."""
    query = (
        select(HelperInvite)
        .where(HelperInvite.family_id == family_id, HelperInvite.expires_at > func.now())
        .order_by(HelperInvite.created_at)
    )
    return list(await db.scalars(query))


async def person_with(db: AsyncSession, email: str | None, phone: str | None) -> User | None:
    """By the one that was given, the email first: comparing an empty phone would find a stranger without a phone."""
    query = select(User).where(User.email == email if email else User.phone == phone)
    return await db.scalar(query)


async def is_member(db: AsyncSession, family_id: uuid.UUID, user_id: uuid.UUID) -> bool:
    """As the owner or as a helper."""
    query = select(FamilyMember.id).where(FamilyMember.family_id == family_id, FamilyMember.user_id == user_id)
    return await db.scalar(query) is not None


async def has_open_invite(db: AsyncSession, family_id: uuid.UUID, email: str | None, phone: str | None) -> bool:
    """By the one that was given, like `person_with`."""
    same = HelperInvite.email == email if email else HelperInvite.phone == phone
    query = select(HelperInvite.id).where(
        HelperInvite.family_id == family_id, same, HelperInvite.expires_at > func.now()
    )
    return await db.scalar(query) is not None


async def remove_helper(db: AsyncSession, family_id: uuid.UUID, user_id: uuid.UUID) -> bool:
    """Never the owner. False when this person is not a helper of this family."""
    query = delete(FamilyMember).where(
        FamilyMember.family_id == family_id,
        FamilyMember.user_id == user_id,
        FamilyMember.role == MemberRole.helper,
    )
    gone = await db.execute(query)
    return bool(gone.rowcount)  # type: ignore[attr-defined]


async def remove_invite(db: AsyncSession, family_id: uuid.UUID, invite_id: uuid.UUID) -> bool:
    """False when this family has no such invite."""
    query = delete(HelperInvite).where(HelperInvite.id == invite_id, HelperInvite.family_id == family_id)
    gone = await db.execute(query)
    return bool(gone.rowcount)  # type: ignore[attr-defined]


def _made_for(user: User) -> ColumnElement[bool]:
    """Invites made for this person's checked email or phone. Never matches on an empty value."""
    if user.email:
        return HelperInvite.email == user.email
    if user.phone:
        return HelperInvite.phone == user.phone
    return false()


async def invites_for(db: AsyncSession, user: User) -> Sequence[Row[HelperInvite, str | None]]:
    """The open invites made for this person, each with the name of the family's owner."""
    query = (
        select(HelperInvite, User.name)
        .join(
            FamilyMember, (FamilyMember.family_id == HelperInvite.family_id) & (FamilyMember.role == MemberRole.owner)
        )
        .join(User, User.id == FamilyMember.user_id)
        .where(_made_for(user), HelperInvite.expires_at > func.now())
        .order_by(HelperInvite.created_at)
    )
    return (await db.execute(query)).all()


async def invite_for(db: AsyncSession, invite_id: uuid.UUID, user: User) -> HelperInvite | None:
    """None when the invite was made for somebody else. It may be expired: the service checks that."""
    query = select(HelperInvite).where(HelperInvite.id == invite_id, _made_for(user))
    return await db.scalar(query)


async def lock_family(db: AsyncSession, family_id: uuid.UUID) -> None:
    """Until the transaction ends, a second one that locks the same family waits here."""
    await db.execute(select(Family.id).where(Family.id == family_id).with_for_update())


# ---------------------------------------------------------------- admin.py


async def email_used(db: AsyncSession, email: str) -> bool:
    """By any account, also a disabled one."""
    query = select(User.id).where(User.email == email)
    return await db.scalar(query) is not None


async def phone_used(db: AsyncSession, phone: str) -> bool:
    """By any account, also a disabled one."""
    query = select(User.id).where(User.phone == phone)
    return await db.scalar(query) is not None
