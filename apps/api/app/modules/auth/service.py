"""Signing in: the codes by email and SMS, new accounts, sessions, and the admin's second step. Other modules use
`normalize_phone` and `normalize_email` from here: one way to write a phone number and an email."""

import hmac
import logging
import re
import time
from dataclasses import dataclass

from redis.asyncio import Redis
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json
from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import Family, FamilyMember, Lang, MemberRole, Role, User, UserStatus
from app.modules.auth import otp, repository, tokens, totp
from app.modules.auth.mail import CODE_HTML, CODE_SUBJECT, CODE_TEXT, MailError, MailSender
from app.modules.auth.otp import Check
from app.modules.auth.schemas import AuthMethods, EmailStart, EmailStarted, EmailVerify, PhoneStarted, PhoneVerify
from app.modules.auth.sms import SmsError, SmsSender
from app.modules.therapists.models import link_for_code, pending_for

log = logging.getLogger("app.auth")

EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")
LOADTEST_PREFIX = "+99800"  # reserved test numbers: "00" is no Uzbek operator code
SECOND_STEP_TRIES = 5  # wrong codes per 15 minutes
_CODE_ERRORS = {Check.invalid_code: 400, Check.code_expired: 400, Check.too_many_tries: 429}


@dataclass
class NewSession:
    """A finished sign-in. The router turns the tokens into cookies (website) or puts them in the answer (app)."""

    user: User
    is_new: bool
    pair: tokens.TokenPair


def normalize_phone(raw: str) -> str | None:
    """ "+998 90 123-45-67" or "90 123 45 67" -> "+998901234567"; None if not an Uzbek mobile number.

    Same rule as the website (apps/web/src/lib/api/auth.ts normalizePhone).
    """
    digits = re.sub(r"[^0-9]", "", raw)  # not \D: it keeps the digits of other alphabets (B190)
    local = digits[3:] if len(digits) == 12 and digits.startswith("998") else digits
    return f"+998{local}" if re.fullmatch(r"[0-9]{9}", local) else None


def normalize_email(raw: str) -> str | None:
    """ " Name@Example.COM " -> "name@example.com"; None if it does not look like an email address (B124).

    Same rule as the website (apps/web/src/lib/api/auth.ts normalizeEmail).
    """
    email = raw.strip().lower()
    return email if len(email) <= 254 and EMAIL.match(email) else None


