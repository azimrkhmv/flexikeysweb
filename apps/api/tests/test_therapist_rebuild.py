"""A8.5: a therapist's change to restrictions, goals or exercises rebuilds the plan, and what they forbid never
appears in it."""

import uuid
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select

from app.core.db import SessionLocal
from app.main import app
from app.modules.accounts.models import Role, User
from app.modules.assistant.ai import FakeAi, get_ai
from app.modules.children.consent_settings import set_consent
from app.modules.children.models import ConsentKind
from app.modules.children.repository import consent_row, lock_child
from app.modules.children.schemas import ConsentChange
from app.modules.plans import engine, refine
from app.modules.plans.repository import newest_plan
from app.modules.therapists import form as therapist_form
from app.modules.therapists.form import rebuild_plan
from app.modules.videos.models import Video
from tests.at_once import during
from tests.test_admin_changes import audit_for, make
from tests.test_assistant_research import library  # noqa: F401
from tests.test_children import API, add_child, parent
from tests.test_intake_bridge import plan_of
from tests.test_intake_rounds import complete, finish
from tests.test_intake_save import health_consent, save
from tests.test_plan_ai import ai_plan, choose  # noqa: F401
from tests.test_plan_refine import BusyAi, jobs, plans, refine_now
from tests.test_storage import bucket  # noqa: F401 (makes the test bucket)
from tests.test_therapist_form import PHYSIO, form, share
from tests.test_videos_register import run, title
from tests.test_videos_review import decide, new_video

SIT = ["tummy_time_reach", "look_left_right", "sit_reach_sides"]  # prone, neck flexion, nothing to avoid


@pytest.fixture
def client(bucket: None) -> Iterator[TestClient]:  # noqa: F811
    with TestClient(app) as c:
        _, physio, _ = make(c, Role.physio)
        for exercise in SIT:
            assert decide(c, physio, new_video(c, exercise, "uz"), "approved").status_code == 200
        yield c

        async def forget(db: Any) -> None:  # other tests expect only their own approved videos
            await db.execute(delete(Video).where(Video.exercise_id.in_(SIT)))
            await db.commit()

        run(c, forget)


def exercises(client: TestClient, who: dict[str, str], child: str) -> set[str]:
    plan = client.get(f"{API}/children/{child}/plan", headers=who).json()
    return {e["exerciseId"] for day in plan["days"] for e in day["exercises"]}


