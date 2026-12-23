"""A2.7: finishing a round, and the 3-month repeat that starts with last time's answers."""

import asyncio
import contextlib
import threading
import uuid
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from functools import partial
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update

from app.core.db import SessionLocal
from app.main import app
from app.modules.children.repository import lock_child
from app.modules.intake.models import IntakeAnswer, IntakeRound
from app.modules.intake.repository import lock_round
from app.modules.intake.rules import QUESTIONS, Question, is_shown
from app.modules.plans.models import Plan
from tests.at_once import during
from tests.test_children import add_child, parent
from tests.test_intake_save import health_consent, save, saved
from tests.test_videos_register import title

API = "/api/v1"


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def sample(q: Question) -> Any:
    match q.kind:
        case "single":
            return q.options[0]  # type: ignore[index]
        case "multi":
            return [q.options[0]]  # type: ignore[index]
        case "ability":
            return 1
        case "date":
            return "2019-05-01"
    return "x"


def complete(with_health: bool) -> dict[str, Any]:
    """An answer for every required question, including follow-ups the sample answers open."""
    answers: dict[str, Any] = {}
    for q in QUESTIONS.values():  # parents come before their follow-ups in intake.json
        if q.required and (with_health or not q.health_step) and is_shown(q, answers):
            answers[q.id] = sample(q)
    return answers


def finish(client: TestClient, auth: dict[str, str], child: str, number: int = 1) -> Any:
    return client.post(f"{API}/children/{child}/intake/{number}/finish", headers=auth)


def next_round(client: TestClient, auth: dict[str, str], child: str) -> Any:
    return client.post(f"{API}/children/{child}/intake", headers=auth)


def three_months_pass(client: TestClient, child: str) -> None:
    async def run() -> None:
        async with SessionLocal() as db:
            await db.execute(
                update(IntakeRound)
                .where(IntakeRound.child_id == uuid.UUID(child))
                .values(completed_at=datetime.now(UTC) - timedelta(days=91))
            )
            await db.commit()

    client.portal.call(run)  # type: ignore[union-attr]


