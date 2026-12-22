# ruff: noqa: F811  (pytest fixtures as arguments)
"""B169: finishing the questionnaire answers with the rules' plan; the AI looks at it afterwards, in the worker. Its
choice becomes a new plan only while the first one is still the newest and nothing in it is done or paused."""

import uuid
from collections.abc import Awaitable, Callable
from functools import partial
from typing import Any

import pytest
from arq import create_pool
from arq.connections import RedisSettings
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app import worker
from app.core.db import SessionLocal
from app.core.db import engine as database
from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import User
from app.modules.assistant.ai import Ai, AiReply, FakeAi, OpenRouterAi
from app.modules.assistant.models import AiUsage
from app.modules.intake import service as intake
from app.modules.intake.repository import lock_round
from app.modules.intake.schemas import AnswersIn
from app.modules.plans import engine, refine
from app.modules.plans.models import Plan, PlanItem
from app.modules.therapists.form import rebuild_plan
from app.modules.today.models import PausedDay, TaskDone
from tests.at_once import during
from tests.test_assistant_chat import ai, client  # noqa: F401
from tests.test_assistant_research import library  # noqa: F401
from tests.test_children import API, add_child, parent
from tests.test_intake_bridge import plan_of
from tests.test_intake_questionnaire import NEW
from tests.test_intake_quick import SEED, quick, quick_answers
from tests.test_intake_rounds import finish
from tests.test_intake_save import health_consent, save
from tests.test_plan_ai import ANSWERS, ai_plan, choose  # noqa: F401
from tests.test_plan_create import approved_putty  # noqa: F401
from tests.test_therapist_form import PHYSIO, form, share
from tests.test_videos_register import run

REPLIES = ['{"entries": ["KB-HAND-01"]}', choose(("putty_squeeze", "KB-HAND-01"), games=(("trace", "KB-HAND-01"),))]


def family(client: TestClient) -> tuple[dict[str, str], str]:
    """A child whose questionnaire was just finished."""
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, ANSWERS).status_code == 200
    assert finish(client, owner, child).status_code == 200
    return owner, child


def refine_now(client: TestClient, child: str, with_ai: Ai) -> str:
    """The worker's job for the child's newest plan."""
    plan = plan_of(client, child)
    return client.portal.call(refine.refine, uuid.UUID(child), plan.id, with_ai)  # type: ignore[union-attr]


def jobs(client: TestClient) -> list[tuple[str, tuple[Any, ...]]]:
    """What waits for the worker."""

    async def queued() -> list[tuple[str, tuple[Any, ...]]]:
        pool = await create_pool(RedisSettings.from_dsn(settings.redis_url))
        try:
            return [(j.function, j.args) for j in await pool.queued_jobs()]
        finally:
            await pool.aclose()

    return client.portal.call(queued)  # type: ignore[union-attr]


def plans(client: TestClient, child: str) -> int:
    count = select(func.count()).select_from(Plan).where(Plan.child_id == uuid.UUID(child))
    return int(run(client, lambda db: db.scalar(count)))


class BusyAi(FakeAi):
    """Something happens in the family while the AI is thinking."""

    def __init__(self, meanwhile: Callable[[], Awaitable[None]]) -> None:
        super().__init__(replies=list(REPLIES))
        self.meanwhile = meanwhile

    async def chat(self, messages: list[dict[str, str]]) -> AiReply:
        if len(self.sent) == 1:  # the second call
            await self.meanwhile()
        return await super().chat(messages)


def test_the_request_does_not_ask_the_ai_and_leaves_a_job(
    ai_plan: None, client: TestClient, ai: FakeAi, approved_putty: None
) -> None:
    _, child = family(client)
    plan = plan_of(client, child)
    assert ai.sent == [] and plan.engine_version == engine.ENGINE_VERSION
    assert jobs(client) == [("refine_plan", (child, str(plan.id)))]


