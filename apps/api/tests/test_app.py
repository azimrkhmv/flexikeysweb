"""B180: what the phone app needs. Its versions and features without signing in, and a whole visit with the tokens from
the answers: no session cookie anywhere, so a screen of our own in the app keeps working."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.settings import Settings, settings
from app.main import app
from tests.test_auth_telegram import finish, person, ticket_for
from tests.test_children import API

SESSION_COOKIES = {"fk_access", "fk_refresh", "fk_csrf"}


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def test_the_app_asks_for_its_version_without_signing_in(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "app_min_version", "1.2.0")
    monkeypatch.setattr(settings, "app_latest_version", "1.10.3")
    monkeypatch.setattr(settings, "telegram_provider", "off")
    want = {"minAppVersion": "1.2.0", "latestAppVersion": "1.10.3", "features": {"telegramLogin": False}}
    assert client.get(f"{API}/app/config").json() == want
    monkeypatch.setattr(settings, "telegram_provider", "fake")
    assert client.get(f"{API}/app/config").json()["features"] == {"telegramLogin": True}


@pytest.mark.parametrize(("oldest", "newest"), [("1.0", "1.0.0"), ("v1.0.0", "1.0.0"), ("1.10.0", "1.9.0")])
def test_the_server_does_not_start_with_wrong_versions(oldest: str, newest: str) -> None:
    base = settings.model_dump()
    with pytest.raises(ValueError, match=r"(?i)app_"):
        Settings(**(base | {"app_min_version": oldest, "app_latest_version": newest}))
    Settings(**(base | {"app_min_version": "1.9.0", "app_latest_version": "1.10.0"}))  # 10 is more than 9


def a_whole_visit(client: TestClient, signed: dict[str, Any]) -> None:
    """Sign up, a child, new tokens, sign out: only the Authorization header and the body, never a cookie."""
    bearer = {"Authorization": f"Bearer {signed['accessToken']}"}
    who = {"region": "tashkent_city", "district": "Chilonzor", "consent": True}
    assert client.patch(f"{API}/me/signup", headers=bearer, json=who).status_code == 200
    ali = {"name": "Ali", "birthDate": "2019-05-01", "sex": "boy"}
    child = client.post(f"{API}/children", headers=bearer, json=ali)
    assert child.status_code == 201, child.text

    new = client.post(f"{API}/auth/refresh", json={"refreshToken": signed["refreshToken"]}).json()
    again = {"Authorization": f"Bearer {new['accessToken']}"}
    assert [c["name"] for c in client.get(f"{API}/children", headers=again).json()] == ["Ali"]
    assert client.post(f"{API}/auth/logout", json={"refreshToken": new["refreshToken"]}).status_code == 204
    assert client.post(f"{API}/auth/refresh", json={"refreshToken": new["refreshToken"]}).status_code == 401
    assert not SESSION_COOKIES & set(client.cookies)


def test_an_app_signs_in_by_email_without_cookies(client: TestClient) -> None:
    email = "app-visit@example.com"
    code = client.post(f"{API}/auth/email/start", json={"email": email}).json()["demoCode"]
    signed = client.post(f"{API}/auth/email/verify", json={"email": email, "code": code}).json()
    assert not client.cookies
    a_whole_visit(client, signed)


def test_an_app_signs_in_with_telegram_without_a_session_cookie(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Telegram's page opens in a browser, so the one cookie that ties its answer to that browser stays (B168). The
    session itself is the tokens in the answer."""
    monkeypatch.setattr(settings, "telegram_provider", "fake")
    signed = finish(client, ticket_for(client, person()), create=True)
    assert signed.status_code == 200, signed.text
    a_whole_visit(client, signed.json())
