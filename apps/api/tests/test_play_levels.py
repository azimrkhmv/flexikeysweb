"""B239: how hard an area's games are, 1 to 10. FlexiKeys finds the level from the child's answers; a parent or a
therapist moves it by hand, and the games go on adjusting from there."""

import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.play import skill
from tests.test_admin_changes import audit_for
from tests.test_billing_plan import on_free
from tests.test_children import API, add_child, parent
from tests.test_play_progress import areas
from tests.test_play_tries import a_try, send
from tests.test_therapists import new_phone, shared_child, sign_in
from tests.test_videos_register import title


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def pick(client: TestClient, who: dict[str, str], child: str, area: str, level: int | None, by: str = "") -> Any:
    return client.put(f"{API}{by}/children/{child}/levels/{area}", headers=who, json={"level": level})


def aim(client: TestClient, who: dict[str, str], child: str, area: str) -> float | None:
    got = client.get(f"{API}/children/{child}/skills", headers=who).json()
    return next(s["aim"] for s in got if s["area"] == area)  # type: ignore[no-any-return]


def test_a_parent_moves_a_level_and_the_answers_go_on_from_there(client: TestClient) -> None:
    owner = parent(client)  # a new family is on Pro for the first 14 days (B216)
    child = add_child(client, owner)
    before = areas(client.get(f"{API}/children/{child}/progress", headers=owner))["memory"]
    assert (before["gameLevel"], before["foundLevel"], before["setBy"]) == (2, 2, None)  # no answers yet: the middle

    got = areas(pick(client, owner, child, "memory", 6))
    assert (got["memory"]["gameLevel"], got["memory"]["foundLevel"], got["memory"]["setBy"]) == (6, 2, "parent")
    assert got["attention"] == areas(client.get(f"{API}/children/{child}/progress", headers=owner))["attention"]
    assert aim(client, owner, child, "memory") == pytest.approx(skill.level_theta(6))
    assert aim(client, owner, child, "attention") is None

    # Right answers lift the picked level and, apart from it, what the answers alone say.
    tier, step = skill.step_for(skill.level_theta(6))
    hard = {"game": "card_pairs", "level": 0, "tier": tier, "step": step}
    send(client, owner, child, [a_try(**hard) for _ in range(5)])
    up = areas(client.get(f"{API}/children/{child}/progress", headers=owner))["memory"]
    assert up["gameLevel"] == 7 and up["setBy"] == "parent"
    assert 2 < up["foundLevel"] <= up["gameLevel"]
    # A missed tap moves neither (rule 5).
    was = aim(client, owner, child, "memory")
    send(client, owner, child, [a_try(**hard, accessEvent=True, outcome="skipped")])
    assert aim(client, owner, child, "memory") == was

    # After 30 answers it is no longer "the parent's level", but the games do not jump.
    send(client, owner, child, [a_try(**hard, outcome="correct" if k % 4 else "wrong") for k in range(25)])
    later = areas(client.get(f"{API}/children/{child}/progress", headers=owner))["memory"]
    assert later["setBy"] is None and aim(client, owner, child, "memory") is not None

    # Back to automatic: the level the answers give.
    back = areas(pick(client, owner, child, "memory", None))["memory"]
    assert back["gameLevel"] == back["foundLevel"] and back["setBy"] is None
    assert aim(client, owner, child, "memory") is None


def test_the_level_of_the_progress_panel_stays_the_childs_own(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    send(client, owner, child, [a_try(game="find_same", level=0, tier=1, step=1) for _ in range(12)])
    was = areas(client.get(f"{API}/children/{child}/progress", headers=owner))["attention"]
    now = areas(pick(client, owner, child, "attention", 1))["attention"]
    assert now["gameLevel"] == 1 < now["foundLevel"]
    own = ("level", "best", "weeks", "now", "before", "topTier", "foundLevel")
    assert {k: now[k] for k in own} == {k: was[k] for k in own}


def test_a_therapists_level_stands_against_a_parents(client: TestClient) -> None:
    owner, child = shared_child(client)
    phone = new_phone()
    link = client.post(f"{API}/children/{child}/therapists", headers=owner, json={"phone": phone}).json()
    therapist, _ = sign_in(client, phone)
    assert title(pick(client, therapist, child, "literacy", 3, "/therapist")) == (404, "not_found")
    client.post(f"{API}/therapist/invites/{link['id']}/accept", headers=therapist)

    assert pick(client, owner, child, "literacy", 5).status_code == 200
    got = areas(pick(client, therapist, child, "literacy", 2, "/therapist"))["literacy"]
    assert (got["gameLevel"], got["setBy"]) == (2, "therapist") and "tries" in got
    assert title(pick(client, owner, child, "literacy", 4)) == (409, "level_by_therapist")
    assert title(pick(client, owner, child, "literacy", None)) == (409, "level_by_therapist")
    assert pick(client, owner, child, "numeracy", 4).status_code == 200  # another area is free
    logged = [data for a, _, data in audit_for(client, uuid.UUID(child)) if a == "therapist.level_set"]
    assert logged == [{"area": "literacy", "level": 2}]

    # Once the child's answers have taken over, the parent may move it again.
    send(client, owner, child, [a_try(game="listen_pick", level=0, tier=1, step=2) for _ in range(skill.SET_TRIES)])
    assert areas(pick(client, owner, child, "literacy", 4))["literacy"]["setBy"] == "parent"
    # The therapist's own address only (rule 6).
    assert title(pick(client, therapist, child, "literacy", 3)) == (404, "not_found")
    assert title(pick(client, parent(client), child, "literacy", 3)) == (404, "not_found")


def test_free_goes_up_to_level_3_and_nonsense_is_refused(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    pick(client, owner, child, "reasoning", 7)
    on_free(client, owner)
    now = areas(client.get(f"{API}/children/{child}/progress", headers=owner))["reasoning"]
    assert now["gameLevel"] == 3  # the family's games are Seed again
    assert areas(pick(client, owner, child, "reasoning", 3))["reasoning"]["gameLevel"] == 3
    assert title(pick(client, owner, child, "reasoning", 4)) == (403, "pro_only")
    assert title(pick(client, owner, child, "reasoning", 0)) == (422, "validation_error")
    assert title(pick(client, owner, child, "reasoning", 11)) == (422, "validation_error")
    assert title(pick(client, owner, child, "access", 2)) == (404, "not_found")  # a setting, not a skill
    assert title(pick(client, owner, child, "strength", 2)) == (422, "validation_error")
