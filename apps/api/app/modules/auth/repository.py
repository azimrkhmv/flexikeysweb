"""The database queries of signing in: finding an account, and the refresh tokens."""

import uuid
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import User
from app.modules.auth.models import RefreshToken

# ---------------------------------------------------------------- service.py, telegram_login.py


async def user_with(db: AsyncSession, *, email: str | None = None, phone: str | None = None) -> User | None:
    """By the one that was given, the email first: comparing an empty phone would find a stranger without a phone."""
    query = select(User).where(User.email == email if email else User.phone == phone)
    return await db.scalar(query)


async def user_with_telegram(db: AsyncSession, telegram_id: int) -> User | None:
    """The account this Telegram is linked to; never more than one."""
    query = select(User).where(User.telegram_id == telegram_id)
    return await db.scalar(query)


# ---------------------------------------------------------------- tokens.py


async def stop_all_tokens(db: AsyncSession, user_id: uuid.UUID, now: datetime) -> None:
    """Both kinds: access tokens are not stored, so the account keeps the moment before which they count no more."""
    await db.execute(update(User).where(User.id == user_id).values(signed_out_at=now))
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )


async def stop_chain(db: AsyncSession, token_hash: str, now: datetime) -> None:
    """Every refresh token of the device this one belongs to. An unknown token changes nothing."""
    chain = select(RefreshToken.chain_id).where(RefreshToken.token_hash == token_hash).scalar_subquery()
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.chain_id == chain, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )


async def lock_refresh_token(db: AsyncSession, token_hash: str) -> RefreshToken | None:
    """Until the transaction ends, a second request with the same token waits here, so it sees that it was used."""
    query = select(RefreshToken).where(RefreshToken.token_hash == token_hash).with_for_update()
    return await db.scalar(query)
