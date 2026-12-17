"""B186: taking the health consent back stops every use of the health answers at once: the plan has games only, the AI
is not told the condition, the therapist does not see the answers. Given again, the plan has exercises again."""

from typing import Any

from fastapi.testclient import TestClient

from app.main import app
from app.modules.assistant.ai import FakeAi, get_ai
from tests.test_children import API
from tests.test_intake_bridge import client, finished, plan_of  # noqa: F401
from tests.test_intake_questionnaire import CP_WALKING
from tests.test_plan_create import approved_putty  # noqa: F401
from tests.test_therapist_form import PHYSIO, share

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


def test_the_plan_has_games_only_until_the_consent_is_back(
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
    health(client, owner, child, True)
    assert plan_of(client, child).exercises_allowed is True
    assert exercises(client, owner, child) > 0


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
