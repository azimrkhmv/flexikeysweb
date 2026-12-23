"""Admin: create staff accounts, change roles, disable accounts. Every change goes into the audit log.

Only parents sign themselves up; staff get an account from an admin first, so their first sign-in (email code, B124)
finds that account instead of making them a parent by accident."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.accounts import repository
from app.modules.accounts.models import Lang, Role, User, UserStatus
from app.modules.accounts.schemas import NewStaff, UserChange
from app.modules.audit import service as audit
from app.modules.auth import tokens
from app.modules.auth.schemas import UserOut
from app.modules.auth.service import normalize_email, normalize_phone
from app.modules.privacy.service import erase_user


async def create_staff(
    db: AsyncSession,
    who: str,
    role: Role,
    name: str | None = None,
    lang: Lang = Lang.uz,
    actor: User | None = None,
) -> User:
    """Shared by the admin address and the `create-admin` command (app/cli.py, actor None). `who` is the email the
    person signs in with (B124), or a phone number for the older phone sign-in."""
    if "@" in who:
        email = normalize_email(who)
        if not email:
            raise AppError(422, "invalid_email")
        if await repository.email_used(db, email):
            raise AppError(409, "email_taken")  # an existing person changes role with PATCH /admin/users/{id}
        user = User(email=email, role=role, name=name, lang=lang)
    else:
        phone = normalize_phone(who)
        if not phone:
            raise AppError(422, "invalid_phone")
        if await repository.phone_used(db, phone):
            raise AppError(409, "phone_taken")
        user = User(phone=phone, role=role, name=name, lang=lang)
    db.add(user)
    await db.flush()
    who_field = {"email": user.email} if user.email else {"phone": user.phone}
    audit.record(db, actor.id if actor else None, "user.created", user.id, role=role.value, **who_field)
    await db.commit()
    return user


async def add_staff(db: AsyncSession, admin: User, body: NewStaff) -> UserOut:
    """An email that was sent wins over a phone: staff sign in by email since B124."""
    who = body.email if body.email is not None else body.phone
    if who is None:
        raise AppError(422, "invalid_email")
    user = await create_staff(db, who, body.role, body.name, body.lang, actor=admin)
    return UserOut.model_validate(user, from_attributes=True)


async def change_user(db: AsyncSession, admin: User, user_id: uuid.UUID, body: UserChange) -> UserOut:
    """Only a real change is written to the audit log, and the sign-outs are in the same transaction as the status."""
    user = await db.get(User, user_id)
    if user is None:
        raise AppError(404, "not_found")
    if user.id == admin.id:
        raise AppError(409, "cannot_change_self")  # an admin cannot lock themselves out
    if body.role is not None and body.role != user.role:
        audit.record(db, admin.id, "user.role_changed", user.id, before=user.role.value, after=body.role.value)
        user.role = body.role
    if body.status is not None and body.status != user.status:
        audit.record(db, admin.id, f"user.{'disabled' if body.status == UserStatus.disabled else 'enabled'}", user.id)
        user.status = body.status
        if body.status == UserStatus.disabled:
            await tokens.revoke_all(db, user.id)  # signed out on every device, at once
    await db.commit()
    return UserOut.model_validate(user, from_attributes=True)


async def delete_user(db: AsyncSession, admin: User, user_id: uuid.UUID) -> None:
    """The same delete as a parent's own (privacy/service.py); it writes the audit entry and commits by itself."""
    user = await db.get(User, user_id)
    if user is None:
        raise AppError(404, "not_found")
    if user.id == admin.id:
        raise AppError(409, "cannot_change_self")
    await erase_user(db, user, actor_id=admin.id)
