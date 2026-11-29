"""B128: a game of a plan day played from the day page gets a done tick that the plan shows on every device."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.test_children import API, add_helper, parent
from tests.test_plan_read import family_with_plan, move_start
from tests.test_videos_register import title


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def game_done(client: TestClient, who: dict[str, str], child: str, day: int, index: int) -> Any:
    return client.post(f"{API}/children/{child}/done-games", headers=who, json={"day": day, "index": index})


def games_of(client: TestClient, who: dict[str, str], child: str, day: int) -> list[dict[str, Any]]:
    plan = client.get(f"{API}/children/{child}/plan", headers=who).json()
    return list(next(d for d in plan["days"] if d["day"] == day)["games"])


def test_a_game_tick_is_kept_and_twice_is_once(client: TestClient) -> None:
    owner, child = family_with_plan(client)
    move_start(client, child, 2)  # day 2 is today
    before = games_of(client, owner, child, 1)
    assert before and all(g["done"] is None for g in before)
    first = game_done(client, owner, child, 1, 0)
    assert first.status_code == 201, first.text
    body = first.json()
    assert (body["day"], body["index"], body["kind"]) == (1, 0, before[0]["kind"])
    again = game_done(client, add_helper(client, owner), child, 1, 0)  # any adult of the family; twice = once
    assert (again.status_code, again.json()["id"]) == (200, body["id"])
    after = games_of(client, owner, child, 1)
    assert after[0]["done"] == {"id": body["id"], "feeling": None}
    assert all(g["done"] is None for g in after[1:])
    # A game's tick has no easy / hard.
    r = client.patch(f"{API}/children/{child}/done/{body['id']}", headers=owner, json={"feeling": "easy"})
    assert title(r) == (404, "not_found")


def test_not_a_day_still_to_come_nor_another_family(client: TestClient) -> None:
    owner, child = family_with_plan(client)
    move_start(client, child, 0)  # day 0 is today
    assert title(game_done(client, owner, child, 3, 0)) == (409, "not_yet")  # may be tried, but not ticked
    assert title(game_done(client, owner, child, 0, 31)) == (404, "not_found")
    assert title(game_done(client, owner, child, 28, 0)) == (422, "validation_error")
    assert title(game_done(client, parent(client), child, 0, 0)) == (404, "not_found")
