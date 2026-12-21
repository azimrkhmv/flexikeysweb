"""A6.5: play check runs; batches of tries; access events never change a skill level."""

import asyncio
import contextlib
import threading
import uuid
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.db import SessionLocal
from app.main import app
from app.modules.accounts.models import FamilyMember, User
from app.modules.children.models import Child
from app.modules.play import scoring, skill
from app.modules.play.models import SkillLevel, Try
from app.modules.play.schemas import TryIn
from tests.test_children import API, add_child, parent
from tests.test_videos_register import run, title


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def a_try(**over: Any) -> dict[str, Any]:
    return {
        "id": str(uuid.uuid4()), "ts": datetime.now(UTC).isoformat(), "sessionId": "local-1", "game": "find_same",
        "level": 3, "itemId": "fruits_1", "inputMode": "touch", "outcome": "correct", "attempts": 1,
        "hintShown": "none", "accessEvent": False, "helpedByAdult": False, "responseMs": 2100, **over,
    }  # fmt: skip


def send(client: TestClient, who: dict[str, str], child: str, batch: list[dict[str, Any]]) -> Any:
    return client.post(f"{API}/children/{child}/tries", headers=who, json=batch)


def stored(client: TestClient, child: str) -> tuple[int, dict[str, tuple[float, int]]]:
    async def go(db: Any) -> tuple[int, dict[str, tuple[float, int]]]:
        n = await db.scalar(select(func.count()).select_from(Try).where(Try.child_id == uuid.UUID(child)))
        skills = await db.scalars(select(SkillLevel).where(SkillLevel.child_id == uuid.UUID(child)))
        return n, {s.area.value: (s.theta, s.n_trials) for s in skills}

    return run(client, go)  # type: ignore[no-any-return]


