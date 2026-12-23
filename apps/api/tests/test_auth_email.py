"""B124: signing in with a code sent by email, and invites by email."""

import asyncio
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core import redis
from app.core.settings import settings
from app.main import app
from app.modules.accounts.access import admin_with_second_step
from app.modules.accounts.models import User
from app.modules.auth.mail import MailError, get_mail
from app.modules.auth.service import normalize_email
from app.modules.auth.session import CurrentUser

API = "/api/v1"


class Outbox:
    simulated = True

    def __init__(self, fail: bool = False) -> None:
        self.sent: list[tuple[str, str, str]] = []
        self.html: list[str | None] = []
        self.fail = fail

    async def send(self, to: str, subject: str, text: str, html: str | None = None) -> None:
        if self.fail:
            raise MailError("SMTPAuthenticationError: wrong password")
        self.sent.append((to, subject, text))
        self.html.append(html)


@pytest.fixture
def outbox() -> Iterator[Outbox]:
    box = Outbox()
    app.dependency_overrides[get_mail] = lambda: box
    yield box
    app.dependency_overrides.pop(get_mail, None)


@pytest.fixture
def client(outbox: Outbox) -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def sign_in(client: TestClient, email: str, **extra: str) -> dict[str, object]:
    code = client.post(f"{API}/auth/email/start", json={"email": email}).json()["demoCode"]
    r = client.post(f"{API}/auth/email/verify", json={"email": email, "code": code, "lang": "ru", **extra})
    assert r.status_code == 200, r.text
    return r.json()  # type: ignore[no-any-return]


def bearer(body: dict[str, object]) -> dict[str, str]:
    return {"Authorization": f"Bearer {body['accessToken']}"}


def skip_60_second_wait(email: str) -> None:
    async def delete() -> None:
        r = redis.connect()
        await r.delete(f"otp:cooldown:email:{email}")
        await r.aclose()

    asyncio.run(delete())


def test_email_is_normalized() -> None:
    assert normalize_email("  Ali.Valiyev@Gmail.COM ") == "ali.valiyev@gmail.com"
    for bad in ("", "ali", "ali@", "@gmail.com", "ali@gmail", "a b@gmail.com", "a@b@c.uz", "x" * 65 + "@gmail.com"):
        assert normalize_email(bad) is None, bad


