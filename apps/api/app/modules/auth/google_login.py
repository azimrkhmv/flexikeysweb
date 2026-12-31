"""The steps of "Continue with Google" (B231): the button, Google's answer, and the sign-in. Same shape as Telegram's
(telegram_login.py), but shorter: Google gives a checked email, and an email is how our accounts are found. So the same
address opens the same account by Google and by the emailed code, and there is nothing to link.
In the Android app (B232) Google's page is in the phone's browser, but the cookie is in the app: the browser hands
Google's answer to the app (`app_link`), and the app opens the same callback itself.
Between the steps Redis keeps the data (`google:state:…`, `google:ticket:…`). Talking to Google is in google.py."""

import hmac
import html
import json
import secrets
from urllib.parse import urlencode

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


async def google_start(
    redis: Redis, ip: str, lang: Lang, next_path: str | None, invite: str | None, in_app: bool = False
) -> tuple[str, str]:
    """Google's address to open, and the state that ties its answer to this browser (the router's cookie)."""
    if not await otp.count(redis, f"google:start:ip:{ip}", STARTS_PER_IP_PER_HOUR):
        raise AppError(429, "too_many_codes")
    state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    saved = {"verifier": verifier, "lang": lang.value, "next": safe_next(next_path), "invite": invite, "app": in_app}
    await redis.set(f"google:state:{state}", json.dumps(saved), ex=GOOGLE_TTL)
    return get_google().authorize_url(state, pkce_challenge(verifier)), state


def google_fake(state: str) -> str:
    """The page's HTML. With the real Google this address does not exist."""
    if settings.google_provider != "fake":
        raise AppError(404, "not_found")
    return fake_page(state)


APP_LINK = "org.flexikeys.app://google"  # opens the Android app (apps/app, AndroidManifest.xml)
_BACK = {
    Lang.uz: ("Deyarli tayyor", "FlexiKeys ilovasiga qaytish"),
    Lang.ru: ("Почти готово", "Вернуться в приложение FlexiKeys"),
    Lang.en: ("Almost done", "Back to the FlexiKeys app"),
}


async def app_page(redis: Redis, cookie: str, state: str | None, answer: dict[str, str | None]) -> str | None:
    """Google's answer came to the phone's browser, but the sign-in began in the app: the page that hands the answer to
    the app. The state is not used up. Another app that took the link could do nothing with it: the callback needs the
    app's own cookie. None: an ordinary sign-in in this browser."""
    if not state or hmac.compare_digest(cookie.encode(), state.encode()):
        return None
    raw = await redis.get(f"google:state:{state}")
    saved = json.loads(raw) if raw else {}
    if not saved.get("app"):
        return None
    lang = Lang(saved["lang"])
    title, button = _BACK[lang]
    link = html.escape(f"{APP_LINK}?{urlencode({k: v for k, v in answer.items() if v})}")
    # The button is for a browser that does not open an app by itself.
    return (
        f'<!DOCTYPE html><html lang="{lang.value}"><head><meta charset="utf-8"><title>FlexiKeys</title>'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f'<meta http-equiv="refresh" content="0;url={link}"></head>'
        '<body style="margin:0;padding:20vh 24px;text-align:center;font-family:sans-serif;'
        'background:#eef7ff;color:#1d2b4f">'
        f'<h1 style="font-size:24px">{title}</h1><p><a href="{link}" style="display:inline-block;padding:16px 28px;'
        f'border-radius:32px;background:#1d2b4f;color:#fff;font-size:18px;font-weight:bold;text-decoration:none">{button}'
        "</a></p></body></html>"
    )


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
