"""Log in with Telegram (B168): Telegram's OpenID Connect, Authorization Code flow with PKCE
(https://core.telegram.org/bots/telegram-login). A plain redirect: no Telegram script and no frame on our pages.

`TELEGRAM_PROVIDER` is one of:
- `off`: no Telegram button (the default);
- `fake`: tests and a computer without a bot. The "code" is the identity as JSON, and the "Telegram" page is ours
  (`fake_page`). Production refuses it (app/core/settings.py);
- `oidc`: production. The code is swapped for an id token at oauth.telegram.org, whose signature is checked with
  Telegram's published keys.

The addresses are in router.py (`/auth/telegram/*`); `telegram_account` in telegram_login.py finds or makes the account.

Mini App (later): `POST /auth/telegram/webapp {init_data}`. Check `initData` with the bot token:
`secret = HMAC_SHA256(key="WebAppData", msg=TELEGRAM_BOT_TOKEN)`, `hash == hex(HMAC_SHA256(secret, data_check_string))`
(all fields except `hash`, sorted, `key=value` joined by `\\n`), `auth_date` not older than 1 day, then
`TelegramIdentity(id=user.id, ...)` → `telegram_account(...)`. The Mini App gets Bearer tokens (no cookies).
Payments in the Mini App would have to use Telegram Stars for digital goods: keep payments on the website.
"""

import asyncio
import base64
import gzip
import hashlib
import html
import json
import logging
import re
import urllib.error
import urllib.parse
import urllib.request
import zlib
from dataclasses import dataclass
from typing import Any, Protocol

import jwt

from app.core.errors import AppError
from app.core.settings import settings

log = logging.getLogger("app.auth.telegram")

AUTHORIZE_URL = "https://oauth.telegram.org/auth"
TOKEN_URL = "https://oauth.telegram.org/token"  # noqa: S105 (an address, not a secret)
JWKS_URL = "https://oauth.telegram.org/.well-known/jwks.json"
ISSUER = "https://oauth.telegram.org"
SCOPE = "openid profile phone"
TIMEOUT = 10  # seconds, for every call to Telegram


def _read_json(raw: bytes) -> Any:
    """Telegram sometimes sends gzip although we did not ask for it, and urllib does not unpack it. ValueError if the
    answer cannot be read."""
    if raw.startswith(b"\x1f\x8b"):
        try:
            raw = gzip.decompress(raw)
        except (OSError, EOFError, zlib.error):
            raise ValueError("broken gzip") from None
    return json.loads(raw)


class _Keys(jwt.PyJWKClient):
    """PyJWT's own download cannot read gzip."""

    def fetch_data(self) -> Any:
        try:
            with urllib.request.urlopen(self.uri, timeout=TIMEOUT) as r:  # noqa: S310
                keys = _read_json(r.read())
            if not isinstance(keys, dict):
                raise ValueError("not a key set")
        except (OSError, ValueError) as e:  # URLError and TimeoutError are OSErrors
            raise jwt.PyJWKClientConnectionError(f"{type(e).__name__}") from None
        if self.jwk_set_cache is not None:
            self.jwk_set_cache.put(keys)
        return keys


# One client for the whole process: Telegram's keys are fetched once and kept (tests replace it).
_JWKS: Any = _Keys(JWKS_URL, cache_keys=True, timeout=TIMEOUT)


def _signing_key(id_token: str) -> Any:
    """Telegram's key with the token's `kid`. A token that names no key: the key made for its algorithm."""
    header = jwt.get_unverified_header(id_token)
    if "kid" not in header:
        for key in _JWKS.get_signing_keys():
            if key.algorithm_name == header.get("alg"):
                return key
    return _JWKS.get_signing_key_from_jwt(id_token)


@dataclass
class TelegramIdentity:
    id: int  # the Telegram user id
    name: str
    username: str | None
    phone: str | None  # only a phone Telegram says is verified, and only an Uzbek one (+998...)


def pkce_challenge(verifier: str) -> str:
    return base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()


def _uz_phone(raw: object) -> str | None:
    """Telegram's "998901234567" -> "+998901234567"; None for other countries (never guessed into an Uzbek number)."""
    digits = re.sub(r"\D", "", str(raw or ""))
    return f"+{digits}" if re.fullmatch(r"998\d{9}", digits) else None


def identity_from_claims(claims: dict[str, Any]) -> TelegramIdentity:
    tg_id = claims.get("id")
    if isinstance(tg_id, str) and re.fullmatch(r"[0-9]{1,18}", tg_id):  # a number in their docs, maybe not in life
        tg_id = int(tg_id)
    if isinstance(tg_id, bool) or not isinstance(tg_id, int) or tg_id <= 0:
        # The names and the kinds of the claims only, never their values.
        log.warning("Telegram sent no usable id: %s", {k: type(v).__name__ for k, v in claims.items()})
        raise AppError(400, "telegram_failed")
    given = " ".join(str(claims.get(k) or "").strip() for k in ("given_name", "family_name")).strip()
    username = str(claims.get("preferred_username") or "").strip().lstrip("@")[:64] or None
    name = str(claims.get("name") or "").strip() or given or (username or "")
    verified = claims.get("phone_number_verified") is True
    return TelegramIdentity(
        id=tg_id, name=name[:80], username=username, phone=_uz_phone(claims.get("phone_number")) if verified else None
    )


class TelegramProvider(Protocol):
    def authorize_url(self, state: str, challenge: str) -> str: ...

    async def exchange(self, code: str, verifier: str) -> str: ...

    async def identity(self, id_token: str) -> TelegramIdentity: ...


