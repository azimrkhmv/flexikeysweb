"""B186: taking the health consent back stops every use of the health answers at once: the plan has games only, the AI
is not told the condition, the therapist does not see the answers. The stored answers are deleted (Bekzod, 20 Dec 2026).
Given again, the parent answers again at once, and only then the plan has exercises again (product rule 2)."""

import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.crypto import encrypt_json
from app.core.db import SessionLocal
from app.main import app
from app.modules.assistant.ai import FakeAi, get_ai
from app.modules.children.models import ConsentKind
from app.modules.children.repository import consent_row
from app.modules.intake import service as intake
from app.modules.intake.models import IntakeAnswer, IntakeRound
from app.modules.intake.questionnaire import QUESTIONS
from app.modules.privacy.models import StorageCleanup
from tests.test_children import API, add_child, parent
from tests.test_intake_bridge import client, finished, plan_of  # noqa: F401
from tests.test_intake_questionnaire import CP_WALKING, complete
from tests.test_intake_quick import quick, quick_answers
from tests.test_intake_rounds import finish
from tests.test_intake_save import health_consent, save, saved
from tests.test_plan_create import approved_putty  # noqa: F401
from tests.test_therapist_form import PHYSIO, form, share
from tests.test_videos_register import run, title

WELL = CP_WALKING | {
    "C12": "no",
    "B6": "no",
    "B8": "no",
    "CP3": "no",
    "J9": ["hold"],
}  # no red flag


def health(client: TestClient, owner: dict[str, str], child: str, granted: bool) -> None:  # noqa: F811
    r = client.put(f"{API}/children/{child}/consents/health", headers=owner, json={"granted": granted})
    assert r.status_code == 200, r.text


def exercises(client: TestClient, owner: dict[str, str], child: str) -> int:  # noqa: F811
    plan: Any = client.get(f"{API}/children/{child}/plan", headers=owner).json()
    return sum(len(d["exercises"]) for d in plan["days"])


def test_the_plan_has_games_only_until_the_health_answers_are_back(
    client: TestClient,  # noqa: F811
    approved_putty: None,  # noqa: F811
) -> None:
    owner, child = finished(client, WELL)
    assert exercises(client, owner, child) > 0
    health(client, owner, child, False)
    assert plan_of(client, child).exercises_allowed is False
    assert exercises(client, owner, child) == 0
    plan: Any = client.get(f"{API}/children/{child}/plan", headers=owner).json()
    assert any(d["games"] for d in plan["days"])  # the child still plays
    health(client, owner, child, True)  # the consent alone is not enough: nobody knows the red flags now
    assert plan_of(client, child).exercises_allowed is False
    assert exercises(client, owner, child) == 0
    assert finish(client, owner, child).json()["missing"]  # the round is open again and says what it needs
    assert (
        save(client, owner, child, {k: v for k, v in complete(WELL).items() if QUESTIONS[k]["health"]}).status_code
        == 200
    )
    assert finish(client, owner, child).status_code == 200
    assert plan_of(client, child).exercises_allowed is True
    assert exercises(client, owner, child) > 0


def rows(client: TestClient, child: str) -> dict[str, bool]:  # noqa: F811
    """Every stored answer of every round: the question, and whether it is encrypted."""

    async def go(db: Any) -> Any:
        query = select(IntakeAnswer.question_id, IntakeAnswer.secret).join(
            IntakeRound, IntakeRound.id == IntakeAnswer.round_id
        )
        return {q: s is not None for q, s in await db.execute(query.where(IntakeRound.child_id == uuid.UUID(child)))}

    return run(client, go)  # type: ignore[no-any-return]


def test_the_stored_health_answers_are_deleted(client: TestClient) -> None:  # noqa: F811
    owner, child = finished(client, WELL | {"E13": None})  # "Not sure" has no encrypted text, and goes too
    before = rows(client, child)
    assert any(before.values()) and "E13" in before
    health(client, owner, child, False)
    after = rows(client, child)
    assert not [q for q in after if QUESTIONS[q]["health"]] and not any(after.values())
    assert after.keys() == {q for q in before if not QUESTIONS[q]["health"]}  # nothing else is lost
    assert saved(client, owner, child)["J9"] == ["hold"]


