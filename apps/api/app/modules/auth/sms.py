"""Sending SMS (B121). `SMS_PROVIDER=fake` shows the code on screen (dev and tests only); `eskiz` sends a real SMS
through Eskiz.uz (https://notify.eskiz.uz, Uzbek numbers).

Eskiz: sign in with the account's email and password to get a token (valid about 30 days), then send with it. The token
is kept in memory per server process; when Eskiz answers 401 the sender signs in again once and retries. Eskiz only
delivers texts that match a template approved in its cabinet (README "SMS (Eskiz)"), so the texts here must not change
without a new template.
"""

import asyncio
import json
import logging
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Awaitable, Callable
from typing import Any, Protocol

from app.core.settings import settings

log = logging.getLogger("app.sms")

ESKIZ = "https://notify.eskiz.uz/api"


class SmsSender(Protocol):
    simulated: bool

    async def send(self, phone: str, text: str) -> None: ...


class SmsError(Exception):
    """The SMS could not be sent (the provider is down, refused the text, or the account is out of money)."""


class FakeSms:
    """Sends nothing. The sign-in code is returned to the website as `demoCode` and written to the log."""

    simulated = True

    async def send(self, phone: str, text: str) -> None:
        log.info("simulated SMS to %s: %s", phone, text)


# (path, form fields, bearer token or None) -> (HTTP status, JSON body)
Post = Callable[[str, dict[str, str], str | None], Awaitable[tuple[int, dict[str, Any]]]]


async def _post(path: str, fields: dict[str, str], token: str | None) -> tuple[int, dict[str, Any]]:
    headers = {"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(  # noqa: S310 (a fixed https address)
        f"{ESKIZ}{path}", data=urllib.parse.urlencode(fields).encode(), headers=headers, method="POST"
    )

    def call() -> tuple[int, dict[str, Any]]:
        try:
            with urllib.request.urlopen(request, timeout=15) as r:  # noqa: S310
                return r.status, json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            try:
                body = json.loads(e.read() or b"{}")
            except ValueError:
                body = {}
            return e.code, body if isinstance(body, dict) else {}

    try:
        return await asyncio.to_thread(call)
    except (urllib.error.URLError, TimeoutError, ValueError) as e:
        raise SmsError(f"Eskiz could not be reached: {e}") from e


class EskizSms:
    simulated = False
    _token: str | None = None  # shared by every sender in this process
    _lock = asyncio.Lock()

    def __init__(self, email: str, password: str, sender: str, post: Post = _post) -> None:
        self.email, self.password, self.sender, self.post = email, password, sender, post

    async def _sign_in(self, stale: str | None) -> str:
        async with EskizSms._lock:
            if EskizSms._token and EskizSms._token != stale:  # another request already signed in again
                return EskizSms._token
            status, body = await self.post("/auth/login", {"email": self.email, "password": self.password}, None)
            data = body.get("data")
            token = data.get("token") if isinstance(data, dict) else None
            if status != 200 or not isinstance(token, str) or not token:
                raise SmsError(f"Eskiz sign-in failed ({status}): check ESKIZ_EMAIL and ESKIZ_PASSWORD")
            EskizSms._token = token
            return token

    async def send(self, phone: str, text: str) -> None:
        fields = {"mobile_phone": phone.removeprefix("+"), "message": text, "from": self.sender}
        token = EskizSms._token or await self._sign_in(None)
        status, body = await self.post("/message/sms/send", fields, token)
        if status == 401:  # the token ran out: sign in again once
            token = await self._sign_in(token)
            status, body = await self.post("/message/sms/send", fields, token)
        if status >= 300:
            raise SmsError(f"Eskiz refused the SMS ({status}): {body.get('message', body)}")
        log.info("SMS sent to …%s (Eskiz id %s, %s)", phone[-4:], body.get("id"), body.get("status"))


def get_sms() -> SmsSender:
    """FastAPI dependency."""
    match settings.sms_provider:
        case "fake":
            return FakeSms()
        case "eskiz":
            return EskizSms(settings.eskiz_email, settings.eskiz_password, settings.eskiz_from)