def redirect_uri() -> str:
    return settings.telegram_redirect_uri or f"{settings.site_url.rstrip('/')}/api/v1/auth/telegram/callback"


def _query(state: str, challenge: str) -> str:
    return urllib.parse.urlencode(
        {
            "client_id": settings.telegram_client_id.strip() or "0",
            "redirect_uri": redirect_uri(),
            "response_type": "code",
            "scope": SCOPE,
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        },
        quote_via=urllib.parse.quote,
    )


class TelegramOidc:
    """The real thing. The code, the token and the secret never go into a log line or an error."""

    def authorize_url(self, state: str, challenge: str) -> str:
        return f"{AUTHORIZE_URL}?{_query(state, challenge)}"

    def _post(self, code: str, verifier: str) -> str:
        client_id, secret = settings.telegram_client_id.strip(), settings.telegram_client_secret.strip()
        basic = base64.b64encode(f"{client_id}:{secret}".encode()).decode()
        body = urllib.parse.urlencode(
            {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri(),
                "client_id": client_id,
                "code_verifier": verifier,
            }
        ).encode()
        request = urllib.request.Request(
            TOKEN_URL,
            data=body,
            headers={
                "Accept": "application/json",
                "Content-Type": "application/x-www-form-urlencoded",
                "Authorization": f"Basic {basic}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT) as r:  # noqa: S310
                data = _read_json(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            log.warning("Telegram token endpoint answered HTTP %s", e.code)
            if e.code >= 500:
                raise AppError(503, "telegram_unavailable") from None
            raise AppError(400, "telegram_failed") from None
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            log.warning("Telegram token endpoint could not be reached: %s", type(e).__name__)
            raise AppError(503, "telegram_unavailable") from None
        except ValueError:
            log.warning("Telegram token endpoint sent an answer we cannot read")
            raise AppError(400, "telegram_failed") from None
        token = data.get("id_token") if isinstance(data, dict) else None
        if not isinstance(token, str) or not token:
            # Telegram refuses with HTTP 200 and {"error": "invalid_client"}.
            error = data.get("error") if isinstance(data, dict) else None
            known = isinstance(error, str) and re.fullmatch(r"[a-z_]{1,40}", error)
            log.warning("Telegram gave no id token: %s", error if known else "no reason")
            raise AppError(400, "telegram_failed")
        return token

    async def exchange(self, code: str, verifier: str) -> str:
        return await asyncio.to_thread(self._post, code, verifier)

    def _check(self, id_token: str) -> TelegramIdentity:
        try:
            key = _signing_key(id_token)
        except jwt.PyJWKClientConnectionError:
            log.warning("Telegram's keys could not be fetched")
            raise AppError(503, "telegram_unavailable") from None
        except jwt.PyJWTError as e:
            log.warning("no key for a Telegram id token: %s", type(e).__name__)
            raise AppError(400, "telegram_failed") from None
        try:
            claims = jwt.decode(
                id_token,
                key.key,
                algorithms=["RS256", "ES256"],
                audience=settings.telegram_client_id.strip(),
                issuer=ISSUER,
                leeway=30,  # seconds: our clock and Telegram's are never exactly the same
                options={"require": ["exp", "iss", "aud"]},
            )
        except jwt.PyJWTError as e:
            log.info("a Telegram id token was refused: %s", type(e).__name__)
            raise AppError(400, "telegram_failed") from None
        return identity_from_claims(claims)

    async def identity(self, id_token: str) -> TelegramIdentity:
        return await asyncio.to_thread(self._check, id_token)


class FakeTelegram:
    """Tests and local trials: our own "Telegram" page (`fake_page`), and the code is the identity's claims as JSON."""

    def authorize_url(self, state: str, challenge: str) -> str:
        return f"/api/v1/auth/telegram/fake?{_query(state, challenge)}"

    async def exchange(self, code: str, verifier: str) -> str:
        return code

    async def identity(self, id_token: str) -> TelegramIdentity:
        try:
            claims = json.loads(id_token)
        except ValueError:
            raise AppError(400, "telegram_failed") from None
        if not isinstance(claims, dict):
            raise AppError(400, "telegram_failed")
        return identity_from_claims(claims)


def get_telegram() -> TelegramProvider:
    """FastAPI dependency. Only called when the provider is not `off`."""
    return TelegramOidc() if settings.telegram_provider == "oidc" else FakeTelegram()


FAKE_PEOPLE = [
    {"id": 7000001, "name": "Test Ona", "preferred_username": "test_ona"},
    {"id": 7000002, "name": "Test Ota", "phone_number": "998901112233", "phone_number_verified": True},
]


def fake_page(state: str) -> str:
    """The fake provider's "Telegram" confirm page: plain links, no script."""
    links = "".join(
        f'<li><a href="callback?{urllib.parse.urlencode({"code": json.dumps(p), "state": state})}">'
        f"{html.escape(str(p['name']))} (id {p['id']})</a></li>"
        for p in FAKE_PEOPLE
    )
    cancel = urllib.parse.urlencode({"error": "access_denied", "state": state})
    return (
        '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Fake Telegram</title></head>'
        "<body><h1>Fake Telegram (TELEGRAM_PROVIDER=fake)</h1><p>Confirm as:</p>"
        f'<ul>{links}</ul><p><a href="callback?{cancel}">Cancel</a></p></body></html>'
    )
