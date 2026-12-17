import hmac
import json
import logging
import re
import secrets
import time
import uuid
from dataclasses import asdict, dataclass
from typing import Annotated
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from pydantic import Field
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json
from app.core.db import get_session
from app.core.errors import AppError, problem
from app.core.redis import get_redis
from app.core.schemas import ApiModel
from app.core.settings import settings
from app.modules.accounts.models import Family, FamilyMember, Lang, MemberRole, Role, User, UserStatus
from app.modules.auth import otp, session, tokens, totp
from app.modules.auth.mail import CODE_HTML, CODE_SUBJECT, CODE_TEXT, MailError, MailSender, get_mail
from app.modules.auth.otp import Check
from app.modules.auth.sms import SmsError, SmsSender, get_sms
from app.modules.auth.telegram import TelegramIdentity, fake_page, get_telegram, pkce_challenge
from app.modules.therapists.models import link_for_code, pending_for

router = APIRouter(prefix="/auth", tags=["auth"])
log = logging.getLogger("app.auth")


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


LOADTEST_PREFIX = "+99800"  # reserved test numbers: "00" is no Uzbek operator code


def _loadtest(request: Request, phone: str) -> bool:
    """The load test's sign-in (B120): only while FK_LOADTEST_SECRET is set, only for +998 00 ... numbers, and only
    with the secret in X-FK-Loadtest."""
    secret = settings.fk_loadtest_secret
    given = request.headers.get("x-fk-loadtest", "")
    return bool(secret) and phone.startswith(LOADTEST_PREFIX) and hmac.compare_digest(given.encode(), secret.encode())


class PhoneStart(ApiModel):
    phone: str


class PhoneStarted(ApiModel):
    phone: str
    resend_after_ms: int
    demo_code: str | None = None  # only while SMS is simulated


@router.post("/phone/start", response_model_exclude_none=True)
async def phone_start(
    body: PhoneStart,
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    sms: Annotated[SmsSender, Depends(get_sms)],
) -> PhoneStarted:
    """Send a 6-digit sign-in code by SMS."""
    phone = normalize_phone(body.phone)
    if not phone:
        raise AppError(422, "invalid_phone")
    ip = request.client.host if request.client else "unknown"
    if _loadtest(request, phone):  # no limits and no SMS; the code comes back in the answer
        code = await otp.new_code(redis, phone, ip, limits=False)
        return PhoneStarted(phone=phone, resend_after_ms=otp.RESEND_AFTER * 1000, demo_code=code)
    if sms.simulated and settings.env == "prod":  # B124: no SMS provider yet, so people sign in by email
        raise AppError(403, "phone_sign_in_off")
    code = await otp.new_code(redis, phone, ip)
    try:
        await sms.send(phone, f"FlexiKeys: {code}")
    except SmsError as e:  # B121: the provider failed; the parent sees "try again in a few minutes"
        log.error("sign-in SMS failed: %s", e)
        raise AppError(503, "sms_unavailable") from e
    return PhoneStarted(phone=phone, resend_after_ms=otp.RESEND_AFTER * 1000, demo_code=code if sms.simulated else None)


class EmailStart(ApiModel):
    email: str = Field(max_length=320)
    lang: Lang = Lang.uz  # the language of the email


class EmailStarted(ApiModel):
    email: str
    resend_after_ms: int
    demo_code: str | None = None  # only while email is simulated


@router.post("/email/start", response_model_exclude_none=True)
async def email_start(
    body: EmailStart,
    request: Request,
    redis: Annotated[Redis, Depends(get_redis)],
    mail: Annotated[MailSender, Depends(get_mail)],
) -> EmailStarted:
    """Send a 6-digit sign-in code by email (B124). 422 invalid_email, 429 code_too_soon / too_many_codes,
    503 email_unavailable (the mail server failed; no code is shown)."""
    email = normalize_email(body.email)
    if not email:
        raise AppError(422, "invalid_email")
    ip = request.client.host if request.client else "unknown"
    code = await otp.new_code(redis, f"email:{email}", ip)
    try:
        await mail.send(
            email,
            CODE_SUBJECT[body.lang],
            CODE_TEXT[body.lang].format(code=code),
            html=CODE_HTML[body.lang].replace("{code}", code),
        )
    except MailError as e:
        log.error("sign-in email failed: %s", e)
        raise AppError(503, "email_unavailable") from e
    return EmailStarted(
        email=email, resend_after_ms=otp.RESEND_AFTER * 1000, demo_code=code if mail.simulated else None
    )


