"""The steps of "Log in with Telegram" (B168): the button, Telegram's answer, and the sign-in or the link to an account.
Between the steps Redis keeps the data (`tg:state:…`, `tg:ticket:…`). Talking to Telegram is in telegram.py."""

import hmac
import json
import re
import secrets
import uuid
from dataclasses import asdict, dataclass
from typing import Any

from redis.asyncio import Redis
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import Lang, User, UserStatus
from app.modules.auth import otp, repository
from app.modules.auth.schemas import TelegramFinish
from app.modules.auth.service import NewSession, new_account, open_session
from app.modules.auth.sms import get_sms
from app.modules.auth.telegram import TelegramIdentity, fake_page, get_telegram, pkce_challenge

TG_TTL = 600  # seconds: the state, the ticket and the cookie
TG_STARTS_PER_IP_PER_HOUR = 20


@dataclass
class GoTo:
    """The page of the website to open next. `keep_state`: the browser needs its state cookie for one more step."""

    path: str
    query: dict[str, str | None]
    keep_state: bool = False


@dataclass
class NeedsChoice:
    name: str


async def telegram_account(
    db: AsyncSession,
    who: TelegramIdentity,
    *,
    lang: Lang,
    invite_code: str | None,
    create: bool,
    signed_in: User | None,
) -> tuple[User, bool] | NeedsChoice:
    """The account for a Telegram identity, and whether it is new. Used by /telegram/finish (and the Mini App later,
    telegram.py). Nothing is committed here.

    1. An account already linked to this Telegram id.
    2. An older phone account with the phone Telegram verified (and no Telegram yet): Telegram is attached.
    3. The person is signed in (an email parent who chose "I already have an account"): Telegram is attached.
    4. Else, without `create`: NeedsChoice (no account made yet). With `create`: a new account, as for an email.
    """
    user = await repository.user_with_telegram(db, who.id)
    if user is not None:
        user.telegram_username = who.username
        return user, False
    by_phone = await repository.user_with(db, phone=who.phone) if who.phone else None
    for candidate in (by_phone, signed_in):
        if candidate is not None and candidate.telegram_id is None:
            candidate.telegram_id, candidate.telegram_username = who.id, who.username
            await db.flush()
            return candidate, False
    if not create:
        return NeedsChoice(name=who.name)
    user = await new_account(db, lang, invite_code, phone=who.phone if by_phone is None else None)
    user.telegram_id, user.telegram_username = who.id, who.username
    user.name = who.name[:80] or None
    await db.flush()
    return user, True


def _safe_next(next_path: str | None) -> str | None:
    """Only same-site paths, never "//host" or "/\\host" (same rule as the website's safeNext)."""
    return next_path if next_path and re.match(r"^/(?![/\\])", next_path) and len(next_path) <= 512 else None


async def count_start(redis: Redis, ip: str) -> None:
    """A step of its own: the limit comes before the router looks who is signed in."""
    if not await otp.count(redis, f"tg:start:ip:{ip}", TG_STARTS_PER_IP_PER_HOUR):
        raise AppError(429, "too_many_codes")


async def telegram_start(
    redis: Redis, lang: Lang, next_path: str | None, invite: str | None, link_user: User | None
) -> tuple[str, str]:
    """Telegram's address to open, and the state that ties its answer to this browser (the router's cookie)."""
    state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    saved = {
        "verifier": verifier,
        "lang": lang.value,
        "next": _safe_next(next_path),
        "invite": invite,
        "link_user_id": str(link_user.id) if link_user else None,
    }
    await redis.set(f"tg:state:{state}", json.dumps(saved), ex=TG_TTL)
    return get_telegram().authorize_url(state, pkce_challenge(verifier)), state


def telegram_fake(state: str) -> str:
    """The page's HTML. With the real Telegram this address does not exist."""
    if settings.telegram_provider != "fake":
        raise AppError(404, "not_found")
    return fake_page(state)