def test_the_code_goes_by_email_in_the_persons_language(client: TestClient, outbox: Outbox) -> None:
    r = client.post(f"{API}/auth/email/start", json={"email": "Mail1@Example.com", "lang": "uz"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["email"], body["resendAfterMs"]) == ("mail1@example.com", 60000)
    [(to, subject, text)] = outbox.sent
    assert to == "mail1@example.com" and "kirish kodi" in subject and body["demoCode"] in text
    [html] = outbox.html
    assert html and body["demoCode"] in html and 'lang="uz"' in html and "{code}" not in html


def test_first_sign_in_makes_a_parent_and_the_second_finds_them(client: TestClient) -> None:
    first = sign_in(client, "mail2@example.com")
    assert first["isNew"] is True
    user = first["user"]
    assert isinstance(user, dict)
    assert (user["role"], user["lang"], user["email"], user.get("phone")) == ("parent", "ru", "mail2@example.com", None)
    skip_60_second_wait("mail2@example.com")
    again = sign_in(client, "MAIL2@example.com ")
    assert again["isNew"] is False and again["user"]["id"] == user["id"]  # type: ignore[index]


def test_wrong_and_missing_codes(client: TestClient) -> None:
    r = client.post(f"{API}/auth/email/verify", json={"email": "mail3@example.com", "code": "123456"})
    assert (r.status_code, r.json()["title"]) == (400, "code_expired")
    client.post(f"{API}/auth/email/start", json={"email": "mail3@example.com"})
    r = client.post(f"{API}/auth/email/verify", json={"email": "mail3@example.com", "code": "not-it"})
    assert (r.status_code, r.json()["title"]) == (400, "invalid_code")


def test_a_code_for_one_email_does_not_open_another(client: TestClient) -> None:
    code = client.post(f"{API}/auth/email/start", json={"email": "mail4@example.com"}).json()["demoCode"]
    r = client.post(f"{API}/auth/email/verify", json={"email": "mail5@example.com", "code": code})
    assert r.json()["title"] == "code_expired"


def test_a_bad_email_and_the_resend_wait(client: TestClient) -> None:
    r = client.post(f"{API}/auth/email/start", json={"email": "not an email"})
    assert (r.status_code, r.json()["title"]) == (422, "invalid_email")
    client.post(f"{API}/auth/email/start", json={"email": "mail6@example.com"})
    r = client.post(f"{API}/auth/email/start", json={"email": "mail6@example.com"})
    assert (r.status_code, r.json()["title"]) == (429, "code_too_soon")


def test_a_failed_email_shows_no_code(client: TestClient, outbox: Outbox) -> None:
    outbox.fail = True
    r = client.post(f"{API}/auth/email/start", json={"email": "mail7@example.com"})
    assert (r.status_code, r.json()["title"]) == (503, "email_unavailable")
    assert "demoCode" not in r.json()


def test_a_real_mailer_never_shows_the_code(client: TestClient, outbox: Outbox) -> None:
    outbox.simulated = False
    r = client.post(f"{API}/auth/email/start", json={"email": "mail8@example.com"})
    assert r.status_code == 200 and "demoCode" not in r.json()


def test_production_has_no_phone_sign_in_while_sms_is_simulated(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "env", "prod")
    r = client.post(f"{API}/auth/phone/start", json={"phone": "+998915000001"})
    assert (r.status_code, r.json()["title"]) == (403, "phone_sign_in_off")


def signed_up(client: TestClient, email: str) -> dict[str, str]:
    auth = bearer(sign_in(client, email))
    r = client.patch(
        f"{API}/me/signup",
        headers=auth,
        json={"name": "Ona", "region": "tashkent_city", "district": "Chilonzor", "consent": True},
    )
    assert r.status_code == 200, r.text
    return auth


def test_a_helper_invite_by_email_waits_for_that_email(client: TestClient, outbox: Outbox) -> None:
    owner = signed_up(client, "owner1@example.com")
    r = client.post(f"{API}/family/helpers", headers=owner, json={"email": "Helper1@Example.com"})
    assert r.status_code == 201, r.text
    assert (r.json()["email"], r.json()["phone"]) == ("helper1@example.com", None)
    assert outbox.sent[-1][0] == "helper1@example.com" and "/login" in outbox.sent[-1][2]

    stranger = signed_up(client, "stranger1@example.com")
    assert client.get(f"{API}/me/helper-invites", headers=stranger).json() == []
    invite_id = r.json()["id"]
    r = client.post(f"{API}/me/helper-invites/{invite_id}/accept", headers=stranger)
    assert (r.status_code, r.json()["title"]) == (404, "invite_not_found")

    helper = signed_up(client, "helper1@example.com")
    [mine] = client.get(f"{API}/me/helper-invites", headers=helper).json()
    r = client.post(f"{API}/me/helper-invites/{mine['id']}/accept", headers=helper)
    assert r.status_code == 200, r.text
    assert [h["email"] for h in r.json()["helpers"]] == ["helper1@example.com"]


def test_a_helper_invite_needs_a_real_email(client: TestClient) -> None:
    owner = signed_up(client, "owner2@example.com")
    r = client.post(f"{API}/family/helpers", headers=owner, json={"email": "nope"})
    assert (r.status_code, r.json()["title"]) == (422, "invalid_email")
    r = client.post(f"{API}/family/helpers", headers=owner, json={})
    assert (r.status_code, r.json()["title"]) == (422, "invalid_email")


async def _as_admin(user: CurrentUser) -> User:
    return user  # the admin checks have their own tests (test_admin_*.py)


def test_an_admin_creates_staff_by_email(client: TestClient) -> None:
    admin = signed_up(client, "boss1@example.com")
    app.dependency_overrides[admin_with_second_step] = _as_admin
    try:
        r = client.post(f"{API}/admin/users", headers=admin, json={"email": "Physio1@Example.com", "role": "physio"})
        assert r.status_code == 201, r.text
        again = client.post(
            f"{API}/admin/users", headers=admin, json={"email": "physio1@example.com", "role": "physio"}
        )
        assert (again.status_code, again.json()["title"]) == (409, "email_taken")
    finally:
        app.dependency_overrides.pop(admin_with_second_step, None)
    body = sign_in(client, "physio1@example.com")
    assert body["isNew"] is False and body["user"]["role"] == "physio"  # type: ignore[index]
