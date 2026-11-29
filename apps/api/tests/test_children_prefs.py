"""B126: the child settings the website saves in live mode, and the flags that say a plan or access settings exist."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.test_children import API, add_child, add_helper, parent
from tests.test_plan_read import family_with_plan

ACCESS = {"inputMode": "dwell", "minTargetMm": 26, "dwellMs": 1200, "repeatLock": True, "releaseOk": False}


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def test_prefs_are_merged_and_read_back(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    fresh = client.get(f"{API}/children/{child}", headers=owner).json()
    assert fresh["prefs"] == {"avatar": None, "uiLang": None, "access": None, "support": None}
    support = {"calm": True, "floors": {"dwellMs": 1200}, "scan": {"stepMs": 1500, "mode": "auto", "speak": True}}
    r = client.patch(
        f"{API}/children/{child}", headers=owner, json={"name": "Aziz", "prefs": {"avatar": "🐰", "support": support}}
    )
    assert r.status_code == 200, r.text
    r = client.patch(f"{API}/children/{child}", headers=owner, json={"prefs": {"uiLang": "ru", "access": "scan"}})
    got = r.json()
    assert got["name"] == "Aziz"
    assert got["prefs"] == {"avatar": "🐰", "uiLang": "ru", "access": "scan", "support": support}  # nothing lost


def test_prefs_are_checked(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    assert client.patch(f"{API}/children/{child}", headers=owner, json={"prefs": {"access": "eyes"}}).status_code == 422
    big = {"support": {"x": "y" * 5000}}
    assert client.patch(f"{API}/children/{child}", headers=owner, json={"prefs": big}).status_code == 422
    helper = add_helper(client, owner)  # only the owner changes the child (as for the name)
    assert client.patch(f"{API}/children/{child}", headers=helper, json={"prefs": {"avatar": "x"}}).status_code == 403


def test_flags_say_what_exists(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    listed = client.get(f"{API}/children", headers=owner).json()[0]
    assert (listed["hasPlan"], listed["hasAccessSettings"]) == (False, False)
    assert client.put(f"{API}/children/{child}/access", headers=owner, json=ACCESS).status_code == 200
    got = client.get(f"{API}/children/{child}", headers=owner).json()
    assert got["hasAccessSettings"] is True
    assert got["prefs"]["access"] == "dwell"  # the check's mode is the child's access mode now


def test_has_plan_after_the_questions(client: TestClient) -> None:
    owner, child = family_with_plan(client)
    assert client.get(f"{API}/children/{child}", headers=owner).json()["hasPlan"] is True
