"""B168: log in with Telegram (OpenID Connect + PKCE). TELEGRAM_PROVIDER=fake: no network; the code is the identity."""

import asyncio
import base64
import gzip
import hashlib
import io
import json
import time
from collections.abc import Iterator
from typing import Any
from urllib.parse import parse_qs, urlsplit

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from httpx2 import Response

from app.core import redis
from app.core.errors import AppError
from app.core.settings import settings
from app.main import app
from app.modules.accounts.models import Role
from app.modules.auth import telegram
from tests.test_admin_changes import make
from tests.test_auth_email import bearer, sign_in, signed_up
from tests.test_therapists import new_phone, shared_child
from tests.test_therapists import sign_in as phone_sign_in

API = "/api/v1"
_ids = iter(range(1, 10_000))


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setattr(settings, "telegram_provider", "fake")
    with TestClient(app) as c:
        yield c


def person(**extra: Any) -> dict[str, Any]:
    n = next(_ids)
    return {"id": 8_000_000 + n, "name": f"Tg Person {n}", "preferred_username": f"tg_{n}", **extra}


def start(client: TestClient, headers: dict[str, str] | None = None, **params: Any) -> tuple[str, dict[str, list[str]]]:
    r = client.get(f"{API}/auth/telegram/start", params=params, headers=headers, follow_redirects=False)
    assert r.status_code == 302, r.text
    query = parse_qs(urlsplit(r.headers["location"]).query)
    return query["state"][0], query


def callback(client: TestClient, state: str, who: dict[str, Any] | None = None, **params: str) -> str:
    params = {"state": state, **({"code": json.dumps(who)} if who else {}), **params}
    r = client.get(f"{API}/auth/telegram/callback", params=params, follow_redirects=False)
    assert r.status_code == 302, r.text
    return str(r.headers["location"])


def ticket_for(client: TestClient, who: dict[str, Any], **start_params: Any) -> str:
    state, _ = start(client, **start_params)
    location = callback(client, state, who)
    assert urlsplit(location).path == "/login/telegram", location
    return parse_qs(urlsplit(location).query)["ticket"][0]


def finish(client: TestClient, ticket: str, headers: dict[str, str] | None = None, **body: Any) -> Response:
    return client.post(f"{API}/auth/telegram/finish", json={"ticket": ticket, "lang": "uz", **body}, headers=headers)


def telegram_sign_in(client: TestClient, who: dict[str, Any], **body: Any) -> dict[str, Any]:
    r = finish(client, ticket_for(client, who), **body)
    assert r.status_code == 200, r.text
    return r.json()  # type: ignore[no-any-return]


def stored(key: str) -> str | None:
    async def get() -> str | None:
        r = redis.connect()
        try:
            value = await r.get(key)
            return str(value) if value is not None else None
        finally:
            await r.aclose()

    return asyncio.run(get())


