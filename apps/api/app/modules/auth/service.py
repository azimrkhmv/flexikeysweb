"""Sign-in, for the other modules: one way to write a phone number and an email, and making a new account."""

import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import Family, FamilyMember, Lang, MemberRole, Role, User
from app.modules.therapists.models import link_for_code, pending_for


def normalize_phone(raw: str) -> str | None:
    """ "+998 90 123-45-67" or "90 123 45 67" -> "+998901234567"; None if not an Uzbek mobile number.

    Same rule as the website (apps/web/src/lib/api/auth.ts normalizePhone).
    """
    digits = re.sub(r"\D", "", raw)
    local = digits[3:] if len(digits) == 12 and digits.startswith("998") else digits
    return f"+998{local}" if re.fullmatch(r"\d{9}", local) else None


EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")


def normalize_email(raw: str) -> str | None:
    """ " Name@Example.COM " -> "name@example.com"; None if it does not look like an email address (B124).

    Same rule as the website (apps/web/src/lib/api/auth.ts normalizeEmail).
    """
    email = raw.strip().lower()
    return email if len(email) <= 254 and EMAIL.match(email) else None


async def _new_account(
    db: AsyncSession, lang: Lang, invite_code: str | None, *, email: str | None = None, phone: str | None = None
) -> User:
    """First sign-in with an unknown (checked) email or number: a parent, their family, and the parent as its owner.
    An address a parent invited as a therapist, or someone opening a therapist link, becomes a therapist instead
    (no family); the invites then wait for them under /therapist/invites."""
    invites = await pending_for(db, email=email, phone=phone)
    if invites or (invite_code and await link_for_code(db, invite_code)):
        user = User(email=email, phone=phone, role=Role.therapist, lang=lang)
        db.add(user)
        await db.flush()
        for link in invites:
            link.therapist_id = user.id
        await db.flush()
        return user
    user, family = User(email=email, phone=phone, role=Role.parent, lang=lang), Family()
    db.add_all([user, family])
    await db.flush()
    db.add(FamilyMember(family_id=family.id, user_id=user.id, role=MemberRole.owner))
    await db.flush()
    return user
