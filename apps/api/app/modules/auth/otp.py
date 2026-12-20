"""One-time sign-in codes, kept in Redis. `who` is where the code went: "email:<address>" (B124) or a phone number.

Limits (the same numbers as the website demo, apps/web/src/lib/api/schema.ts):
- a new code for the same address at most every 60 seconds;
- 5 wrong tries per code, then the code is dead;
- at most 5 codes per address and OTP_PER_IP_PER_HOUR codes per IP address per hour, against abuse.
"""

import hashlib
import hmac
import secrets
from enum import StrEnum
from typing import cast

from redis.asyncio import Redis

from app.core.errors import AppError
from app.core.settings import settings

CODE_TTL = 5 * 60
RESEND_AFTER = 60
MAX_TRIES = 5
PER_WHO_PER_HOUR = 5


def _hash(who: str, code: str) -> str:
    return hashlib.sha256(f"{who}:{code}".encode()).hexdigest()


async def count(redis: Redis, key: str, limit: int) -> bool:
    """Add one to an hourly counter; False once it is over the limit."""
    n = await redis.incr(key)
    if n == 1:
        await redis.expire(key, 3600)
    return int(n) <= limit


async def new_code(redis: Redis, who: str, ip: str, limits: bool = True) -> str:
    """Make and store a fresh 6-digit code, or raise 429 when a limit is hit. `limits=False` only for the load test's
    reserved numbers (auth/service.py `_loadtest`)."""
    if limits:
        await _check_limits(redis, who, ip)
    code = f"{secrets.randbelow(900_000) + 100_000}"
    await redis.hset(f"otp:{who}", mapping={"hash": _hash(who, code), "tries": 0})
    await redis.expire(f"otp:{who}", CODE_TTL)
    return code


async def _check_limits(redis: Redis, who: str, ip: str) -> None:
    if not await redis.set(f"otp:cooldown:{who}", 1, ex=RESEND_AFTER, nx=True):
        wait = await redis.ttl(f"otp:cooldown:{who}")
        raise AppError(429, "code_too_soon", retryAfterMs=max(wait, 1) * 1000)
    if not await count(redis, f"otp:hour:who:{who}", PER_WHO_PER_HOUR):
        raise AppError(429, "too_many_codes")
    if not await count(redis, f"otp:hour:ip:{ip}", settings.otp_per_ip_per_hour):
        raise AppError(429, "too_many_codes")


class Check(StrEnum):
    ok = "ok"
    invalid_code = "invalid_code"
    too_many_tries = "too_many_tries"
    code_expired = "code_expired"


async def check_code(redis: Redis, who: str, code: str) -> Check:
    """Used by sign-in (A1.3). A right code is used up. Every guess is counted before it is compared, so guesses sent at
    the same moment get no extra tries (B190)."""
    key = f"otp:{who}"
    stored = cast(dict[str, str], await redis.hgetall(key))  # decode_responses=True gives str
    if "hash" not in stored:  # no code, or only the count of a guess that came too late
        return Check.code_expired
    tries = await redis.hincrby(key, "tries", 1)
    await redis.expire(key, CODE_TTL, nx=True)  # the code was used up meanwhile: do not keep its count for good
    if tries > MAX_TRIES:
        return Check.too_many_tries
    if hmac.compare_digest(stored["hash"], _hash(who, code.strip())):
        await redis.delete(key)
        return Check.ok
    return Check.too_many_tries if tries >= MAX_TRIES else Check.invalid_code