def test_cannot_finish_with_required_questions_open(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    answers = complete(with_health=False)
    del answers["P33"]
    save(client, owner, child, answers)
    r = finish(client, owner, child)
    assert (r.status_code, r.json()["title"], r.json()["missing"]) == (422, "round_incomplete", ["P33"])


def test_without_health_consent_the_health_sections_are_skipped(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    save(client, owner, child, complete(with_health=False))
    r = finish(client, owner, child)
    assert r.status_code == 200
    assert r.json()["completedAt"]


def test_with_health_consent_health_questions_and_their_follow_ups_count(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    answers = complete(with_health=True) | {"P15": "yes"}  # "yes" opens the follow-up P15_part
    answers.pop("P15_part", None)
    save(client, owner, child, answers)
    r = finish(client, owner, child)
    assert (r.status_code, r.json()["missing"]) == (422, ["P15_part"])
    save(client, owner, child, {"P15_part": ["legs"]})
    assert finish(client, owner, child).status_code == 200


def test_not_sure_counts_as_an_answer(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    save(client, owner, child, complete(with_health=False) | {"P4": None, "P33": None})
    assert finish(client, owner, child).status_code == 200


def plan_ids(client: TestClient, child: str) -> list[uuid.UUID]:
    async def run() -> list[uuid.UUID]:
        async with SessionLocal() as db:
            return list(await db.scalars(select(Plan.id).where(Plan.child_id == uuid.UUID(child))))

    return client.portal.call(run)  # type: ignore[union-attr]


def test_finishing_again_gives_the_same_round_and_no_second_plan(client: TestClient) -> None:
    """B169: the answer got lost on the way to the phone, so the parent presses again."""
    owner = parent(client)
    child = add_child(client, owner)
    save(client, owner, child, complete(with_health=False))
    first = finish(client, owner, child)
    plans = plan_ids(client, child)
    again = finish(client, owner, child)
    assert (first.status_code, again.status_code) == (200, 200) and again.json() == first.json()
    assert len(plans) == 1 and plan_ids(client, child) == plans


def test_two_presses_at_once_make_one_plan(client: TestClient) -> None:
    """The phone gave up after 20 s and sends again while the server still works on the first one."""
    owner = parent(client)
    child = add_child(client, owner)
    save(client, owner, child, complete(with_health=False))
    with ThreadPoolExecutor(4) as pool:
        codes = list(pool.map(lambda _: finish(client, owner, child).status_code, range(4)))
    assert codes == [200] * 4 and len(plan_ids(client, child)) == 1


def test_a_finished_round_without_a_plan_cannot_be_finished_again(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    save(client, owner, child, complete(with_health=False))
    finish(client, owner, child)

    async def lose(*, quick: bool) -> None:
        async with SessionLocal() as db:
            if quick:  # a quick plan made earlier is not the round's plan
                await db.execute(update(Plan).where(Plan.child_id == uuid.UUID(child)).values(quick=True))
            else:
                await db.execute(delete(Plan).where(Plan.child_id == uuid.UUID(child)))
            await db.commit()

    for quick in (True, False):
        client.portal.call(partial(lose, quick=quick))  # type: ignore[union-attr]
        r = finish(client, owner, child)
        assert (r.status_code, r.json()["title"]) == (409, "round_finished")


def test_the_repeat_starts_with_last_answers_and_keeps_the_old_round(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    first = complete(with_health=True)
    save(client, owner, child, first)
    finish(client, owner, child)

    r = next_round(client, owner, child)
    assert (r.status_code, r.json()["title"]) == (409, "too_early")  # not 3 months yet

    three_months_pass(client, child)
    r = next_round(client, owner, child)
    assert (r.status_code, r.json()["number"]) == (201, 2)
    assert r.json()["answers"] == first  # filled in with last time's answers, health ones too (decrypted)

    save(client, owner, child, {"P18": 2}, number=2)  # the parent updates one answer
    assert saved(client, owner, child, number=1)["P18"] == 1  # round 1 is untouched
    assert saved(client, owner, child, number=2)["P18"] == 2
    rounds = client.get(f"{API}/children/{child}/intake", headers=owner).json()
    assert [(x["number"], bool(x["completedAt"])) for x in rounds] == [(1, True), (2, False)]


def test_health_answers_are_not_carried_over_after_the_consent_is_taken_back(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    save(client, owner, child, complete(with_health=True))
    finish(client, owner, child)
    client.put(f"{API}/children/{child}/consents/health", headers=owner, json={"granted": False})
    three_months_pass(client, child)
    answers = next_round(client, owner, child).json()["answers"]
    assert not any(QUESTIONS[q].health for q in answers)
    assert answers == complete(with_health=False)


def test_one_open_round_at_a_time(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    assert next_round(client, owner, child).json()["title"] == "no_first_round"
    save(client, owner, child, {"P1": "Ali"})
    r = next_round(client, owner, child)
    assert (r.status_code, r.json()["title"], r.json()["number"]) == (409, "round_open", 1)


def test_an_answer_sent_while_the_round_is_being_finished_is_refused(client: TestClient) -> None:
    """Two phones: the plan is made from the answers at the finish, so a later answer must not look saved (B199)."""
    owner = parent(client)
    child = add_child(client, owner)
    assert save(client, owner, child, {"P18": 2}).status_code == 200
    locked, go_on = threading.Event(), threading.Event()

    async def finishing() -> None:
        async with SessionLocal() as db:
            r = await lock_round(db, uuid.UUID(child), 1)
            assert r is not None
            r.completed_at = datetime.now(UTC)
            await db.flush()
            locked.set()
            await asyncio.to_thread(go_on.wait, 10)
            await db.commit()

    with ThreadPoolExecutor(2) as pool:
        first = pool.submit(client.portal.call, finishing)  # type: ignore[union-attr]
        assert locked.wait(10)
        second = pool.submit(save, client, owner, child, {"P18": 0})
        with contextlib.suppress(TimeoutError):  # it waits for the finish; without the lock it would be saved here
            second.result(timeout=1)
        go_on.set()
        first.result(timeout=10)
        assert title(second.result(timeout=10)) == (409, "round_finished")
    assert saved(client, owner, child) == {"P18": 2}


# ---------------------------------------------------------------- B194


def test_two_first_answers_at_once_are_both_saved(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)

    async def first_answer(db: Any) -> None:
        await lock_child(db, uuid.UUID(child))
        r = IntakeRound(child_id=uuid.UUID(child), number=1, questionnaire="p41")
        db.add(r)
        await db.flush()
        db.add(IntakeAnswer(round_id=r.id, question_id="P1", value="Ali"))

    second = during(client, first_answer, lambda: save(client, owner, child, {"P18": 2}))
    assert second.status_code == 200, second.text
    assert saved(client, owner, child) == {"P1": "Ali", "P18": 2}


def test_two_presses_on_a_new_round_at_once_start_one(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    save(client, owner, child, complete(with_health=False))
    finish(client, owner, child)
    three_months_pass(client, child)

    async def first_press(db: Any) -> None:
        await lock_child(db, uuid.UUID(child))
        db.add(IntakeRound(child_id=uuid.UUID(child), number=2, questionnaire="p41"))

    second = during(client, first_press, lambda: next_round(client, owner, child))
    assert title(second) == (409, "round_open")


@pytest.mark.parametrize("number", [0, -1, 2, 2**31, 10**30])
def test_a_round_number_that_does_not_exist_is_404(number: int, client: TestClient) -> None:
    """B225: a huge number gave a 500."""
    owner = parent(client)
    url = f"{API}/children/{add_child(client, owner)}/intake/{number}"
    answers: dict[str, Any] = {"answers": {}}
    assert client.get(url, headers=owner).status_code == 404
    assert client.put(url, headers=owner, json=answers).status_code == 404
    assert client.post(f"{url}/finish", headers=owner).status_code == 404
    assert client.get(f"{url}/voice", headers=owner).status_code == 404