async def new_account(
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


async def open_session(db: AsyncSession, user: User, is_new: bool) -> NewSession:
    """Sign in an account that was already found (or made): a new account and its tokens are saved in one commit. An
    admin still has to give the authenticator code afterwards (tokens without mfa)."""
    if user.status != UserStatus.active:
        raise AppError(403, "account_disabled")
    pair = await tokens.issue(db, user)
    await db.commit()
    return NewSession(user, is_new, pair)


def _loadtest(phone: str, given: str) -> bool:
    """The load test's sign-in (B120): only while FK_LOADTEST_SECRET is set, only for +998 00 ... numbers, and only
    with the secret in X-FK-Loadtest."""
    secret = settings.fk_loadtest_secret
    return bool(secret) and phone.startswith(LOADTEST_PREFIX) and hmac.compare_digest(given.encode(), secret.encode())


async def sign_in(
    db: AsyncSession,
    lang: Lang,
    invite_code: str | None,
    *,
    email: str | None = None,
    phone: str | None = None,
    name: str | None = None,
) -> NewSession:
    """The account for a checked email or phone (made the first time, with `name`), then the session."""
    user = await repository.user_with(db, email=email, phone=phone)
    is_new = user is None
    if user is None:
        try:
            user = await new_account(db, lang, invite_code, email=email, phone=phone)
            user.name = name or None
        except IntegrityError:  # the same address signed up a moment ago in another request
            await db.rollback()
            user = await repository.user_with(db, email=email, phone=phone)
            if user is None:
                raise
            is_new = False
    return await open_session(db, user, is_new)


async def phone_start(redis: Redis, sms: SmsSender, ip: str, phone: str, loadtest_key: str) -> PhoneStarted:
    """The code goes back in the answer only for the load test and while SMS is simulated."""
    number = normalize_phone(phone)
    if not number:
        raise AppError(422, "invalid_phone")
    if _loadtest(number, loadtest_key):  # no limits and no SMS; the code comes back in the answer
        code = await otp.new_code(redis, number, ip, limits=False)
        return PhoneStarted(phone=number, resend_after_ms=otp.RESEND_AFTER * 1000, demo_code=code)
    if sms.simulated and settings.env == "prod":  # B124: no SMS provider yet, so people sign in by email
        raise AppError(403, "phone_sign_in_off")
    code = await otp.new_code(redis, number, ip)
    try:
        await sms.send(number, f"FlexiKeys: {code}")
    except SmsError as e:  # B121: the provider failed; the parent sees "try again in a few minutes"
        log.error("sign-in SMS failed: %s", e)
        raise AppError(503, "sms_unavailable") from e
    return PhoneStarted(
        phone=number, resend_after_ms=otp.RESEND_AFTER * 1000, demo_code=code if sms.simulated else None
    )


async def email_start(redis: Redis, mail: MailSender, ip: str, body: EmailStart) -> EmailStarted:
    """The code goes back in the answer only while email is simulated."""
    email = normalize_email(body.email)
    if not email:
        raise AppError(422, "invalid_email")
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


async def phone_verify(db: AsyncSession, redis: Redis, body: PhoneVerify) -> NewSession:
    """The code is checked first, so nobody learns which numbers have an account."""
    phone = normalize_phone(body.phone)
    if not phone:
        raise AppError(422, "invalid_phone")
    result = await otp.check_code(redis, phone, body.code)
    if result != Check.ok:
        raise AppError(_CODE_ERRORS[result], result.value)
    return await sign_in(db, body.lang, body.invite_code, phone=phone)


async def email_verify(db: AsyncSession, redis: Redis, body: EmailVerify) -> NewSession:
    """The code is checked first, so nobody learns which emails have an account."""
    email = normalize_email(body.email)
    if not email:
        raise AppError(422, "invalid_email")
    result = await otp.check_code(redis, f"email:{email}", body.code)
    if result != Check.ok:
        raise AppError(_CODE_ERRORS[result], result.value)
    return await sign_in(db, body.lang, body.invite_code, email=email)


async def refresh(db: AsyncSession, token: str) -> tokens.TokenPair:
    """The old token is used up and the new one saved in the same commit."""
    pair = await tokens.rotate(db, token)
    await db.commit()
    return pair


async def logout(db: AsyncSession, token: str) -> None:
    """Only this device: the person's other devices stay signed in."""
    await tokens.revoke_chain(db, token)
    await db.commit()


async def second_step(db: AsyncSession, redis: Redis, user: User, code: str) -> tokens.TokenPair:
    """The used time step is kept on the account, so that a code somebody saw does not work a second time."""
    if user.role != Role.admin or not user.totp_secret:
        raise AppError(409, "second_step_not_set")
    tries = f"totp:tries:{user.id}"
    # Counted before it is compared, so guesses sent at the same moment get no extra tries (B190).
    if await redis.incr(tries) > SECOND_STEP_TRIES:
        raise AppError(429, "too_many_tries")
    await redis.expire(tries, 900)
    step = totp.matching_step(decrypt_json(user.totp_secret), code, time.time())
    if step is None or (user.totp_last_step is not None and step <= user.totp_last_step):
        raise AppError(400, "invalid_code")
    await redis.decr(tries)  # a right code is not a wrong try
    user.totp_last_step = step
    pair = await tokens.issue(db, user, mfa=True)
    await db.commit()
    return pair


async def logout_all(db: AsyncSession, user: User) -> None:
    """Every device, for a lost phone or a stolen session."""
    await tokens.revoke_all(db, user.id)
    await db.commit()


def auth_methods() -> AuthMethods:
    """The website asks, so that a server without a Telegram bot or a Google client shows no such button."""
    return AuthMethods(telegram=settings.telegram_provider != "off", google=settings.google_provider != "off")