async def _link(db: AsyncSession, who: TelegramIdentity, link_id: str, back: str) -> GoTo:
    """Link Telegram to the signed-in account (Account page). One Telegram belongs to one account."""
    user = await db.get(User, uuid.UUID(link_id))
    if user is None or user.status != UserStatus.active:
        return GoTo("/login", {"tg": "failed"})
    other = await repository.user_with_telegram(db, who.id)
    if other is not None and other.id != user.id:
        return GoTo(back, {"tg": "taken"})
    user.telegram_id, user.telegram_username = who.id, who.username
    try:
        await db.commit()
    except IntegrityError:  # linked to another account a moment ago
        await db.rollback()
        return GoTo(back, {"tg": "taken"})
    return GoTo(back, {"tg": "linked"})


async def telegram_callback(
    db: AsyncSession, redis: Redis, cookie: str, code: str | None, state: str | None, error: str | None
) -> GoTo:
    """The state works once and only in the browser that started (`cookie`). Nobody is signed in here yet: the sign-in
    mode only makes the ticket for /telegram/finish."""
    raw = (
        await redis.getdel(f"tg:state:{state}")
        if state and hmac.compare_digest(cookie.encode(), state.encode())
        else None
    )
    if raw is None:
        return GoTo("/login", {"tg": "failed"})
    saved = json.loads(raw)
    link_id = saved.get("link_user_id")
    back: str = (saved.get("next") or "/parent/account") if link_id else "/login"  # where an answer goes
    if error or not code:
        return GoTo(back, {"tg": "cancelled" if error else "failed"})
    provider = get_telegram()
    try:
        who = await provider.identity(await provider.exchange(code, saved["verifier"]))
    except AppError as e:
        failed = "unavailable" if e.code == "telegram_unavailable" else "failed"
        return GoTo(back, {"tg": failed})

    if link_id:
        return await _link(db, who, link_id, back)

    ticket = secrets.token_urlsafe(24)
    held = {"identity": asdict(who), "state": state, "lang": saved["lang"], "invite": saved.get("invite")}
    await redis.set(f"tg:ticket:{ticket}", json.dumps(held), ex=TG_TTL)
    query = {"ticket": ticket, "next": saved.get("next"), "invite": saved.get("invite")}
    return GoTo("/login/telegram", query, keep_state=True)  # the ticket only works in this browser (see held_ticket)


async def held_ticket(redis: Redis, ticket: str, cookie: str) -> dict[str, Any]:
    """What Telegram said, for the browser that started (`cookie`). A step of its own: a dead ticket is reported before
    the router looks who is signed in."""
    raw = await redis.get(f"tg:ticket:{ticket}")
    held: dict[str, Any] | None = json.loads(raw) if raw else None
    if held is None or not hmac.compare_digest(cookie.encode(), str(held.get("state")).encode()):
        raise AppError(400, "telegram_expired")
    return held


async def telegram_finish(
    db: AsyncSession, redis: Redis, signed_in: User | None, held: dict[str, Any], body: TelegramFinish
) -> NewSession | NeedsChoice:
    """The ticket goes only after the session is open, so a person who still has to choose can send it again."""
    who = TelegramIdentity(**held["identity"])
    invite = body.invite_code or held.get("invite")
    try:
        found = await telegram_account(
            db, who, lang=body.lang, invite_code=invite, create=body.create, signed_in=signed_in
        )
    except IntegrityError:  # the same Telegram finished a moment ago in another request
        await db.rollback()
        user = await repository.user_with_telegram(db, who.id)
        if user is None:
            raise
        found = (user, False)
    if isinstance(found, NeedsChoice):
        return found
    user, is_new = found
    signed = await open_session(db, user, is_new)
    await redis.delete(f"tg:ticket:{body.ticket}")
    return signed


async def telegram_unlink(db: AsyncSession, user: User) -> None:
    """Never the last way in: without it the person could not open their account again."""
    phone_works = user.phone is not None and not (get_sms().simulated and settings.env == "prod")
    if user.telegram_id is not None and not user.email and not phone_works:
        raise AppError(409, "last_sign_in_method")
    user.telegram_id, user.telegram_username = None, None
    await db.commit()