class PhoneVerify(ApiModel):
    phone: str
    code: str
    lang: Lang = Lang.uz  # the language the person signs up in
    invite_code: str | None = None  # a therapist opening a share link (A8.1)


class EmailVerify(ApiModel):
    email: str = Field(max_length=320)
    code: str
    lang: Lang = Lang.uz  # the language the person signs up in
    invite_code: str | None = None  # a therapist opening a share link (A8.1)


class UserOut(ApiModel):
    id: uuid.UUID
    email: str | None
    phone: str | None
    role: Role
    status: UserStatus
    lang: Lang
    region: str | None
    district: str | None
    telegram_linked: bool = False  # B168: "Log in with Telegram" works for this account
    telegram_username: str | None = None  # only to show "Linked as @name"


class SignedIn(ApiModel):
    user: UserOut
    is_new: bool
    # Only for the app. The website gets cookies instead (app/modules/auth/session.py).
    access_token: str | None = None
    refresh_token: str | None = None


class Tokens(ApiModel):
    access_token: str | None = None
    refresh_token: str | None = None


class RefreshBody(ApiModel):
    refresh_token: str | None = None  # the app sends it here; the website's is in a cookie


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


_CODE_ERRORS = {Check.invalid_code: 400, Check.code_expired: 400, Check.too_many_tries: 429}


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
    phone = normalize_phone(body.phone)
    if not phone:
        raise AppError(422, "invalid_phone")
    result = await otp.check_code(redis, phone, body.code)
    if result != Check.ok:
        raise AppError(_CODE_ERRORS[result], result.value)
    return await _sign_in(request, response, db, body.lang, body.invite_code, phone=phone)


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
    email = normalize_email(body.email)
    if not email:
        raise AppError(422, "invalid_email")
    result = await otp.check_code(redis, f"email:{email}", body.code)
    if result != Check.ok:
        raise AppError(_CODE_ERRORS[result], result.value)
    return await _sign_in(request, response, db, body.lang, body.invite_code, email=email)


async def _sign_in(
    request: Request,
    response: Response,
    db: AsyncSession,
    lang: Lang,
    invite_code: str | None,
    *,
    email: str | None = None,
    phone: str | None = None,
) -> SignedIn:
    """The account for a checked email or phone (made the first time), then the session."""
    same = User.email == email if email else User.phone == phone
    user = (await db.execute(select(User).where(same))).scalar_one_or_none()
    is_new = user is None
    if user is None:
        try:
            user = await _new_account(db, lang, invite_code, email=email, phone=phone)
        except IntegrityError:  # the same address signed up a moment ago in another request
            await db.rollback()
            user = (await db.execute(select(User).where(same))).scalar_one()
            is_new = False
    return await _session(request, response, db, user, is_new)


async def _session(request: Request, response: Response, db: AsyncSession, user: User, is_new: bool) -> SignedIn:
    """Sign in an account that was already found (or made): tokens, commit, cookies or the app's tokens. An admin
    still has to give the authenticator code afterwards (tokens without mfa)."""
    if user.status != UserStatus.active:
        raise AppError(403, "account_disabled")
    pair = await tokens.issue(db, user)
    await db.commit()
    body_pair = session.deliver(request, response, pair)
    return SignedIn(
        user=UserOut.model_validate(user, from_attributes=True),
        is_new=is_new,
        access_token=body_pair.access_token if body_pair else None,
        refresh_token=body_pair.refresh_token if body_pair else None,
    )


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


@router.post("/refresh", response_model=Tokens, response_model_exclude_none=True)
async def refresh(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_session)],
    body: RefreshBody | None = None,
) -> Tokens | JSONResponse:
    """New tokens for a refresh token. Each refresh token works once."""
    try:
        pair = await tokens.rotate(db, _refresh_token(request, body))
    except AppError as e:
        failed = problem(e.status, e.code)
        session.clear(failed)  # a dead session: the browser drops its cookies too
        return failed
    await db.commit()
    body_pair = session.deliver(request, response, pair)
    return Tokens(**vars(body_pair)) if body_pair else Tokens()


