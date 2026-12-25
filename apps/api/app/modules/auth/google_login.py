"""The steps of "Continue with Google" (B231): the button, Google's answer, and the sign-in. Same shape as Telegram's
(telegram_login.py), but shorter: Google gives a checked email, and an email is how our accounts are found. So the same
address opens the same account by Google and by the emailed code, and there is nothing to link.
Between the steps Redis keeps the data (`google:state:…`, `google:ticket:…`). Talking to Google is in google.py."""

import hmac
import json
import secrets

from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import Lang
from app.modules.auth import otp
from app.modules.auth.google import fake_page, get_google
from app.modules.auth.schemas import GoogleFinish
from app.modules.auth.service import NewSession, normalize_email, sign_in
from app.modules.auth.telegram import pkce_challenge
from app.modules.auth.telegram_login import GoTo, safe_next

GOOGLE_TTL = 600  # seconds: the state, the ticket and the cookie
STARTS_PER_IP_PER_HOUR = 60  # many families share one address on a mobile network

# What went wrong → ?google=… on /login (features/auth/google.tsx shows the message)
_PROBLEMS = {"google_unavailable": "unavailable", "google_use_email": "use_email"}


async def google_start(redis: Redis, ip: str, lang: Lang, next_path: str | None, invite: str | None) -> tuple[str, str]:
    """Google's address to open, and the state that ties its answer to this browser (the router's cookie)."""
    if not await otp.count(redis, f"google:start:ip:{ip}", STARTS_PER_IP_PER_HOUR):
        raise AppError(429, "too_many_codes")
    state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    saved = {"verifier": verifier, "lang": lang.value, "next": safe_next(next_path), "invite": invite}
    await redis.set(f"google:state:{state}", json.dumps(saved), ex=GOOGLE_TTL)
    return get_google().authorize_url(state, pkce_challenge(verifier)), state


def google_fake(state: str) -> str:
    """The page's HTML. With the real Google this address does not exist."""
    if settings.google_provider != "fake":
        raise AppError(404, "not_found")
    return fake_page(state)


async def google_callback(redis: Redis, cookie: str, code: str | None, state: str | None, error: str | None) -> GoTo:
    """The state works once and only in the browser that started (`cookie`). Nobody is signed in here yet: this only
    makes the ticket for /google/finish."""
    raw = (
        await redis.getdel(f"google:state:{state}")
        if state and hmac.compare_digest(cookie.encode(), state.encode())
        else None
    )
    if raw is None:
        return GoTo("/login", {"google": "failed"})
    saved = json.loads(raw)
    back = {"next": saved["next"], "invite": saved["invite"]}  # the person can still sign in another way
    if error or not code:
        return GoTo("/login", {"google": "cancelled" if error == "access_denied" else "failed", **back})
    provider = get_google()
    try:
        who = await provider.identity(await provider.exchange(code, saved["verifier"]))
    except AppError as e:
        return GoTo("/login", {"google": _PROBLEMS.get(e.code, "failed"), **back})
    email = normalize_email(who.email)
    if email is None:
        return GoTo("/login", {"google": "failed", **back})
    ticket = secrets.token_urlsafe(24)
    held = {"email": email, "name": who.name, "state": state, "invite": saved["invite"]}
    await redis.set(f"google:ticket:{ticket}", json.dumps(held), ex=GOOGLE_TTL)
    return GoTo("/login/google", {"ticket": ticket, **back}, keep_state=True)


async def google_finish(db: AsyncSession, redis: Redis, cookie: str, body: GoogleFinish) -> NewSession:
    """The ticket goes only after the session is open, so a request that failed on the way can be sent again."""
    raw = await redis.get(f"google:ticket:{body.ticket}")
    held = json.loads(raw) if raw else None
    if held is None or not hmac.compare_digest(cookie.encode(), str(held["state"]).encode()):
        raise AppError(400, "google_expired")
    signed = await sign_in(db, body.lang, held["invite"], email=held["email"], name=held["name"])
    await redis.delete(f"google:ticket:{body.ticket}")
    return signed