def test_a_restriction_or_an_exclusion_never_appears_in_the_new_plan(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    answers: dict[str, Any] = complete(with_health=True) | {"P14": ["nothing"], "P33": ["sit"]}
    assert save(client, owner, child, answers).status_code == 200
    assert finish(client, owner, child).status_code == 200
    assert exercises(client, owner, child) == set(SIT)

    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    first = client.get(f"{API}/children/{child}/plan", headers=owner).json()["id"]
    saved = form(client, therapist, child, {"T6": {"items": ["prone"], "text": ""}})
    assert saved.json()["planRebuilt"] is True
    assert client.get(f"{API}/children/{child}/plan", headers=owner).json()["id"] != first
    assert exercises(client, owner, child) == {"look_left_right", "sit_reach_sides"}

    form(client, therapist, child, {"T8": {"exclude": ["look_left_right"]}})
    assert exercises(client, owner, child) == {"sit_reach_sides"}

    # A message changes nothing in the plan.
    before = client.get(f"{API}/children/{child}/plan", headers=owner).json()["id"]
    assert form(client, therapist, child, {"T11": "Well done"}).json()["planRebuilt"] is False
    assert client.get(f"{API}/children/{child}/plan", headers=owner).json()["id"] == before


def test_no_plan_yet_means_nothing_to_rebuild(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    saved = form(client, therapist, child, {"T6": {"items": ["prone"], "text": ""}})
    assert saved.status_code == 200 and saved.json()["planRebuilt"] is False
    answers: dict[str, Any] = complete(with_health=True) | {"P14": ["nothing"], "P33": ["sit"]}
    save(client, owner, child, answers)
    assert finish(client, owner, child).status_code == 200  # the first plan already follows the therapist
    assert exercises(client, owner, child) == {"look_left_right", "sit_reach_sides"}


def test_a_deleted_therapists_restriction_stays(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    save(client, owner, child, complete(with_health=True) | {"P14": ["nothing"], "P33": ["sit"]})
    finish(client, owner, child)
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    form(client, therapist, child, {"T6": {"items": ["prone"], "text": ""}})
    me = client.get(f"{API}/me", headers=therapist).json()["id"]

    async def delete_account(db: Any) -> None:
        await db.delete(await db.get(User, uuid.UUID(me)))
        await db.commit()

    run(client, delete_account)

    async def new_plan(db: Any) -> None:  # any later plan, for example after the next question round
        assert await rebuild_plan(db, uuid.UUID(child))
        await db.commit()

    run(client, new_plan)
    assert "tummy_time_reach" not in exercises(client, owner, child)  # its "no lying on the stomach" still holds
    used = client.get(f"{API}/children/{child}/answers-in-use", headers=owner).json()
    assert "prone" in used["answers"]["P14"] and used["updatedBy"]["P14"]["therapistName"] is None


# ---------------------------------------------------------------- B176: the form does not wait for the AI

PRONE: dict[str, Any] = {"T6": {"items": ["prone"], "text": ""}}  # rules out tummy_time_reach


def family(client: TestClient, finished: bool = True) -> tuple[dict[str, str], str, dict[str, str]]:
    """The owner, a child whose questions are answered, and its therapist with a profile."""
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    answers: dict[str, Any] = complete(with_health=True) | {"P14": ["nothing"], "P33": ["sit"]}
    assert save(client, owner, child, answers).status_code == 200
    if finished:
        assert finish(client, owner, child).status_code == 200
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    return owner, child, therapist


def user_id(client: TestClient, who: dict[str, str]) -> uuid.UUID:
    return uuid.UUID(client.get(f"{API}/me", headers=who).json()["id"])


def test_the_form_leaves_the_ai_to_the_worker_and_the_restriction_holds(
    ai_plan: None,  # noqa: F811
    client: TestClient,
) -> None:
    owner, child, therapist = family(client)
    ai = FakeAi()
    app.dependency_overrides[get_ai] = lambda: ai
    try:
        saved = form(client, therapist, child, PRONE)
    finally:
        app.dependency_overrides.pop(get_ai)
    assert saved.json()["planRebuilt"] is True and ai.sent == []
    plan = plan_of(client, child)
    assert plan.engine_version == engine.ENGINE_VERSION and plans(client, child) == 2
    assert ("refine_plan", (child, str(plan.id))) in jobs(client)

    picks = (("tummy_time_reach", "KB-HAND-01"), ("sit_reach_sides", "KB-HAND-01"))
    ai.replies = ['{"entries": ["KB-HAND-01"]}', choose(*picks)]
    assert refine_now(client, child, ai).startswith("saved plan")
    assert plan_of(client, child).engine_version == engine.ENGINE_VERSION + "+ai"
    assert exercises(client, owner, child) == {"sit_reach_sides"}  # the AI's forbidden pick is not in it


def test_with_the_ai_off_the_form_leaves_no_job(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def never(*_: Any) -> None:
        raise AssertionError("queued")

    monkeypatch.setattr(refine, "enqueue", never)
    _, child, therapist = family(client)
    assert form(client, therapist, child, PRONE).json()["planRebuilt"] is True


def test_the_same_form_again_makes_no_new_plan(client: TestClient) -> None:
    owner, child, therapist = family(client)
    both = PRONE | {"T7": {"goals": ["sit"], "own": []}}
    first, again = form(client, therapist, child, both), form(client, therapist, child, both)
    assert (first.json()["planRebuilt"], again.json()["planRebuilt"]) == (True, False)
    assert first.json()["answers"] == again.json()["answers"] and plans(client, child) == 2
    # Of two answers only the changed one is saved, and the new plan and the answer both have its new value.
    changed = form(client, therapist, child, both | {"T6": {"items": ["neck_flexion"], "text": ""}}).json()
    assert changed["planRebuilt"] is True and changed["answers"]["T6"]["items"] == ["neck_flexion"]
    assert exercises(client, owner, child) == {"tummy_time_reach", "sit_reach_sides"}
    assert form(client, therapist, child, {"T8": None}).json()["planRebuilt"] is False  # there was nothing to remove
    logged = [data["questions"] for a, _, data in audit_for(client, uuid.UUID(child)) if a == "therapist.form_saved"]
    assert logged == [["T6", "T7"], ["T6"]]


def test_the_same_form_twice_at_the_same_moment_makes_one_plan(client: TestClient) -> None:
    _, child, therapist = family(client)
    therapist_id = user_id(client, therapist)

    async def first(db: Any) -> None:
        await lock_child(db, uuid.UUID(child))
        await therapist_form._store(db, uuid.UUID(child), therapist_id, PRONE)
        await rebuild_plan(db, uuid.UUID(child))

    second = during(client, first, lambda: form(client, therapist, child, PRONE))
    assert (second.status_code, second.json()["planRebuilt"]) == (200, False)
    assert plans(client, child) == 2


def test_questions_finished_while_the_therapist_saves_follow_the_therapist(client: TestClient) -> None:
    owner, child, therapist = family(client, finished=False)
    therapist_id = user_id(client, therapist)

    async def saving(db: Any) -> None:
        await lock_child(db, uuid.UUID(child))
        await therapist_form._store(db, uuid.UUID(child), therapist_id, PRONE)

    assert during(client, saving, lambda: finish(client, owner, child)).status_code == 200
    assert exercises(client, owner, child) == {"look_left_right", "sit_reach_sides"}


def test_a_health_answer_saved_while_the_consent_is_taken_back_is_refused(client: TestClient) -> None:
    _, child, therapist = family(client)

    async def taken_back(db: Any) -> None:
        await lock_child(db, uuid.UUID(child))
        row = await consent_row(db, uuid.UUID(child), ConsentKind.health)
        assert row is not None
        row.granted = False

    refused = during(client, taken_back, lambda: form(client, therapist, child, PRONE))
    assert title(refused) == (403, "child_consent_required")


def test_a_plan_that_had_to_wait_is_still_the_newest(client: TestClient) -> None:
    """The time of a transaction is its start. A change that began before the worker's new plan, and waited for it, must
    not get the older time: the family would keep the plan without the change (product rule 2)."""
    owner, child, _ = family(client)
    child_id, owner_id = uuid.UUID(child), user_id(client, owner)
    assert exercises(client, owner, child) == set(SIT)

    async def worker_saves_a_plan() -> None:
        async with SessionLocal() as db:
            await rebuild_plan(db, child_id)
            await db.commit()

    async def waited_with_a_plan() -> uuid.UUID:
        async with SessionLocal() as db:
            await db.scalar(select(func.now()))
            await worker_saves_a_plan()
            workers = await newest_plan(db, child_id)
            await rebuild_plan(db, child_id)
            mine = await newest_plan(db, child_id)
            await db.commit()
            assert workers is not None and mine is not None and mine.id != workers.id
            return mine.id

    async def waited_to_take_the_consent_back() -> None:
        async with SessionLocal() as db:
            user = await db.get(User, owner_id)
            assert user is not None
            await worker_saves_a_plan()
            await set_consent(db, user, child_id, ConsentKind.health, ConsentChange(granted=False))

    last = client.portal.call(waited_with_a_plan)  # type: ignore[union-attr]
    assert plan_of(client, child).id == last and plans(client, child) == 3
    client.portal.call(waited_to_take_the_consent_back)  # type: ignore[union-attr]
    assert plan_of(client, child).exercises_allowed is False and exercises(client, owner, child) == set()


def test_the_consent_taken_back_while_the_ai_thinks_leaves_games_only(
    ai_plan: None,  # noqa: F811
    client: TestClient,
) -> None:
    owner, child, _ = family(client)
    owner_id = user_id(client, owner)

    async def taken_back() -> None:
        async with SessionLocal() as db:
            user = await db.get(User, owner_id)
            assert user is not None
            await set_consent(db, user, uuid.UUID(child), ConsentKind.health, ConsentChange(granted=False))

    assert refine_now(client, child, BusyAi(taken_back)).startswith("skipped")
    assert plan_of(client, child).exercises_allowed is False and exercises(client, owner, child) == set()