@router.post("/logout", status_code=204)
async def logout(
    request: Request,
    response: Response,
    db: Annotated[AsyncSession, Depends(get_session)],
    body: RefreshBody | None = None,
) -> None:
    """Sign out on this device."""
    await tokens.revoke_chain(db, _refresh_token(request, body))
    await db.commit()
    session.clear(response)


class SecondStep(ApiModel):
    code: str = Field(pattern=r"^\d{6}$")


SECOND_STEP_TRIES = 5  # wrong codes per 15 minutes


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
    if user.role != Role.admin or not user.totp_secret:
        raise AppError(409, "second_step_not_set")
    tries = f"totp:tries:{user.id}"
    if int(await redis.get(tries) or 0) >= SECOND_STEP_TRIES:
        raise AppError(429, "too_many_tries")
    step = totp.matching_step(decrypt_json(user.totp_secret), body.code, time.time())
    if step is None or (user.totp_last_step is not None and step <= user.totp_last_step):
        await redis.incr(tries)
        await redis.expire(tries, 900)
        raise AppError(400, "invalid_code")
    user.totp_last_step = step
    pair = await tokens.issue(db, user, mfa=True)
    await db.commit()
    body_pair = session.deliver(request, response, pair)
    return Tokens(**vars(body_pair)) if body_pair else Tokens()


@router.post("/logout-all", status_code=204)
async def logout_all(
    user: session.SignedInUser, response: Response, db: Annotated[AsyncSession, Depends(get_session)]
) -> None:
    """Sign out on every device."""
    await tokens.revoke_all(db, user.id)
    await db.commit()
    session.clear(response)


# ---------------------------------------------------------------- Log in with Telegram (B168, telegram.py)

TG_STATE_COOKIE = "fk_tg_state"
TG_COOKIE_PATH = "/api/v1/auth/telegram/"
TG_TTL = 600  # seconds: the state, the ticket and the cookie
TG_STARTS_PER_IP_PER_HOUR = 20


class AuthMethods(ApiModel):
    email: bool = True
    telegram: bool


@router.get("/methods")
async def auth_methods() -> AuthMethods:
    """Which sign-in buttons the website shows (B168)."""
    return AuthMethods(telegram=settings.telegram_provider != "off")


def _safe_next(next_path: str | None) -> str | None:
    """Only same-site paths, never "//host" or "/\\host" (same rule as the website's safeNext)."""
    return next_path if next_path and re.match(r"^/(?![/\\])", next_path) and len(next_path) <= 512 else None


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
    ip = request.client.host if request.client else "unknown"
    if not await otp.count(redis, f"tg:start:ip:{ip}", TG_STARTS_PER_IP_PER_HOUR):
        raise AppError(429, "too_many_codes")
    link_user = await _optional_user(request, db) if link == 1 else None
    state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    saved = {
        "verifier": verifier,
        "lang": lang.value,
        "next": _safe_next(next),
        "invite": invite,
        "link_user_id": str(link_user.id) if link_user else None,
    }
    await redis.set(f"tg:state:{state}", json.dumps(saved), ex=TG_TTL)
    response = RedirectResponse(get_telegram().authorize_url(state, pkce_challenge(verifier)), status_code=302)
    _set_state_cookie(response, state)
    return response


def _set_state_cookie(response: Response, state: str) -> None:
    response.set_cookie(
        TG_STATE_COOKIE,
        state,
        max_age=TG_TTL,
        httponly=True,
        secure=settings.env == "prod",
        samesite="lax",  # Telegram's redirect back is a cross-site top-level GET: Lax cookies go with it
        path=TG_COOKIE_PATH,
    )


