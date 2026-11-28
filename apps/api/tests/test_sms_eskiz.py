"""B121: real SMS through Eskiz.uz. A fake Eskiz stands in for the network; the 503 test needs Redis."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.auth.sms import EskizSms, SmsError, get_sms


class FakeEskiz:
    """Answers like notify.eskiz.uz; `expired` tokens get 401 once."""

    def __init__(self, *, login_ok: bool = True, send_status: int = 200) -> None:
        self.calls: list[tuple[str, dict[str, str], str | None]] = []
        self.login_ok, self.send_status, self.logins = login_ok, send_status, 0
        self.expired: set[str] = set()

    async def __call__(self, path: str, fields: dict[str, str], token: str | None) -> tuple[int, dict[str, Any]]:
        self.calls.append((path, fields, token))
        if path == "/auth/login":
            if not self.login_ok:
                return 401, {"message": "Invalid credentials"}
            self.logins += 1
            return 200, {"message": "token_generated", "data": {"token": f"t{self.logins}"}}
        if token in self.expired:
            return 401, {"message": "Expired"}
        return self.send_status, {"id": "abc", "status": "waiting"} if self.send_status == 200 else {"message": "No"}


pytestmark = pytest.mark.anyio


@pytest.fixture(autouse=True)
def no_saved_token() -> Iterator[None]:
    EskizSms._token = None
    yield
    EskizSms._token = None


async def test_signs_in_once_then_sends_to_the_number_without_plus() -> None:
    eskiz = FakeEskiz()
    sms = EskizSms("team@example.com", "pw", "4546", post=eskiz)
    await sms.send("+998901234567", "FlexiKeys: 123456")
    await sms.send("+998901234568", "FlexiKeys: 654321")
    assert [c[0] for c in eskiz.calls] == ["/auth/login", "/message/sms/send", "/message/sms/send"]
    assert eskiz.calls[1][1] == {"mobile_phone": "998901234567", "message": "FlexiKeys: 123456", "from": "4546"}
    assert eskiz.calls[1][2] == "t1"
    assert sms.simulated is False


async def test_an_expired_token_signs_in_again_once() -> None:
    eskiz = FakeEskiz()
    sms = EskizSms("team@example.com", "pw", "4546", post=eskiz)
    await sms.send("+998901234567", "FlexiKeys: 1")
    eskiz.expired.add("t1")
    await sms.send("+998901234567", "FlexiKeys: 2")
    assert [c[0] for c in eskiz.calls][-3:] == ["/message/sms/send", "/auth/login", "/message/sms/send"]
    assert eskiz.calls[-1][2] == "t2"


async def test_a_refused_sms_or_a_wrong_password_is_an_error() -> None:
    with pytest.raises(SmsError, match="refused"):
        await EskizSms("e", "p", "4546", post=FakeEskiz(send_status=400)).send("+998901234567", "x")
    EskizSms._token = None
    with pytest.raises(SmsError, match="ESKIZ_EMAIL"):
        await EskizSms("e", "wrong", "4546", post=FakeEskiz(login_ok=False)).send("+998901234567", "x")


class BrokenSms:
    simulated = False

    async def send(self, phone: str, text: str) -> None:
        raise SmsError("down")


def test_the_parent_sees_sms_unavailable_and_no_code() -> None:
    app.dependency_overrides[get_sms] = lambda: BrokenSms()
    try:
        with TestClient(app) as client:
            r = client.post("/api/v1/auth/phone/start", json={"phone": "+998 90 765 43 21"})
    finally:
        app.dependency_overrides.pop(get_sms)
    assert (r.status_code, r.json()["title"]) == (503, "sms_unavailable")
    assert "demoCode" not in r.json()