def test_a_batch_sent_twice_is_stored_once(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    batch = [a_try(), a_try(outcome="wrong", attempts=1), a_try(attempts=2)]
    assert send(client, owner, child, batch).json() == {"stored": 3}
    assert send(client, owner, child, batch).json() == {"stored": 0}  # the retry
    n, skills = stored(client, child)
    assert n == 3 and skills["attention"][1] == 3  # find_same trains attention; three clean tries


def test_a_try_twice_in_one_batch_counts_once_and_needs_a_time_zone(client: TestClient) -> None:
    """B207: our website never sends these; an app could."""
    owner = parent(client)
    child = add_child(client, owner)
    one = a_try()
    assert send(client, owner, child, [one, one]).json() == {"stored": 1}
    n, skills = stored(client, child)
    assert n == 1 and skills["attention"][1] == 1
    no_zone = a_try(ts=datetime.now(UTC).replace(tzinfo=None).isoformat())
    assert title(send(client, owner, child, [no_zone])) == (422, "validation_error")


def test_access_events_never_change_a_skill_level(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    send(client, owner, child, [a_try()])
    before = stored(client, child)[1]
    slips = [a_try(accessEvent=True, outcome="skipped", attempts=k) for k in range(1, 6)]
    assert send(client, owner, child, slips).json() == {"stored": 5}  # kept as records
    n, after = stored(client, child)
    assert n == 6 and after == before  # but the skill level is untouched


def test_a_right_answer_raises_a_wrong_one_lowers(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    send(client, owner, child, [a_try(game="missing")])
    up = stored(client, child)[1]["memory"][0]
    assert up > 0
    send(client, owner, child, [a_try(game="missing", outcome="wrong")])
    assert stored(client, child)[1]["memory"][0] < up


def test_a_try_counts_by_its_tier_and_step_and_old_tries_by_their_level(client: TestClient) -> None:
    """B80: a hard step won lifts θ more than an easy one; a try with only a level still counts (old devices)."""
    owner = parent(client)
    child = add_child(client, owner)
    start = stored(client, child)[1].get("reasoning", (0.0, 0))[0]
    send(client, owner, child, [a_try(game="puzzle", level=0, tier=4, step=3)])
    _, skills = stored(client, child)
    theta, n = skills["reasoning"]  # puzzle trains reasoning now
    assert n == 1 and theta == pytest.approx(skill.elo(start, 0, skill.difficulty(4, 3), True))
    send(client, owner, child, [a_try(game="puzzle", level=6)])  # an old try: no tier, no step
    theta2, n2 = stored(client, child)[1]["reasoning"]
    assert n2 == 2 and theta2 == pytest.approx(skill.elo(theta, 1, skill.level_difficulty(6), True))
    assert title(send(client, owner, child, [a_try(tier=5, step=1)])) == (422, "validation_error")


def test_reasoning_and_speed_start_from_flexibility_and_attention(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    got = {s["area"]: s["theta"] for s in client.get(f"{API}/children/{child}/skills", headers=owner).json()}
    assert got["reasoning"] == got["flexibility"] and got["speed"] == got["attention"]


def test_old_tries_are_not_kept_and_strangers_cannot_send(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    old = a_try(ts=(datetime.now(UTC) - timedelta(days=91)).isoformat())
    assert send(client, owner, child, [old]).json() == {"stored": 0}
    assert title(send(client, parent(client), child, [a_try()])) == (404, "not_found")
    assert title(send(client, owner, child, [a_try(outcome="oops")])) == (422, "validation_error")


def test_play_check_runs(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    assert title(client.get(f"{API}/children/{child}/play-check", headers=owner)) == (404, "no_play_check")
    run_ = client.post(f"{API}/children/{child}/play-check", headers=owner).json()
    assert (run_["status"], run_["stage"], run_["helpedByAdult"]) == ("open", 1, False)
    url = f"{API}/children/{child}/play-check/{run_['id']}"
    assert client.patch(url, headers=owner, json={"stage": 2, "helpedByAdult": True}).json()["stage"] == 2
    done = client.patch(url, headers=owner, json={"status": "stopped"}).json()
    assert done["status"] == "stopped" and done["finishedAt"]
    assert title(client.patch(url, headers=owner, json={"stage": 1})) == (409, "play_check_closed")
    again = client.post(f"{API}/children/{child}/play-check", headers=owner).json()  # a retry
    assert client.get(f"{API}/children/{child}/play-check", headers=owner).json()["id"] == again["id"]


# B206: two devices of one family at the same moment.
def together(*calls: Callable[[], Any]) -> list[Any]:
    with ThreadPoolExecutor(len(calls)) as pool:
        return [f.result(timeout=30) for f in [pool.submit(c) for c in calls]]


def test_tries_of_two_devices_at_the_same_moment_all_count(client: TestClient) -> None:
    """Two games of the same skill. The first batch did all its work but did not commit yet when the second arrives."""
    owner = parent(client)
    child = add_child(client, owner)
    send(client, owner, child, [a_try()])  # the levels are there
    done, go_on = threading.Event(), threading.Event()

    async def first() -> None:
        async with SessionLocal() as db:
            mine = select(FamilyMember.user_id).join(Child, Child.family_id == FamilyMember.family_id)
            user = await db.get(User, await db.scalar(mine.where(Child.id == uuid.UUID(child))))
            assert user is not None
            commit = db.commit

            async def later() -> None:
                await db.flush()
                done.set()
                await asyncio.to_thread(go_on.wait, 10)
                await commit()

            with patch.object(db, "commit", later):
                await scoring.save_tries(db, user, uuid.UUID(child), [TryIn.model_validate(a_try(game="scene"))])

    with ThreadPoolExecutor(2) as pool:
        running = pool.submit(client.portal.call, first)  # type: ignore[union-attr]
        assert done.wait(10)
        second = pool.submit(send, client, owner, child, [a_try()])
        with contextlib.suppress(TimeoutError):  # it waits for the first one
            second.result(timeout=1)
        go_on.set()
        running.result(timeout=10)
        assert second.result(timeout=10).json() == {"stored": 1}
    n, skills = stored(client, child)
    assert n == 3 and skills["attention"][1] == 3


def test_a_new_childs_first_levels_are_made_once(client: TestClient) -> None:
    """The first tries, the skill page and the choice of games of a new child, all at once: no error, nothing lost."""
    owner = parent(client)
    for _ in range(3):
        child = add_child(client, owner)
        url = f"{API}/children/{child}"
        answers = together(
            lambda: send(client, owner, child, [a_try()]),  # noqa: B023 (called in this round)
            lambda: client.get(f"{url}/skills", headers=owner),  # noqa: B023
            lambda: client.get(f"{url}/games", headers=owner),  # noqa: B023
            lambda: send(client, owner, child, [a_try()]),  # noqa: B023
        )
        assert [a.status_code for a in answers] == [200] * 4, [a.text for a in answers]
        assert stored(client, child)[1]["attention"][1] == 2