@router.get("/telegram/fake", response_class=HTMLResponse, include_in_schema=False)
async def telegram_fake(state: str = "") -> HTMLResponse:
    """TELEGRAM_PROVIDER=fake only: our own stand-in for Telegram's confirm page (local trials)."""
    if settings.telegram_provider != "fake":
        raise AppError(404, "not_found")
    return HTMLResponse(fake_page(state))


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
    raw = await redis.getdel(f"tg:state:{state}") if state and hmac.compare_digest(cookie, state) else None
    if raw is None:
        return _site("/login", tg="failed")
    saved = json.loads(raw)
    link_id = saved.get("link_user_id")
    back: str = (saved.get("next") or "/parent/account") if link_id else "/login"  # where an answer goes
    if error or not code:
        return _site(back, tg="cancelled" if error else "failed")
    provider = get_telegram()
    try:
        who = await provider.identity(await provider.exchange(code, saved["verifier"]))
    except AppError as e:
        failed = "unavailable" if e.code == "telegram_unavailable" else "failed"
        return _site(back, tg=failed)

    if link_id:  # link Telegram to the signed-in account (Account page)
        user = await db.get(User, uuid.UUID(link_id))
        if user is None or user.status != UserStatus.active:
            return _site("/login", tg="failed")
        other = await db.scalar(select(User).where(User.telegram_id == who.id))
        if other is not None and other.id != user.id:
            return _site(back, tg="taken")
        user.telegram_id, user.telegram_username = who.id, who.username
        try:
            await db.commit()
        except IntegrityError:  # linked to another account a moment ago
            await db.rollback()
            return _site(back, tg="taken")
        return _site(back, tg="linked")

    ticket = secrets.token_urlsafe(24)
    held = {"identity": asdict(who), "state": state, "lang": saved["lang"], "invite": saved.get("invite")}
    await redis.set(f"tg:ticket:{ticket}", json.dumps(held), ex=TG_TTL)
    response = _site("/login/telegram", ticket=ticket, next=saved.get("next"), invite=saved.get("invite"))
    _set_state_cookie(response, state or "")  # the ticket only works in this browser (see telegram_finish)
    return response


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
    user = await db.scalar(select(User).where(User.telegram_id == who.id))
    if user is not None:
        user.telegram_username = who.username
        return user, False
    by_phone = await db.scalar(select(User).where(User.phone == who.phone)) if who.phone else None
    for candidate in (by_phone, signed_in):
        if candidate is not None and candidate.telegram_id is None:
            candidate.telegram_id, candidate.telegram_username = who.id, who.username
            await db.flush()
            return candidate, False
    if not create:
        return NeedsChoice(name=who.name)
    user = await _new_account(db, lang, invite_code, phone=who.phone if by_phone is None else None)
    user.telegram_id, user.telegram_username = who.id, who.username
    user.name = who.name[:80] or None
    await db.flush()
    return user, True


class TelegramFinish(ApiModel):
    ticket: str = Field(max_length=64)
    lang: Lang = Lang.uz
    invite_code: str | None = Field(default=None, max_length=64)
    create: bool = False  # "I'm new to FlexiKeys"


class TelegramChoice(ApiModel):
    needs_choice: bool = True
    name: str  # Telegram's name, to greet the person while they choose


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
    raw = await redis.get(f"tg:ticket:{body.ticket}")
    held = json.loads(raw) if raw else None
    if held is None or not hmac.compare_digest(request.cookies.get(TG_STATE_COOKIE, ""), str(held.get("state"))):
        raise AppError(400, "telegram_expired")
    who = TelegramIdentity(**held["identity"])
    signed_in = await _optional_user(request, db)
    invite = body.invite_code or held.get("invite")
    try:
        found = await telegram_account(
            db, who, lang=body.lang, invite_code=invite, create=body.create, signed_in=signed_in
        )
    except IntegrityError:  # the same Telegram finished a moment ago in another request
        await db.rollback()
        user = await db.scalar(select(User).where(User.telegram_id == who.id))
        if user is None:
            raise
        found = (user, False)
    if isinstance(found, NeedsChoice):
        return TelegramChoice(name=found.name)
    user, is_new = found
    signed = await _session(request, response, db, user, is_new)
    await redis.delete(f"tg:ticket:{body.ticket}")
    response.delete_cookie(TG_STATE_COOKIE, path=TG_COOKIE_PATH)
    return signed


@router.delete("/telegram", status_code=204)
async def telegram_unlink(user: session.CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> None:
    """Unlink Telegram from this account. 409 last_sign_in_method when the account would have no way in (no email,
    and no phone that can sign in: the phone sign-in is off in production while SMS is simulated)."""
    phone_works = user.phone is not None and not (get_sms().simulated and settings.env == "prod")
    if user.telegram_id is not None and not user.email and not phone_works:
        raise AppError(409, "last_sign_in_method")
    user.telegram_id, user.telegram_username = None, None
    await db.commit()
