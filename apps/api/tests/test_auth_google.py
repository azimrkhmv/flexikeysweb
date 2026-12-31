"""B231: continue with Google (OpenID Connect + PKCE). GOOGLE_PROVIDER=fake: no network; the code is the claims."""

import asyncio
import html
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

from app.core.errors import AppError
from app.core.settings import Settings, settings
from app.main import app
from app.modules.accounts.models import Role
from app.modules.auth import google
from tests.test_admin_changes import make
from tests.test_auth_email import bearer, sign_in
from tests.test_therapists import shared_child

API = "/api/v1"


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setattr(settings, "google_provider", "fake")
    with TestClient(app) as c:
        yield c


def person(email: str, **extra: Any) -> dict[str, Any]:
    return {"email": email, "email_verified": True, "name": "Google Ona", **extra}


def start(client: TestClient, **params: Any) -> dict[str, list[str]]:
    r = client.get(f"{API}/auth/google/start", params=params, follow_redirects=False)
    assert r.status_code == 302, r.text
    return parse_qs(urlsplit(r.headers["location"]).query)


def callback(client: TestClient, state: str, who: dict[str, Any] | None = None, **params: str) -> str:
    params = {"state": state, **({"code": json.dumps(who)} if who else {}), **params}
    r = client.get(f"{API}/auth/google/callback", params=params, follow_redirects=False)
    assert r.status_code == 302, r.text
    return str(r.headers["location"])


def ticket_for(client: TestClient, who: dict[str, Any], **params: Any) -> str:
    location = callback(client, start(client, **params)["state"][0], who)
    assert urlsplit(location).path == "/login/google", location
    return parse_qs(urlsplit(location).query)["ticket"][0]


def finish(client: TestClient, ticket: str, headers: dict[str, str] | None = None) -> Response:
    return client.post(f"{API}/auth/google/finish", json={"ticket": ticket, "lang": "ru"}, headers=headers)