def test_the_button_shows_only_when_telegram_is_on(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    assert client.get(f"{API}/auth/methods").json() == {"email": True, "telegram": True, "google": False}
    monkeypatch.setattr(settings, "telegram_provider", "off")
    assert client.get(f"{API}/auth/methods").json() == {"email": True, "telegram": False, "google": False}
    r = client.get(f"{API}/auth/telegram/start", follow_redirects=False)
    assert r.status_code == 302 and r.headers["location"].endswith("/login?tg=unavailable")


def test_start_sends_the_browser_to_telegram_with_pkce(client: TestClient) -> None:
    r = client.get(
        f"{API}/auth/telegram/start", params={"lang": "ru", "next": "//evil.example"}, follow_redirects=False
    )
    assert r.status_code == 302
    query = parse_qs(urlsplit(r.headers["location"]).query)
    assert query["code_challenge_method"] == ["S256"] and query["response_type"] == ["code"]
    assert query["scope"] == ["openid profile phone"]
    assert query["redirect_uri"][0].endswith("/api/v1/auth/telegram/callback")
    state = query["state"][0]
    cookie = r.headers["set-cookie"]
    assert f"fk_tg_state={state}" in cookie and "HttpOnly" in cookie and "samesite=lax" in cookie.lower()
    assert "Path=/api/v1/auth/telegram/" in cookie
    saved = json.loads(stored(f"tg:state:{state}") or "{}")
    assert saved["lang"] == "ru" and saved["next"] is None  # an open redirect is dropped
    challenge = base64.urlsafe_b64encode(hashlib.sha256(saved["verifier"].encode()).digest()).rstrip(b"=").decode()
    assert query["code_challenge"] == [challenge] and 43 <= len(saved["verifier"]) <= 128


def test_too_many_starts_from_one_address(client: TestClient) -> None:
    for _ in range(20):
        start(client)
    r = client.get(f"{API}/auth/telegram/start", follow_redirects=False)
    assert (r.status_code, r.json()["title"]) == (429, "too_many_codes")


def test_the_state_must_match_this_browser_and_works_once(client: TestClient) -> None:
    state, _ = start(client)
    assert callback(client, "someone-elses-state", person()).endswith("/login?tg=failed")
    assert callback(client, "st\u00e4te", person()).endswith("/login?tg=failed")  # B190: this was a 500
    client.cookies.clear()
    assert callback(client, state, person()).endswith("/login?tg=failed")  # no cookie: another browser

    state, _ = start(client)
    who = person()
    assert "/login/telegram?ticket=" in callback(client, state, who)
    assert callback(client, state, who).endswith("/login?tg=failed")  # used once


def test_cancel_and_a_bad_answer(client: TestClient) -> None:
    state, _ = start(client)
    assert callback(client, state, error="access_denied").endswith("/login?tg=cancelled")
    state, _ = start(client)
    assert callback(client, state, None, code="not json").endswith("/login?tg=failed")


def test_a_new_telegram_user_chooses_then_signs_up_and_comes_back(client: TestClient) -> None:
    who = person()
    ticket = ticket_for(client, who, next="/parent/child/1")
    first = finish(client, ticket)
    assert first.status_code == 200 and first.json() == {"needsChoice": True, "name": who["name"]}

    made = finish(client, ticket, create=True)
    assert made.status_code == 200, made.text
    body = made.json()
    user = body["user"]
    assert body["isNew"] is True and user["role"] == "parent" and user["lang"] == "uz"
    assert (user.get("email"), user.get("phone")) == (None, None)
    assert user["telegramLinked"] is True and user["telegramUsername"] == who["preferred_username"]
    me = client.get(f"{API}/me", headers=bearer(body)).json()
    assert me["name"] == who["name"] and me["needsSignup"] is True and me["telegramLinked"] is True
    signup = client.patch(
        f"{API}/me/signup",
        headers=bearer(body),
        json={"region": "tashkent_city", "district": "Chilonzor", "consent": True},
    )
    assert signup.status_code == 200 and signup.json()["name"] == who["name"]  # the Telegram name is kept
    helpers = client.get(f"{API}/family/helpers", headers=bearer(body))
    assert helpers.status_code == 200 and helpers.json()["familyId"]  # the family was made, with them as its owner

    assert finish(client, ticket).json()["title"] == "telegram_expired"  # the ticket works once
    again = telegram_sign_in(client, who)
    assert again["isNew"] is False and again["user"]["id"] == user["id"]


def test_a_ticket_only_works_in_the_browser_that_started(client: TestClient) -> None:
    ticket = ticket_for(client, person())
    with TestClient(app) as other:  # someone sends the /login/telegram?ticket=… link to another browser
        r = finish(other, ticket, create=True)
    assert (r.status_code, r.json()["title"]) == (400, "telegram_expired")
    assert finish(client, "unknown-ticket").json()["title"] == "telegram_expired"


def test_a_verified_phone_finds_the_old_phone_account(client: TestClient) -> None:
    phone = new_phone()
    _, old = phone_sign_in(client, phone)
    who = person(phone_number=phone.lstrip("+"), phone_number_verified=True)
    body = telegram_sign_in(client, who)
    assert body["isNew"] is False and body["user"]["id"] == old["id"] and body["user"]["telegramLinked"] is True

    # An unverified phone is not trusted.
    other_phone = new_phone()
    phone_sign_in(client, other_phone)
    unverified = person(phone_number=other_phone.lstrip("+"))
    assert finish(client, ticket_for(client, unverified)).json() == {"needsChoice": True, "name": unverified["name"]}


def test_a_signed_in_email_parent_attaches_telegram(client: TestClient) -> None:
    email_parent = sign_in(client, "tg-mail1@example.com")
    who = person()
    ticket = ticket_for(client, who)
    assert finish(client, ticket).json()["needsChoice"] is True  # not signed in yet: asks first
    attached = finish(client, ticket, headers=bearer(email_parent))  # "I already have an account" + email code
    assert attached.status_code == 200, attached.text
    assert attached.json()["user"]["id"] == email_parent["user"]["id"]  # type: ignore[index]
    assert attached.json()["user"]["email"] == "tg-mail1@example.com"
    client.cookies.clear()
    fresh = telegram_sign_in(client, who)
    assert fresh["user"]["id"] == email_parent["user"]["id"]  # type: ignore[index]


def test_the_website_attaches_only_with_the_csrf_header(client: TestClient) -> None:
    web = {"X-Auth-Transport": "cookie"}
    code = client.post(f"{API}/auth/email/start", json={"email": "tg-web1@example.com"}).json()["demoCode"]
    signed = client.post(
        f"{API}/auth/email/verify", headers=web, json={"email": "tg-web1@example.com", "code": code}
    ).json()
    ticket = ticket_for(client, person())
    r = finish(client, ticket, headers=web)  # another website's form could not send the header
    assert (r.status_code, r.json()["title"]) == (403, "csrf_failed")
    r = finish(client, ticket, headers={**web, "X-CSRF-Token": client.cookies["fk_csrf"]})
    assert r.status_code == 200 and r.json()["user"]["id"] == signed["user"]["id"]
    assert "accessToken" not in r.json()  # the website gets cookies, not tokens
    assert "fk_tg_state" not in client.cookies  # done: the browser's Telegram cookie is removed


def test_link_from_the_account_page_and_taken(client: TestClient) -> None:
    owner = sign_in(client, "tg-mail2@example.com")
    who = person()
    state, _ = start(client, headers=bearer(owner), link=1, next="/parent/account")
    assert callback(client, state, who).endswith("/parent/account?tg=linked")
    me = client.get(f"{API}/me", headers=bearer(owner)).json()
    assert me["telegramLinked"] is True and me["telegramUsername"] == who["preferred_username"]

    someone = sign_in(client, "tg-mail3@example.com")
    state, _ = start(client, headers=bearer(someone), link=1, next="/parent/account")
    assert callback(client, state, who).endswith("/parent/account?tg=taken")
    assert client.get(f"{API}/me", headers=bearer(someone)).json()["telegramLinked"] is False


def test_link_while_signed_out_is_a_normal_sign_in(client: TestClient) -> None:
    state, _ = start(client, link=1)
    assert "/login/telegram?ticket=" in callback(client, state, person())


def test_unlink_needs_another_way_in(client: TestClient) -> None:
    only_telegram = telegram_sign_in(client, person(), create=True)
    signup = {"region": "tashkent_city", "district": "Chilonzor", "consent": True}
    assert client.patch(f"{API}/me/signup", headers=bearer(only_telegram), json=signup).status_code == 200
    r = client.delete(f"{API}/auth/telegram", headers=bearer(only_telegram))
    assert (r.status_code, r.json()["title"]) == (409, "last_sign_in_method")

    with_email = signed_up(client, "tg-mail4@example.com")
    assert finish(client, ticket_for(client, person()), headers=with_email).json()["user"]["telegramLinked"] is True
    assert client.delete(f"{API}/auth/telegram", headers=with_email).status_code == 204
    me = client.get(f"{API}/me", headers=with_email).json()
    assert (me["telegramLinked"], me.get("telegramUsername")) == (False, None)


def test_a_therapist_link_makes_a_therapist(client: TestClient) -> None:
    owner, child = shared_child(client)
    code = client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()["code"]
    body = finish(client, ticket_for(client, person(), invite=code), create=True).json()
    assert body["isNew"] is True and body["user"]["role"] == "therapist"


def test_a_disabled_account_is_refused(client: TestClient) -> None:
    _, admin, _ = make(client, Role.admin)
    who = person()
    uid = telegram_sign_in(client, who, create=True)["user"]["id"]
    client.patch(f"{API}/admin/users/{uid}", headers=admin, json={"status": "disabled"})
    r = finish(client, ticket_for(client, who))
    assert (r.status_code, r.json()["title"]) == (403, "account_disabled")


# ---------------------------------------------------------------- the real id-token check, with a test key

_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


class _Jwks:
    class _Key:
        key = _KEY.public_key()

    def get_signing_key_from_jwt(self, _token: str) -> "_Jwks._Key":
        return self._Key()

    def get_signing_keys(self) -> list["_Jwks._Key"]:
        return []


def _token(**changes: Any) -> str:
    claims: dict[str, Any] = {
        "iss": "https://oauth.telegram.org",
        "aud": "123456789",
        "sub": "1234123412341234123",
        "iat": int(time.time()),
        "exp": int(time.time()) + 600,
        "id": 987654321,
        "name": "John Doe",
        "preferred_username": "johndoe",
        "phone_number": "998901234567",
        "phone_number_verified": True,
    }
    claims.update(changes)
    return jwt.encode({k: v for k, v in claims.items() if v is not None}, _KEY, algorithm="RS256")


@pytest.fixture
def oidc(monkeypatch: pytest.MonkeyPatch) -> telegram.TelegramOidc:
    monkeypatch.setattr(settings, "telegram_client_id", "123456789")
    monkeypatch.setattr(telegram, "_JWKS", _Jwks())
    return telegram.TelegramOidc()


def test_a_good_id_token_gives_the_identity(oidc: telegram.TelegramOidc) -> None:
    who = asyncio.run(oidc.identity(_token()))
    assert (who.id, who.name, who.username, who.phone) == (987654321, "John Doe", "johndoe", "+998901234567")
    foreign = asyncio.run(oidc.identity(_token(phone_number="971577777777")))
    assert foreign.phone is None  # only Uzbek numbers are matched to old accounts


@pytest.mark.parametrize(
    "changes",
    [
        {"aud": "999"},
        {"iss": "https://evil.example"},
        {"exp": int(time.time()) - 60},
        {"aud": None},
        {"id": None},
    ],
)
def test_a_bad_id_token_is_refused(oidc: telegram.TelegramOidc, changes: dict[str, Any]) -> None:
    with pytest.raises(AppError) as e:
        asyncio.run(oidc.identity(_token(**changes)))
    assert (e.value.status, e.value.code) == (400, "telegram_failed")


def test_a_token_signed_with_another_key_is_refused(oidc: telegram.TelegramOidc) -> None:
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    forged = jwt.encode({"iss": "https://oauth.telegram.org", "aud": "123456789", "exp": 9e9, "id": 1}, other, "RS256")
    with pytest.raises(AppError) as e:
        asyncio.run(oidc.identity(forged))
    assert e.value.code == "telegram_failed"


def test_the_id_may_come_as_text(oidc: telegram.TelegramOidc) -> None:
    assert asyncio.run(oidc.identity(_token(id="987654321"))).id == 987654321
    for bad in ("", "12a", "-5", "0", True):
        with pytest.raises(AppError):
            asyncio.run(oidc.identity(_token(id=bad)))


def test_a_refusal_is_logged_without_personal_data(
    oidc: telegram.TelegramOidc, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    refusal = b'{"error":"invalid_client"}'  # with HTTP 200, as seen on 26 Dec 2026
    monkeypatch.setattr("urllib.request.urlopen", lambda *_a, **_k: io.BytesIO(refusal))
    for step in (oidc.exchange("code", "verifier"), oidc.identity(_token(id=None))):
        with pytest.raises(AppError):
            asyncio.run(step)
    assert "invalid_client" in caplog.text
    assert "'preferred_username': 'str'" in caplog.text
    assert "John" not in caplog.text and "998901234567" not in caplog.text


@pytest.mark.parametrize("kid", [{}, {"kid": "k1"}])
@pytest.mark.parametrize("pack", [bytes, gzip.compress])
def test_telegrams_answers_may_come_as_gzip(monkeypatch: pytest.MonkeyPatch, pack: Any, kid: dict[str, str]) -> None:
    """26 Dec 2026: Telegram sends gzip now and then although nobody asked for it; the login failed or crashed."""
    token = jwt.encode(jwt.decode(_token(), options={"verify_signature": False}), _KEY, "RS256", headers=kid)
    keys = {
        "keys": [{**jwt.algorithms.RSAAlgorithm.to_jwk(_KEY.public_key(), as_dict=True), "kid": "k1", "use": "sig"}]
    }

    def answer(request: Any, timeout: float) -> io.BytesIO:
        wanted = keys if request == telegram.JWKS_URL else {"id_token": token}
        return io.BytesIO(pack(json.dumps(wanted).encode()))

    monkeypatch.setattr(settings, "telegram_client_id", "123456789")
    monkeypatch.setattr("urllib.request.urlopen", answer)
    monkeypatch.setattr(telegram, "_JWKS", telegram._Keys(telegram.JWKS_URL))
    real = telegram.TelegramOidc()
    assert asyncio.run(real.identity(asyncio.run(real.exchange("code", "verifier")))).id == 987654321


@pytest.mark.parametrize("raw", [b"\x1f\x8bbroken", b"<html>", b"[]"])
def test_an_unreadable_answer_is_an_error_page_never_a_crash(monkeypatch: pytest.MonkeyPatch, raw: bytes) -> None:
    monkeypatch.setattr("urllib.request.urlopen", lambda *_a, **_k: io.BytesIO(raw))
    monkeypatch.setattr(telegram, "_JWKS", telegram._Keys(telegram.JWKS_URL))
    real = telegram.TelegramOidc()
    with pytest.raises(AppError) as e:
        asyncio.run(real.exchange("code", "verifier"))
    assert e.value.code == "telegram_failed"
    with pytest.raises(AppError) as e:
        asyncio.run(real.identity(_token()))
    assert e.value.code == "telegram_unavailable"


def test_production_refuses_the_fake_and_an_incomplete_oidc() -> None:
    from app.core.settings import Settings

    base = {
        "database_url": "x",
        "redis_url": "x",
        "s3_endpoint": "x",
        "s3_access_key": "x",
        "s3_secret_key": "x",
        "jwt_secret": "x",
        "health_keys": "x",
    }
    with pytest.raises(ValueError, match="BotFather"):
        Settings(**base, telegram_provider="oidc", telegram_client_id="1")  # type: ignore[arg-type]
    with pytest.raises(ValueError, match="TELEGRAM_PROVIDER=fake"):
        Settings(**base, env="prod", mail_provider="zeptomail", zeptomail_token="t", telegram_provider="fake")  # type: ignore[arg-type]