def test_with_the_ai_off_there_is_no_job(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def never(*_: Any) -> None:
        raise AssertionError("queued")

    monkeypatch.setattr(refine, "enqueue", never)
    family(client)


def test_the_job_is_left_only_once_the_plan_is_saved(
    ai_plan: None, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[bool] = []

    async def look(_: uuid.UUID, plan_id: uuid.UUID) -> None:
        async with SessionLocal() as db:  # another connection: it sees only what is committed
            seen.append(await db.get(Plan, plan_id) is not None)

    monkeypatch.setattr(refine, "enqueue", look)
    family(client)
    assert seen == [True]


def test_without_redis_the_parent_still_gets_the_plan(
    ai_plan: None, client: TestClient, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    monkeypatch.setattr(settings, "redis_url", "redis://localhost:1/0")  # nobody answers there
    _, child = family(client)
    assert plans(client, child) == 1
    assert "refine_plan not queued" in caplog.text


def test_the_ai_choice_becomes_a_new_plan(ai_plan: None, client: TestClient, ai: FakeAi, approved_putty: None) -> None:
    owner, child = family(client)
    first = plan_of(client, child)
    ai.replies = list(REPLIES)
    assert refine_now(client, child, ai).startswith("saved plan")
    new = plan_of(client, child)
    assert new.id != first.id and new.round_id == first.round_id and new.quick is None
    assert new.engine_version == engine.ENGINE_VERSION + "+ai"
    assert plans(client, child) == 2
    assert client.get(f"{API}/children/{child}/plan", headers=owner).json()["id"] == str(new.id)
    # Pressing the last button again now changes nothing: the round has its plan.
    assert finish(client, owner, child).status_code == 200 and plans(client, child) == 2
    # The same job a second time (the worker restarted): its plan is no longer the newest.
    again = client.portal.call(refine.refine, uuid.UUID(child), first.id, ai)  # type: ignore[union-attr]
    assert again.startswith("skipped") and plans(client, child) == 2


def test_a_quick_plan_stays_quick(
    ai_plan: None, client: TestClient, ai: FakeAi, approved_putty: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "intake_questionnaire", NEW)
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, quick_answers(SEED)).status_code == 200
    assert quick(client, owner, child).status_code == 200
    ai.replies = list(REPLIES)
    assert refine_now(client, child, ai).startswith("saved plan")
    assert plan_of(client, child).quick is True and plan_of(client, child).engine_version.endswith("+ai")
    assert quick(client, owner, child).status_code == 200 and plans(client, child) == 2  # a retry adds nothing


def test_the_worker_runs_the_job_with_a_shorter_wait(
    ai_plan: None, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _, child = family(client)
    job = partial(worker.refine_plan, {}, child, str(plan_of(client, child).id))
    result = client.portal.call(job)  # type: ignore[union-attr]
    assert result == "kept the rules' plan: no usable AI choice"  # the pretend AI answers with a sentence
    assert worker.refine_plan in worker.WorkerSettings.functions
    waits: list[int] = []

    def slow_ai(timeout: int) -> Ai:
        waits.append(timeout)
        return DeadAi()

    monkeypatch.setattr(worker, "make_ai", slow_ai)
    client.portal.call(job)  # type: ignore[union-attr]
    assert waits == [30]
    assert OpenRouterAi().timeout == 60  # the assistant's chat waits as long as before


class DeadAi:
    async def chat(self, messages: list[dict[str, str]]) -> AiReply:
        raise AppError(503, "ai_unavailable")


def test_a_failed_ai_leaves_the_rules_plan(ai_plan: None, client: TestClient, approved_putty: None) -> None:
    _, child = family(client)
    first = plan_of(client, child)
    assert refine_now(client, child, DeadAi()).startswith("kept the rules' plan")
    assert plan_of(client, child).id == first.id and plans(client, child) == 1


def test_a_started_plan_is_left_alone(ai_plan: None, client: TestClient, ai: FakeAi, approved_putty: None) -> None:
    owner, child = family(client)
    done = client.post(f"{API}/children/{child}/done", headers=owner, json={"day": 0, "exerciseId": "putty_squeeze"})
    assert done.status_code == 201, done.text
    assert refine_now(client, child, ai).startswith("skipped") and ai.sent == []  # not even asked
    owner, child = family(client)
    assert client.post(f"{API}/children/{child}/pause", headers=owner).status_code == 204
    assert refine_now(client, child, ai).startswith("skipped") and plans(client, child) == 1


@pytest.mark.parametrize("what", ["done", "paused", "newer plan"])
def test_the_family_moves_on_while_the_ai_thinks(
    what: str, ai_plan: None, client: TestClient, approved_putty: None
) -> None:
    _, child = family(client)
    first = plan_of(client, child)
    open_connections: list[int] = []

    async def meanwhile() -> None:
        open_connections.append(database.pool.checkedout())  # type: ignore[attr-defined]
        async with SessionLocal() as db:
            if what == "done":
                item = await db.scalar(select(PlanItem.id).where(PlanItem.plan_id == first.id).limit(1))
                db.add(TaskDone(child_id=first.child_id, plan_item_id=item, done_on=first.start_date))
            elif what == "paused":
                db.add(PausedDay(plan_id=first.id, paused_on=first.start_date))
            else:
                await rebuild_plan(db, first.child_id)  # a therapist saved the form
            await db.commit()

    assert refine_now(client, child, BusyAi(meanwhile)) == "skipped: started, replaced or gone meanwhile"
    assert open_connections == [0]  # no database transaction waits for the AI
    assert plans(client, child) == (2 if what == "newer plan" else 1)
    assert plan_of(client, child).engine_version == engine.ENGINE_VERSION
    used = select(func.count()).select_from(AiUsage)
    assert run(client, lambda db: db.scalar(used)) > 0  # the AI's cost counts all the same


# ---------------------------------------------------------------- B220: an answer saved while a plan is being made


def quick_family(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> tuple[dict[str, str], str, Callable[[Any], Awaitable[None]]]:
    """The owner, a child with a quick plan that has exercises, and the parent's next answer, not committed yet: the
    child lost a skill (C12), so the rules allow no exercise until a therapist has looked (product rule 2)."""
    monkeypatch.setattr(settings, "intake_questionnaire", NEW)
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, quick_answers(SEED)).status_code == 200
    assert quick(client, owner, child).status_code == 200
    assert plan_of(client, child).exercises_allowed is True
    me = uuid.UUID(client.get(f"{API}/me", headers=owner).json()["id"])

    async def lost_a_skill(db: Any) -> None:
        r = await lock_round(db, uuid.UUID(child), 1)
        assert r is not None
        await intake._store(db, r.id, {"C12": "yes"}, {"C12": True}, me)

    return owner, child, lost_a_skill


def the_answer_counts(client: TestClient, owner: dict[str, str], child: str) -> None:
    """The parent presses the last button again: no exercise is left."""
    assert quick(client, owner, child).status_code == 200
    plan = client.get(f"{API}/children/{child}/plan", headers=owner).json()
    assert plan["exercisesAllowed"] is False and not any(d["exercises"] for d in plan["days"])


def test_an_answer_being_saved_while_the_worker_saves_its_plan_counts(
    ai_plan: None, client: TestClient, ai: FakeAi, approved_putty: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, child, lost_a_skill = quick_family(client, monkeypatch)
    ai.replies = list(REPLIES)
    during(client, lost_a_skill, lambda: refine_now(client, child, ai))
    the_answer_counts(client, owner, child)


def test_an_answer_that_waited_for_the_workers_plan_counts(
    ai_plan: None, client: TestClient, ai: FakeAi, approved_putty: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The request began before the worker's plan and saved after it: the answer is newer than the plan."""
    owner, child, _ = quick_family(client, monkeypatch)
    me = uuid.UUID(client.get(f"{API}/me", headers=owner).json()["id"])
    plan_id = plan_of(client, child).id
    ai.replies = list(REPLIES)

    async def saved_after_the_worker() -> str:
        async with SessionLocal() as db:
            user = await db.get(User, me)  # the transaction of the request begins
            assert user is not None
            happened = await refine.refine(uuid.UUID(child), plan_id, ai)
            await intake.save_answers(db, user, uuid.UUID(child), 1, AnswersIn(answers={"C12": "yes"}))
            return happened

    assert client.portal.call(saved_after_the_worker).startswith("saved plan")  # type: ignore[union-attr]
    the_answer_counts(client, owner, child)


def test_an_answer_being_saved_while_a_therapist_saves_the_form_counts(
    client: TestClient, approved_putty: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, child, lost_a_skill = quick_family(client, monkeypatch)
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    goals = {"T7": {"goals": ["hands"], "own": []}}
    saved = during(client, lost_a_skill, lambda: form(client, therapist, child, goals))
    assert saved.json()["planRebuilt"] is True
    the_answer_counts(client, owner, child)
