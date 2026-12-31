"""The addresses of signing in, with its cookies and redirects. The rules are in service.py, telegram_login.py
and google_login.py."""

from typing import Annotated
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import AppError, problem
from app.core.redis import get_redis
from app.core.settings import settings
from app.modules.accounts.models import Lang, User
from app.modules.auth import google_login, service, session, telegram_login
from app.modules.auth.mail import MailSender, get_mail
from app.modules.auth.schemas import (
    AuthMethods,
    EmailStart,
    EmailStarted,
    EmailVerify,
    GoogleFinish,
    PhoneStart,
    PhoneStarted,
    PhoneVerify,
    RefreshBody,
    SecondStep,
    SignedIn,
    TelegramChoice,
    TelegramFinish,
    Tokens,
    UserOut,
)
from app.modules.auth.sms import SmsSender, get_sms
from app.modules.auth.tokens import TokenPair

router = APIRouter(prefix="/auth", tags=["auth"])


def _ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _signed_in(request: Request, response: Response, new: service.NewSession) -> SignedIn:
    """Cookies for the website, or the tokens in the answer for the app."""
    body_pair = session.deliver(request, response, new.pair)
    return SignedIn(
        user=UserOut.model_validate(new.user, from_attributes=True),
        is_new=new.is_new,
        access_token=body_pair.access_token if body_pair else None,
        refresh_token=body_pair.refresh_token if body_pair else None,
    )


def _tokens(request: Request, response: Response, pair: TokenPair) -> Tokens:
    """Like `_signed_in`, for a person who already was signed in."""
    body_pair = session.deliver(request, response, pair)
    return Tokens(**vars(body_pair)) if body_pair else Tokens()


def _refresh_token(request: Request, body: RefreshBody | None) -> str:
    """The refresh token from the website's cookie (with the CSRF check) or from the app's body."""
    if session.wants_cookies(request):
        session.check_csrf(request)
        token = request.cookies.get(session.REFRESH_COOKIE)
    else:
        token = body.refresh_token if body else None
    if not token:
        raise AppError(401, "unauthorized")
    return token


@router.post("/phone/start", response_model_exclude_none=True)
async def phone_start(
    body: PhoneStart,
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    sms: Annotated[SmsSender, Depends(get_sms)],
) -> PhoneStarted:
    """Send a 6-digit sign-in code by SMS."""
    return await service.phone_start(
        redis, sms, _ip(request), body.phone, loadtest_key=request.headers.get("x-fk-loadtest", "")
    )


@router.post("/email/start", response_model_exclude_none=True)
async def email_start(
    body: EmailStart,
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    mail: Annotated[MailSender, Depends(get_mail)],
) -> EmailStarted:
    """Send a 6-digit sign-in code by email (B124). 422 invalid_email, 429 code_too_soon / too_many_codes,
    503 email_unavailable (the mail server failed; no code is shown)."""
    return await service.email_start(redis, mail, _ip(request), body)


@router.post("/phone/verify", response_model_exclude_none=True)
async def phone_verify(
    body: PhoneVerify,
    request: Request,
    response: Response,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
) -> SignedIn:
    """Sign in with the SMS code. The first time a number is used, this creates a parent account (or a therapist's,
    see `_new_account`)."""
    return _signed_in(request, response, await service.phone_verify(db, redis, body))


@router.post("/email/verify", response_model_exclude_none=True)
async def email_verify(
    body: EmailVerify,
    request: Request,
    response: Response,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
) -> SignedIn:
    """Sign in with the email code (B124). The first time an email is used, this creates a parent account (or a
    therapist's, see `_new_account`). 422 invalid_email, 400 invalid_code / code_expired, 429 too_many_tries."""
    return _signed_in(request, response, await service.email_verify(db, redis, body))


@router.post("/refresh", response_model=Tokens, response_model_exclude_none=True)
async def refresh(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_session)],
    body: RefreshBody | None = None,
) -> Tokens | JSONResponse:
    """New tokens for a refresh token. Each refresh token works once."""
    try:
        pair = await service.refresh(db, _refresh_token(request, body))
    except AppError as e:
        failed = problem(e.status, e.code)
        session.clear(failed)  # a dead session: the browser drops its cookies too
        return failed
    return _tokens(request, response, pair)


@router.post("/logout", status_code=204)
async def logout(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_session)],
    body: RefreshBody | None = None,
) -> None:
    """Sign out on this device."""
    await service.logout(db, _refresh_token(request, body))
    session.clear(response)