def test_a_file_of_a_health_answer_goes_with_the_nightly_cleanup(client: TestClient) -> None:  # noqa: F811
    owner, child = finished(client, WELL)
    key = f"children/{child}/intake/{uuid.uuid4()}"

    async def add(db: Any) -> None:
        round_id = await db.scalar(select(IntakeRound.id).where(IntakeRound.child_id == uuid.UUID(child)))
        db.add(IntakeAnswer(round_id=round_id, question_id="B13", secret=encrypt_json([key])))
        await db.commit()

    async def waiting(db: Any) -> Any:
        return await db.scalar(select(StorageCleanup.id).where(StorageCleanup.prefix == key))

    run(client, add)
    assert run(client, waiting) is None
    health(client, owner, child, False)
    assert run(client, waiting) is not None


def test_a_therapist_cannot_bring_exercises_back_without_the_health_answers(
    client: TestClient,  # noqa: F811
    approved_putty: None,  # noqa: F811
) -> None:
    """Also a plan of the quick start: its round is open, so half of the health answers must not be enough."""
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, quick_answers(WELL)).status_code == 200
    assert quick(client, owner, child).status_code == 200
    assert exercises(client, owner, child) > 0
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    health(client, owner, child, False)
    health(client, owner, child, True)
    assert save(client, owner, child, {"B1": ["cp"], "B8": "no"}).status_code == 200  # nothing about seizures yet
    assert form(client, therapist, child, {"T7": {"goals": ["hands"], "own": []}}).status_code == 200
    assert plan_of(client, child).exercises_allowed is False
    assert exercises(client, owner, child) == 0


def test_an_answer_saved_while_the_consent_is_taken_back_is_not_kept(
    client: TestClient,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The save passed its first check, then the consent went: the second check refuses it."""
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    store = intake._store

    async def meanwhile(db: Any, *args: Any) -> None:
        async with SessionLocal() as other:
            row = await consent_row(other, uuid.UUID(child), ConsentKind.health)
            assert row is not None
            row.granted = False
            await other.commit()
        await store(db, *args)

    monkeypatch.setattr(intake, "_store", meanwhile)
    assert title(save(client, owner, child, {"B6": "controlled"})) == (403, "child_consent_required")
    assert rows(client, child) == {}


def test_the_ai_is_not_told_the_condition(client: TestClient) -> None:  # noqa: F811
    owner, child = finished(client, WELL)
    ai = FakeAi()
    app.dependency_overrides[get_ai] = lambda: ai
    try:
        for granted, told in ((True, True), (False, False)):
            if not granted:
                health(client, owner, child, False)
            r = client.post(
                f"{API}/children/{child}/assistant/messages", headers=owner, json={"text": "What now?", "lang": "en"}
            )
            assert r.status_code == 200, r.text
            instructions = ai.sent[-1][0]["content"]
            assert ("cerebral palsy" in instructions) is told
        assert "the child's condition: not known" in instructions
        assert "jumping" in instructions  # nothing is known now, so every careful restriction counts (product rule 2)
    finally:
        app.dependency_overrides.pop(get_ai)


def test_the_therapist_does_not_see_the_health_answers(client: TestClient) -> None:  # noqa: F811
    owner, child = finished(client, WELL)
    therapist = share(client, owner, child)
    client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    url = f"{API}/therapist/children/{child}/form"
    assert {"P10", "P12"} & client.get(url, headers=therapist).json()["parentAnswers"].keys()
    health(client, owner, child, False)
    after = client.get(url, headers=therapist).json()
    assert not {"P10", "P11", "P12"} & {q for q, v in after["parentAnswers"].items() if v is not None}
    in_use = client.get(f"{API}/children/{child}/answers-in-use", headers=owner).json()["answers"]
    assert not {"P9", "P12"} & {q for q, v in in_use.items() if v is not None}
