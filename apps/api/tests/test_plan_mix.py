"""B239: once the child's levels are known, the coming days mix areas to practise with areas that go well. The server
gives exactly the website's days (mix_cases.json); today, the days before and their done marks stay."""

import json
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from app.modules.plans import mix
from app.modules.plans.engine import GOAL_GAMES
from app.modules.plans.models import ItemKind, Plan, PlanItem
from app.modules.play import skill
from tests.test_children import API
from tests.test_plan_read import family_with_plan, move_start
from tests.test_play_levels import pick
from tests.test_play_tries import a_try, send
from tests.test_therapist_form import PHYSIO, form, share
from tests.test_today_game_done import game_done, games_of
from tests.test_videos_register import run

CASES = json.loads((Path(__file__).parent / "mix_cases.json").read_text("utf-8"))


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def test_the_cases_are_the_websites() -> None:
    web = Path(__file__).parents[2] / "web/src/content/backend/mix_cases.json"
    if not web.exists():
        pytest.skip("website files not present")
    assert json.loads(web.read_text("utf-8")) == CASES, "copy the website's file"


def test_the_same_days_as_the_website() -> None:
    assert {a: list(g) for a, g in mix.AREA_GAMES.items()} == CASES["area_games"]
    for c in CASES["mix"]:
        got = mix.mix_days(c["days"], c["from"], c["goal_games"], c["levels"], c["only_goals"])
        assert got == c["out"], (c["goal_games"], c["levels"])
    for c in CASES["known"]:
        skills = {a: (float(i - 3), c["n"] + i % 3, c["aim"]) for i, a in enumerate(skill.AREAS)}
        assert mix.known_levels(skills) == c["out"]


Rows = list[tuple[uuid.UUID, int, str]]


def rows(client: TestClient, child: str) -> Rows:
    """The games of the current plan: the row's id, the day, the game."""

    async def go(db: Any) -> Any:
        newest = select(Plan.id).where(Plan.child_id == uuid.UUID(child)).order_by(Plan.created_at.desc()).limit(1)
        query = select(PlanItem.id, PlanItem.day, PlanItem.ref).where(
            PlanItem.plan_id == newest.scalar_subquery(), PlanItem.kind == ItemKind.game
        )
        return [tuple(r) for r in await db.execute(query.order_by(PlanItem.day, PlanItem.position))]

    return run(client, go)  # type: ignore[no-any-return]


# The games these tests play, and what their areas then are.
PLAYED = {"memory": "card_pairs", "literacy": "listen_pick", "numeracy": "count", "attention": "odd_one_out"}


def play(client: TestClient, who: dict[str, str], child: str, **right: bool) -> None:
    """Six answers in each of these areas, all right or all wrong."""
    batch = [
        a_try(game=PLAYED[area], level=0, tier=2, step=1, outcome="correct" if ok else "wrong")
        for area, ok in right.items()
        for _ in range(6)
    ]
    assert send(client, who, child, batch).json() == {"stored": len(batch)}


def share_of(rows: Rows, area: str, since: int) -> float:
    kinds = [kind for _, day, kind in rows if day >= since and skill.AREA_OF[kind] not in ("access",)]
    return sum(skill.AREA_OF[k] == area for k in kinds) / len(kinds)


def test_the_coming_days_follow_the_levels_and_today_stays(client: TestClient) -> None:
    owner, child = family_with_plan(client)
    move_start(client, child, 4)  # day 4 is today
    before = rows(client, child)
    ticked = game_done(client, owner, child, 4, 0)
    assert ticked.status_code == 201, ticked.text

    play(client, owner, child, memory=False, literacy=True)
    assert rows(client, child) == before  # two areas are too few to compare
    play(client, owner, child, numeracy=True)
    after = rows(client, child)
    assert [r[:2] for r in after] == [r[:2] for r in before]  # the same rows: only the game in them changes
    assert [r for r in after if r[1] <= 4] == [r for r in before if r[1] <= 4]
    assert after != before
    assert games_of(client, owner, child, 4)[0]["done"]["id"] == ticked.json()["id"]
    assert share_of(after, "memory", 5) >= 0.2  # the weakest

    # The same again changes nothing; when another area falls behind, the days that come change with it.
    assert send(client, owner, child, [a_try(accessEvent=True, outcome="skipped")]).status_code == 200
    assert rows(client, child) == after
    pick(client, owner, child, "memory", 9)
    later = rows(client, child)
    assert [r for r in later if r[1] <= 4] == [r for r in before if r[1] <= 4]
    assert later != after


def test_a_new_plan_is_mixed_from_its_first_day_and_keeps_to_a_therapists_goals(client: TestClient) -> None:
    owner, child = family_with_plan(client)
    play(client, owner, child, memory=False, literacy=True, numeracy=True, attention=True)
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)

    # The movement level makes a new plan; its goals are still the parent's.
    assert form(client, therapist, child, {"T2": 2}).status_code == 200
    games = rows(client, child)
    areas = {skill.AREA_OF[kind] for _, _, kind in games}
    assert {"memory", "literacy", "numeracy", "attention"} <= areas
    assert share_of(games, "memory", 0) > 0

    # The therapist's own goals: only the games of these goals, however the levels are.
    goals = {"goals": ["communicate", "play_others"], "own": []}
    assert form(client, therapist, child, {"T7": goals}).status_code == 200
    kinds = {kind for _, _, kind in rows(client, child)}
    assert kinds <= {*GOAL_GAMES["communicate"], *GOAL_GAMES["play_others"]}
    play(client, owner, child, memory=True, attention=False)
    assert {kind for _, _, kind in rows(client, child)} <= {*GOAL_GAMES["communicate"], *GOAL_GAMES["play_others"]}