@router.post("/second-step", response_model_exclude_none=True)
async def second_step(
    body: SecondStep,
    user: session.CurrentUser,
    request: Request,
    response: Response,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
) -> Tokens:
    """An admin's code from the authenticator app (A13.1): new tokens that may act as admin. Each code works once.
    409 second_step_not_set (no authenticator yet: `uv run python -m app.cli reset-second-step <phone>` on the
    server), 400 invalid_code, 429 too_many_tries."""
    return _tokens(request, response, await service.second_step(db, redis, user, body.code))


@router.post("/logout-all", status_code=204)
async def logout_all(
    user: session.SignedInUser, response: Response, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """Sign out on every device."""
    await service.logout_all(db, user)
    session.clear(response)


# ---------------------------------------------------------------- Log in with Telegram (B168, telegram_login.py)

TG_STATE_COOKIE = "fk_tg_state"
TG_COOKIE_PATH = "/api/v1/auth/telegram/"


def _site(path: str, **query: str | None) -> RedirectResponse:
    """A 302 to a page of the website."""
    params = {k: v for k, v in query.items() if v}
    url = settings.site_url.rstrip("/") + path + (f"?{urlencode(params)}" if params else "")
    return RedirectResponse(url, status_code=302)


async def _optional_user(request: Request, db: AsyncSession) -> User | None:
    """The signed-in person, or None when nobody (or only an expired session) is signed in. A write with a session but
    without the CSRF header still fails (403): another website must not attach its Telegram to this account."""
    has_bearer = request.headers.get("authorization", "").lower().startswith("bearer ")
    if not has_bearer and not request.cookies.get(session.ACCESS_COOKIE):
        return None
    try:
        return await session.signed_in_user(request, db)
    except AppError as e:
        if e.code == "unauthorized":
            return None
        raise


def _set_state_cookie(response: Response, state: str, name: str = TG_STATE_COOKIE, path: str = TG_COOKIE_PATH) -> None:
    response.set_cookie(
        name,
        state,
        max_age=telegram_login.TG_TTL,
        httponly=True,
        secure=settings.env == "prod",
        samesite="lax",  # the redirect back is a cross-site top-level GET: Lax cookies go with it
        path=path,
    )


@router.get("/methods")
async def auth_methods() -> AuthMethods:
    """Which sign-in buttons the website shows (B168, B231)."""
    return service.auth_methods()


@router.get("/telegram/start", response_class=RedirectResponse, status_code=302)
async def telegram_start(
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
    lang: Lang = Lang.uz,
    next: Annotated[str | None, Query(max_length=512)] = None,
    invite: Annotated[str | None, Query(max_length=64)] = None,
    link: int = 0,
) -> RedirectResponse:
    """The "Log in with Telegram" button (a plain link) → 302 to Telegram's confirm page. `link=1` while signed in:
    link Telegram to this account instead of signing in. Sets the fk_tg_state cookie that ties Telegram's answer to
    this browser. 429 too_many_codes past 20 starts per IP per hour."""
    if settings.telegram_provider == "off":
        return _site("/login", tg="unavailable")
    await telegram_login.count_start(redis, _ip(request))
    link_user = await _optional_user(request, db) if link == 1 else None
    url, state = await telegram_login.telegram_start(redis, lang, next, invite, link_user)
    response = RedirectResponse(url, status_code=302)
    _set_state_cookie(response, state)
    return response


@router.get("/telegram/fake", response_class=HTMLResponse, include_in_schema=False)
async def telegram_fake(state: str = "") -> HTMLResponse:
    """TELEGRAM_PROVIDER=fake only: our own stand-in for Telegram's confirm page (local trials)."""
    return HTMLResponse(telegram_login.telegram_fake(state))


@router.get("/telegram/callback", response_class=RedirectResponse, status_code=302)
async def telegram_callback(
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
    code: Annotated[str | None, Query(max_length=4096)] = None,
    state: Annotated[str | None, Query(max_length=128)] = None,
    error: Annotated[str | None, Query(max_length=256)] = None,
) -> RedirectResponse:
    """Telegram sends the browser here. Always a 302 to the website: /login?tg=failed|cancelled|unavailable, the
    Account page with ?tg=linked|taken (link mode), or /login/telegram?ticket=… (sign-in mode; the session cookies are
    set there by a same-site POST, because the refresh cookie is SameSite=Strict)."""
    cookie = request.cookies.get(TG_STATE_COOKIE, "")
    to = await telegram_login.telegram_callback(db, redis, cookie, code, state, error)
    response = _site(to.path, **to.query)
    if to.keep_state:
        _set_state_cookie(response, state or "")
    return response


@router.post("/telegram/finish", response_model=SignedIn | TelegramChoice, response_model_exclude_none=True)
async def telegram_finish(
    body: TelegramFinish,
    request: Request,
    response: Response,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
) -> SignedIn | TelegramChoice:
    """Finish a Telegram sign-in with the ticket from /login/telegram?ticket=…: SignedIn (like /email/verify) or
    {needsChoice: true, name} when this Telegram has no account yet (send again with create=true, or after signing in
    by email to attach it). The ticket works for 10 minutes, once, and only in the browser that started (the
    fk_tg_state cookie). 400 telegram_expired, 403 account_disabled / csrf_failed."""
    held = await telegram_login.held_ticket(redis, body.ticket, request.cookies.get(TG_STATE_COOKIE, ""))
    signed_in = await _optional_user(request, db)  # after the ticket: a dead ticket is the first error
    found = await telegram_login.telegram_finish(db, redis, signed_in, held, body)
    if isinstance(found, telegram_login.NeedsChoice):
        return TelegramChoice(name=found.name)
    signed = _signed_in(request, response, found)
    response.delete_cookie(TG_STATE_COOKIE, path=TG_COOKIE_PATH)
    return signed


@router.delete("/telegram", status_code=204)
async def telegram_unlink(user: session.CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> None:
    """Unlink Telegram from this account. 409 last_sign_in_method when the account would have no way in (no email,
    and no phone that can sign in: the phone sign-in is off in production while SMS is simulated)."""
    await telegram_login.telegram_unlink(db, user)


# ---------------------------------------------------------------- Continue with Google (B231, google_login.py)

GOOGLE_STATE_COOKIE = "fk_google_state"
GOOGLE_COOKIE_PATH = "/api/v1/auth/google/"


@router.get("/google/start", response_class=RedirectResponse, status_code=302)
async def google_start(
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    lang: Lang = Lang.uz,
    next: Annotated[str | None, Query(max_length=512)] = None,
    invite: Annotated[str | None, Query(max_length=64)] = None,
    app: int = 0,
) -> RedirectResponse:
    """The "Continue with Google" button (a plain link) → 302 to Google's page. Sets the fk_google_state cookie that
    ties Google's answer to this browser. `app=1`: the Android app, which opens Google's page in the phone's browser
    (B232). 429 too_many_codes past 60 starts per IP per hour."""
    if settings.google_provider == "off":
        return _site("/login", google="unavailable")
    url, state = await google_login.google_start(redis, _ip(request), lang, next, invite, app == 1)
    response = RedirectResponse(url, status_code=302)
    _set_state_cookie(response, state, GOOGLE_STATE_COOKIE, GOOGLE_COOKIE_PATH)
    return response


@router.get("/google/fake", response_class=HTMLResponse, include_in_schema=False)
async def google_fake(state: str = "") -> HTMLResponse:
    """GOOGLE_PROVIDER=fake only: our own stand-in for Google's page (local trials)."""
    return HTMLResponse(google_login.google_fake(state))


@router.get("/google/callback", response_class=RedirectResponse, status_code=302, response_model=None)
async def google_callback(
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    code: Annotated[str | None, Query(max_length=4096)] = None,
    state: Annotated[str | None, Query(max_length=128)] = None,
    error: Annotated[str | None, Query(max_length=256)] = None,
    app: int = 0,
) -> Response:
    """Google sends the browser here. A 302 to the website: /login?google=failed|cancelled|unavailable|use_email, or
    /login/google?ticket=… (the session cookies are set there by a same-site POST, because the refresh cookie is
    SameSite=Strict). When the sign-in began in the Android app, the phone's browser gets a small page instead that
    opens the app with the same answer; the app then comes here itself with `app=1` (B232)."""
    cookie = request.cookies.get(GOOGLE_STATE_COOKIE, "")
    if app != 1:
        page = await google_login.app_page(redis, cookie, state, {"code": code, "state": state, "error": error})
        if page:
            return HTMLResponse(page, headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})
    to = await google_login.google_callback(redis, cookie, code, state, error)
    response = _site(to.path, **to.query)
    if to.keep_state:
        _set_state_cookie(response, state or "", GOOGLE_STATE_COOKIE, GOOGLE_COOKIE_PATH)
    return response


@router.post("/google/finish", response_model_exclude_none=True)
async def google_finish(
    body: GoogleFinish,
    request: Request,
    response: Response,
    redis: Annotated[Redis, Depends(get_redis)],
    db: Annotated[AsyncSession, Depends(get_session)],
) -> SignedIn:
    """Finish a Google sign-in with the ticket from /login/google?ticket=…: SignedIn, like /email/verify with the same
    email. The ticket works for 10 minutes, once, and only in the browser that started (the fk_google_state cookie).
    400 google_expired, 403 account_disabled."""
    new = await google_login.google_finish(db, redis, request.cookies.get(GOOGLE_STATE_COOKIE, ""), body)
    signed = _signed_in(request, response, new)
    response.delete_cookie(GOOGLE_STATE_COOKIE, path=GOOGLE_COOKIE_PATH)
    return signed
