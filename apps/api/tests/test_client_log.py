"""B169: the website reports a slow page. One line in the log, without ids, without anything a stranger could inject."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.client_log.service import PER_IP_PER_MINUTE, clean_path
from tests.test_children import API

CHILD = "3f2b8c1e-9d4a-4f6b-8a27-0c5d1e2f3a4b"


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def send(client: TestClient, **body: Any) -> Any:
    return client.post(f"{API}/client-log", json={"kind": "slow_load", "path": "/parent", "ms": 8000} | body)


@pytest.mark.parametrize(
    ("raw", "logged"),
    [
        ("/parent", "/parent"),
        ("/parent/child/[id]/plan", "/parent/child/[id]/plan"),
        (f"/parent/child/{CHILD}/plan", "/parent/child/[id]/plan"),
        ("/parent/plan-changes", "/parent/plan-changes"),
        ("/join/Zk3fT9qLm2xVb7Rw?phone=+998901234567#x", "/join/[id]"),
        ("/parent\r\nERROR forged", "/parentERRORforged"),
        ("/parent\r\n2026-12-15 ERROR forged", "/[id]"),
        ("/a" * 150, "/a" * 60),
    ],
)
def test_the_path_is_cleaned(raw: str, logged: str) -> None:
    assert clean_path(raw) == logged


def test_a_signed_out_report_is_one_log_line(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    r = send(client, path=f"/parent/child/{CHILD}", ms=8012)
    assert r.status_code == 204 and r.content == b""
    lines = [x.getMessage() for x in caplog.records if x.name == "app.client"]
    assert lines == ["client slow_load path=/parent/child/[id] ms=8012"]


@pytest.mark.parametrize(
    "body", [{"kind": "other"}, {"path": ""}, {"path": "/" + "a" * 300}, {"ms": -1}, {"ms": 10**9}, {"ms": "x"}]
)
def test_anything_else_is_refused_and_not_logged(
    body: dict[str, Any], client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    assert send(client, **body).status_code == 422
    assert not [x for x in caplog.records if x.name == "app.client"]


def test_ten_a_minute_from_one_address(client: TestClient) -> None:
    assert [send(client).status_code for _ in range(PER_IP_PER_MINUTE + 1)] == [204] * PER_IP_PER_MINUTE + [429]
