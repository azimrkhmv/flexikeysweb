"""Talking to Google for "Continue with Google" (B231): OpenID Connect, Authorization Code flow with PKCE
(https://developers.google.com/identity/openid-connect/openid-connect). A plain redirect, like Telegram's (telegram.py):
no Google script on our pages.

`GOOGLE_PROVIDER` is one of:
- `off`: no Google button (the default);
- `fake`: tests and a computer without a Google client. The "code" is the claims as JSON, and the "Google" page is ours
  (`fake_page`). Production refuses it (app/core/settings.py);
- `oidc`: production. The code is swapped for an id token, whose signature is checked with Google's published keys.

The steps of a sign-in are in google_login.py.
"""

import asyncio
import html
import json
import logging
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any, Protocol

import jwt

from app.core.errors import AppError
from app.core.settings import settings

log = logging.getLogger("app.auth.google")

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"  # noqa: S105 (an address, not a secret)
JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = ["https://accounts.google.com", "accounts.google.com"]  # Google uses both
SCOPE = "openid email profile"
TIMEOUT = 10  # seconds, for every call to Google

# One client for the whole process: Google's keys are fetched once and kept (tests replace it).
_JWKS: Any = jwt.PyJWKClient(JWKS_URL, cache_keys=True, timeout=TIMEOUT)


@dataclass
class GoogleIdentity:
    email: str  # as Google wrote it; google_login.py normalizes it
    name: str


def identity_from_claims(claims: dict[str, Any]) -> GoogleIdentity:
    """Our accounts are found by email, so only an address Google itself is in charge of is accepted: a Gmail one or a
    Google Workspace one (`hd`). For any other address Google only knows that it was the person's once, and somebody
    else may own it today: they sign in with the emailed code instead (google_use_email)."""
    email = str(claims.get("email") or "").strip()
    if not email or claims.get("email_verified") is not True:
        raise AppError(400, "google_failed")
    if not (email.lower().endswith("@gmail.com") or claims.get("hd")):
        raise AppError(400, "google_use_email")
    return GoogleIdentity(email=email, name=str(claims.get("name") or "").strip()[:80])


class GoogleProvider(Protocol):
    def authorize_url(self, state: str, challenge: str) -> str: ...

    async def exchange(self, code: str, verifier: str) -> str: ...

    async def identity(self, id_token: str) -> GoogleIdentity: ...


def redirect_uri() -> str:
    return settings.google_redirect_uri or f"{settings.site_url.rstrip('/')}/api/v1/auth/google/callback"


def _query(state: str, challenge: str) -> str:
    return urllib.parse.urlencode(
        {
            "client_id": settings.google_client_id.strip() or "0",
            "redirect_uri": redirect_uri(),
            "response_type": "code",
            "scope": SCOPE,
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "prompt": "select_account",  # a family phone often has more than one Google account
        },
        quote_via=urllib.parse.quote,
    )


class GoogleOidc:
    """The real thing. The code, the token and the secret never go into a log line or an error."""

    def authorize_url(self, state: str, challenge: str) -> str:
        return f"{AUTHORIZE_URL}?{_query(state, challenge)}"

    def _post(self, code: str, verifier: str) -> str:
        body = urllib.parse.urlencode(
            {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri(),
                "client_id": settings.google_client_id.strip(),
                "client_secret": settings.google_client_secret.strip(),
                "code_verifier": verifier,
            }
        ).encode()
        request = urllib.request.Request(TOKEN_URL, data=body, headers={"Accept": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT) as r:  # noqa: S310
                data = json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            log.warning("Google token endpoint answered HTTP %s", e.code)
            if e.code >= 500:
                raise AppError(503, "google_unavailable") from None
            raise AppError(400, "google_failed") from None
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            log.warning("Google token endpoint could not be reached: %s", type(e).__name__)
            raise AppError(503, "google_unavailable") from None
        except ValueError:
            raise AppError(400, "google_failed") from None
        token = data.get("id_token") if isinstance(data, dict) else None
        if not isinstance(token, str) or not token:
            raise AppError(400, "google_failed")
        return token

    async def exchange(self, code: str, verifier: str) -> str:
        return await asyncio.to_thread(self._post, code, verifier)

    def _check(self, id_token: str) -> GoogleIdentity:
        try:
            key = _JWKS.get_signing_key_from_jwt(id_token)
        except jwt.PyJWKClientConnectionError:
            log.warning("Google's keys could not be fetched")
            raise AppError(503, "google_unavailable") from None
        except jwt.PyJWTError:
            raise AppError(400, "google_failed") from None
        try:
            claims = jwt.decode(
                id_token,
                key.key,
                algorithms=["RS256"],
                audience=settings.google_client_id.strip(),
                issuer=ISSUERS,
                options={"require": ["exp", "iss", "aud"]},
            )
        except jwt.PyJWTError as e:
            log.info("a Google id token was refused: %s", type(e).__name__)
            raise AppError(400, "google_failed") from None
        return identity_from_claims(claims)

    async def identity(self, id_token: str) -> GoogleIdentity:
        return await asyncio.to_thread(self._check, id_token)


class FakeGoogle:
    """Tests and local trials: our own "Google" page (`fake_page`), and the code is the claims as JSON."""

    def authorize_url(self, state: str, challenge: str) -> str:
        return f"/api/v1/auth/google/fake?{_query(state, challenge)}"

    async def exchange(self, code: str, verifier: str) -> str:
        return code

    async def identity(self, id_token: str) -> GoogleIdentity:
        try:
            claims = json.loads(id_token)
        except ValueError:
            raise AppError(400, "google_failed") from None
        if not isinstance(claims, dict):
            raise AppError(400, "google_failed")
        return identity_from_claims(claims)


def get_google() -> GoogleProvider:
    """Only called when the provider is not `off`."""
    return GoogleOidc() if settings.google_provider == "oidc" else FakeGoogle()


FAKE_PEOPLE = [
    {"email": "test.ona@gmail.com", "email_verified": True, "name": "Test Ona"},
    {"email": "test.ota@example.com", "email_verified": True, "name": "Test Ota (not Gmail)"},
]


def fake_page(state: str) -> str:
    """The fake provider's "Google" page: plain links, no script."""
    links = "".join(
        f'<li><a href="callback?{urllib.parse.urlencode({"code": json.dumps(p), "state": state})}">'
        f"{html.escape(str(p['name']))} ({html.escape(str(p['email']))})</a></li>"
        for p in FAKE_PEOPLE
    )
    cancel = urllib.parse.urlencode({"error": "access_denied", "state": state})
    return (
        '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Fake Google</title></head>'
        "<body><h1>Fake Google (GOOGLE_PROVIDER=fake)</h1><p>Continue as:</p>"
        f'<ul>{links}</ul><p><a href="callback?{cancel}">Cancel</a></p></body></html>'
    )
