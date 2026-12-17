"""B158: sign-in code emails through Zoho CPaaS (ex-ZeptoMail). No network: urlopen is replaced."""

import io
import json
import urllib.error
import urllib.request
from collections.abc import Iterator
from email.message import Message
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.settings import Settings
from app.main import app
from app.modules.auth.mail import CODE_HTML, MailError, ZeptoMail, get_mail

URL = "https://cpaas.zoho.eu/v1.1/email"


class FakeAnswer:
    def __init__(self, status: int) -> None:
        self.status = status

    def __enter__(self) -> "FakeAnswer":
        return self

    def __exit__(self, *_: object) -> None:
        return None


class FakeZoho:
    """Stands in for urllib.request.urlopen and keeps the requests it got."""

    def __init__(self, status: int = 201, body: dict[str, Any] | None = None, timeout: bool = False) -> None:
        self.status, self.body, self.timeout = status, body or {}, timeout
        self.requests: list[urllib.request.Request] = []

    def __call__(self, request: urllib.request.Request, timeout: float = 0) -> FakeAnswer:
        self.requests.append(request)
        if self.timeout:
            raise TimeoutError("timed out")
        if self.status >= 400:
            raise urllib.error.HTTPError(
                request.full_url,
                self.status,
                "error",
                Message(),
                io.BytesIO(json.dumps(self.body).encode()),
            )
        return FakeAnswer(self.status)

    def sent(self) -> dict[str, Any]:
        data = self.requests[-1].data
        assert isinstance(data, bytes)
        return json.loads(data)  # type: ignore[no-any-return]


def zoho(monkeypatch: pytest.MonkeyPatch, **kwargs: Any) -> FakeZoho:
    fake = FakeZoho(**kwargs)
    monkeypatch.setattr(urllib.request, "urlopen", fake)
    return fake


@pytest.mark.anyio
@pytest.mark.parametrize("token", ["test-token", "Zoho-enczapikey test-token", "  Zoho-enczapikey test-token\n"])
async def test_the_request_zoho_gets(monkeypatch: pytest.MonkeyPatch, token: str) -> None:
    fake = zoho(monkeypatch)
    sender = ZeptoMail(URL, token, "FlexiKeys <no-reply@flexikeys.org>", "info@flexikeys.org")
    html = CODE_HTML["en"].replace("{code}", "123456")
    await sender.send("ali@example.com", "FlexiKeys: your sign-in code", "Your code: 123456", html=html)
    [request] = fake.requests
    assert request.full_url == URL and request.get_method() == "POST"
    assert request.get_header("Authorization") == "Zoho-enczapikey test-token"
    assert request.get_header("Content-type") == "application/json"
    body = fake.sent()
    assert body["from"] == {"address": "no-reply@flexikeys.org", "name": "FlexiKeys"}
    assert body["to"] == [{"email_address": {"address": "ali@example.com"}}]
    assert body["reply_to"] == [{"address": "info@flexikeys.org"}]
    assert body["subject"] == "FlexiKeys: your sign-in code"
    assert "123456" in body["textbody"] and "123456" in body["htmlbody"]
    assert body["track_clicks"] is False and body["track_opens"] is False


@pytest.mark.anyio
async def test_no_reply_to_and_no_html_are_left_out(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = zoho(monkeypatch)
    await ZeptoMail(URL, "test-token", "no-reply@flexikeys.org").send("ali@example.com", "Invite", "Come in")
    body = fake.sent()
    assert "reply_to" not in body and "htmlbody" not in body
    assert body["from"] == {"address": "no-reply@flexikeys.org"}


@pytest.mark.anyio
async def test_a_zoho_error_becomes_mail_error_without_the_token(monkeypatch: pytest.MonkeyPatch) -> None:
    zoho(
        monkeypatch,
        status=401,
        body={"error": {"code": "TM_3601", "details": [{"message": "Invalid API Token found"}]}},
    )
    with pytest.raises(MailError) as e:
        await ZeptoMail(URL, "secret-token-xyz", "FlexiKeys <no-reply@flexikeys.org>").send("a@b.uz", "S", "123456")
    message = str(e.value)
    assert "401" in message and "TM_3601" in message and "Invalid API Token" in message
    assert "secret-token-xyz" not in message and "123456" not in message


@pytest.mark.anyio
async def test_a_server_error_without_json(monkeypatch: pytest.MonkeyPatch) -> None:
    fake = zoho(monkeypatch, status=500)
    fake.body = {}
    with pytest.raises(MailError, match="HTTP 500"):
        await ZeptoMail(URL, "t", "no-reply@flexikeys.org").send("a@b.uz", "S", "x")


@pytest.mark.anyio
async def test_a_timeout_becomes_mail_error(monkeypatch: pytest.MonkeyPatch) -> None:
    zoho(monkeypatch, timeout=True)
    with pytest.raises(MailError, match="could not be reached"):
        await ZeptoMail(URL, "t", "no-reply@flexikeys.org").send("a@b.uz", "S", "x")


@pytest.fixture
def zepto_client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    sender = ZeptoMail(URL, "test-token", "FlexiKeys <no-reply@flexikeys.org>")
    app.dependency_overrides[get_mail] = lambda: sender
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.pop(get_mail, None)


def test_email_start_answers_503_when_zoho_times_out(zepto_client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    zoho(monkeypatch, timeout=True)
    r = zepto_client.post("/api/v1/auth/email/start", json={"email": "zepto1@example.com"})
    assert (r.status_code, r.json()["title"]) == (503, "email_unavailable")
    assert "demoCode" not in r.json()


def test_email_start_sends_html_through_zoho(zepto_client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    fake = zoho(monkeypatch)
    r = zepto_client.post("/api/v1/auth/email/start", json={"email": "zepto2@example.com", "lang": "ru"})
    assert r.status_code == 200 and "demoCode" not in r.json()
    body = fake.sent()
    assert 'lang="ru"' in body["htmlbody"] and "{code}" not in body["htmlbody"]


def test_settings_need_the_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ZEPTOMAIL_TOKEN", raising=False)
    with pytest.raises(ValidationError, match="needs ZEPTOMAIL_TOKEN"):
        Settings(mail_provider="zeptomail", zeptomail_token="")
    prod = Settings(
        env="prod", sms_provider="fake", health_keys="not-the-dev-key", mail_provider="zeptomail", zeptomail_token="t"
    )
    assert prod.mail_provider == "zeptomail"


@pytest.mark.parametrize("lang", ["uz", "ru", "en"])
def test_each_html_email_has_the_code_and_5_minutes(lang: str) -> None:
    html = CODE_HTML[lang].replace("{code}", "654321")
    assert "654321" in html and "5 " in html and f'lang="{lang}"' in html
    assert "<a " not in html and "<img" not in html and "<style" not in html