def test_the_button_shows_only_when_google_is_on(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    assert client.get(f"{API}/auth/methods").json()["google"] is True
    assert client.get(f"{API}/auth/google/fake").status_code == 200
    monkeypatch.setattr(settings, "google_provider", "off")
    assert client.get(f"{API}/auth/methods").json()["google"] is False
    r = client.get(f"{API}/auth/google/start", follow_redirects=False)
    assert r.headers["location"].endswith("/login?google=unavailable")
    assert client.get(f"{API}/auth/google/fake").status_code == 404


def test_start_sends_the_browser_to_google_with_pkce(client: TestClient) -> None:
    query = start(client, next="//evil.example")
    assert query["code_challenge_method"] == ["S256"] and query["scope"] == ["openid email profile"]
    assert query["redirect_uri"][0].endswith("/api/v1/auth/google/callback")
    assert client.cookies["fk_google_state"] == query["state"][0]
    location = callback(client, query["state"][0], person("g-next@gmail.com"))
    assert "next" not in parse_qs(urlsplit(location).query)  # an open redirect is dropped


def test_a_new_person_gets_an_account_and_comes_back_to_it(client: TestClient) -> None:
    ticket = ticket_for(client, person("G-New@gmail.com"), next="/parent/child/1")
    made = finish(client, ticket)
    assert made.status_code == 200, made.text
    user = made.json()["user"]
    assert made.json()["isNew"] is True
    assert (user["email"], user["role"], user["lang"]) == ("g-new@gmail.com", "parent", "ru")
    me = client.get(f"{API}/me", headers=bearer(made.json())).json()
    assert me["name"] == "Google Ona" and me["needsSignup"] is True  # consent and district are still asked
    assert finish(client, ticket).json()["title"] == "google_expired"  # the ticket works once
    again = finish(client, ticket_for(client, person("g-new@gmail.com"))).json()
    assert again["isNew"] is False and again["user"]["id"] == user["id"]


def test_google_and_the_email_code_open_the_same_account(client: TestClient) -> None:
    by_code: Any = sign_in(client, "g-same@gmail.com")
    by_google = finish(client, ticket_for(client, person("g-same@gmail.com"))).json()
    assert by_google["isNew"] is False and by_google["user"]["id"] == by_code["user"]["id"]


def test_the_website_gets_cookies(client: TestClient) -> None:
    r = finish(client, ticket_for(client, person("g-web@gmail.com")), headers={"X-Auth-Transport": "cookie"})
    assert r.status_code == 200 and "accessToken" not in r.json() and "fk_access" in client.cookies
    assert "fk_google_state" not in client.cookies


def test_only_an_address_google_is_in_charge_of(client: TestClient) -> None:
    """Somebody else may own a non-Google address today: they prove it with the emailed code."""

    def answer(who: dict[str, Any]) -> str:
        return callback(client, start(client, invite="AB12")["state"][0], who)

    assert answer(person("g-old@example.com")).endswith("/login?google=use_email&invite=AB12")
    assert answer(person("g-unverified@gmail.com", email_verified=False)).endswith("?google=failed&invite=AB12")
    assert answer(person("g-fake@gmail.com.evil.example")).endswith("?google=use_email&invite=AB12")
    assert "/login/google?ticket=" in answer(person("g-work@school.example", hd="school.example"))


def test_the_state_and_the_ticket_work_once_and_only_in_this_browser(client: TestClient) -> None:
    who = person("g-state@gmail.com")
    state = start(client)["state"][0]
    assert callback(client, "someone-elses-state", who).endswith("/login?google=failed")
    assert "/login/google?ticket=" in callback(client, state, who)
    assert callback(client, state, who).endswith("/login?google=failed")
    ticket = ticket_for(client, who)
    with TestClient(app) as other:
        assert finish(other, ticket).json()["title"] == "google_expired"
    client.cookies.clear()
    assert callback(client, state, who).endswith("/login?google=failed")


def test_the_android_app(client: TestClient) -> None:
    """B232: Google's page is in the phone's browser, which has no cookie of ours. It hands the answer to the app."""
    state = start(client, app=1, lang="ru", next="/parent/child/1")["state"][0]
    answer = {"code": json.dumps(person("g-app@gmail.com")), "state": state}
    with TestClient(app) as browser:
        page = browser.get(f"{API}/auth/google/callback", params=answer, follow_redirects=False)
        assert page.status_code == 200 and page.headers["cache-control"] == "no-store"
        assert "Вернуться в приложение" in page.text
        link = html.unescape(page.text.split('<a href="')[1].split('"')[0])
        assert link.startswith("org.flexikeys.app://google?")
        assert {k: v[0] for k, v in parse_qs(urlsplit(link).query).items()} == answer
        # Whoever takes the link has no cookie of the app: no sign-in, and no page that sends them round again.
        stolen = browser.get(f"{API}/auth/google/callback", params={**answer, "app": 1}, follow_redirects=False)
        assert stolen.headers["location"].endswith("/login?google=failed")
    location = callback(client, state, app="1", code=answer["code"])
    query = parse_qs(urlsplit(location).query)
    assert query["next"] == ["/parent/child/1"]
    assert finish(client, query["ticket"][0]).json()["user"]["email"] == "g-app@gmail.com"


def test_the_android_app_cancelled_and_escaped(client: TestClient) -> None:
    state, website = start(client, app=1)["state"][0], start(client)["state"][0]
    with TestClient(app) as browser:
        params = {"state": state, "error": 'x"><script>'}
        page = browser.get(f"{API}/auth/google/callback", params=params, follow_redirects=False).text
        assert "<script" not in page and "error=x%22" in page
        # A sign-in that began on the website never gets the page.
        assert callback(browser, website, error="access_denied").endswith("/login?google=failed")
    client.cookies.set("fk_google_state", state, path="/api/v1/auth/google/")
    assert callback(client, state, app="1", error="access_denied").endswith("/login?google=cancelled")


def test_cancel_and_a_bad_answer(client: TestClient) -> None:
    assert callback(client, start(client)["state"][0], error="access_denied").endswith("/login?google=cancelled")
    assert callback(client, start(client)["state"][0], code="not json").endswith("/login?google=failed")


def test_a_therapist_link_makes_a_therapist(client: TestClient) -> None:
    owner, child = shared_child(client)
    code = client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()["code"]
    made = finish(client, ticket_for(client, person("g-therapist@gmail.com"), invite=code)).json()
    assert made["isNew"] is True and made["user"]["role"] == "therapist"


def test_a_disabled_account_is_refused(client: TestClient) -> None:
    _, admin, _ = make(client, Role.admin)
    who = person("g-disabled@gmail.com")
    uid = finish(client, ticket_for(client, who)).json()["user"]["id"]
    client.patch(f"{API}/admin/users/{uid}", headers=admin, json={"status": "disabled"})
    r = finish(client, ticket_for(client, who))
    assert (r.status_code, r.json()["title"]) == (403, "account_disabled")


def test_too_many_starts_from_one_address(client: TestClient) -> None:
    for _ in range(60):
        start(client)
    assert client.get(f"{API}/auth/google/start", follow_redirects=False).status_code == 429


# ---------------------------------------------------------------- the real id-token check, with a test key

_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


class _Jwks:
    class _Key:
        key = _KEY.public_key()

    def get_signing_key_from_jwt(self, _token: str) -> "_Jwks._Key":
        return self._Key()


def _token(key: rsa.RSAPrivateKey = _KEY, **changes: Any) -> str:
    claims = person("ona@gmail.com", iss="https://accounts.google.com", aud="id-1", exp=int(time.time()) + 600)
    claims.update(changes)
    return jwt.encode({k: v for k, v in claims.items() if v is not None}, key, algorithm="RS256")


@pytest.fixture
def oidc(monkeypatch: pytest.MonkeyPatch) -> google.GoogleOidc:
    monkeypatch.setattr(settings, "google_client_id", "id-1")
    monkeypatch.setattr(google, "_JWKS", _Jwks())
    return google.GoogleOidc()


def test_a_good_id_token_gives_the_identity(oidc: google.GoogleOidc) -> None:
    who = asyncio.run(oidc.identity(_token()))
    assert (who.email, who.name) == ("ona@gmail.com", "Google Ona")
    assert asyncio.run(oidc.identity(_token(iss="accounts.google.com"))).email == "ona@gmail.com"


@pytest.mark.parametrize(
    "changes",
    [{"aud": "id-2"}, {"aud": None}, {"iss": "https://evil.example"}, {"exp": int(time.time()) - 60}, {"email": None}],
)
def test_a_bad_id_token_is_refused(oidc: google.GoogleOidc, changes: dict[str, Any]) -> None:
    with pytest.raises(AppError) as e:
        asyncio.run(oidc.identity(_token(**changes)))
    assert (e.value.status, e.value.code) == (400, "google_failed")


def test_a_token_signed_with_another_key_is_refused(oidc: google.GoogleOidc) -> None:
    with pytest.raises(AppError) as e:
        asyncio.run(oidc.identity(_token(rsa.generate_private_key(public_exponent=65537, key_size=2048))))
    assert e.value.code == "google_failed"


def test_production_refuses_the_fake_and_an_incomplete_oidc() -> None:
    names = ["database_url", "redis_url", "s3_endpoint", "s3_access_key", "s3_secret_key", "jwt_secret", "health_keys"]
    base: dict[str, Any] = dict.fromkeys(names, "x") | {"telegram_provider": "off"}
    with pytest.raises(ValueError, match="GOOGLE_CLIENT_ID"):
        Settings(**base, google_provider="oidc", google_client_id="1")
    with pytest.raises(ValueError, match="GOOGLE_PROVIDER=fake"):
        Settings(**base, env="prod", mail_provider="zeptomail", zeptomail_token="t", google_provider="fake")
