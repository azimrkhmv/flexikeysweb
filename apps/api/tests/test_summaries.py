"""A9.5: the weekly summary and the plan explanation keep to the facts they were given."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.settings import settings
from app.main import app
from app.modules.assistant.ai import FakeAi, get_ai
from app.modules.assistant.schemas import WeekFacts
from app.modules.assistant.summaries import only_given
from app.modules.console.models import FLAGS
from tests.test_billing_plan import on_pro
from tests.test_children import API, add_child, parent
from tests.test_free_limits import free_family_with_plan
from tests.test_intake_rounds import finish
from tests.test_intake_save import health_consent
from tests.test_therapist_form import PHYSIO, child_with_intake, form, share
from tests.test_videos_register import title


@pytest.fixture
def ai() -> Iterator[FakeAi]:
    fake = FakeAi()
    app.dependency_overrides[get_ai] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_ai)


@pytest.fixture
def client(ai: FakeAi) -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def _weekly_reports_on(monkeypatch: pytest.MonkeyPatch) -> None:
    """Off until an admin turns them on (B193, tests/test_ai_switches.py)."""
    monkeypatch.setitem(FLAGS, "ai_weekly_reports", (True, FLAGS["ai_weekly_reports"][1]))


FACTS = WeekFacts(days_with_tasks=3, exercises_done=5, games_done=2, felt_easy=1, felt_ok=1, felt_hard=0, days_paused=1)


def test_only_given_facts_pass() -> None:
    assert only_given("Your child practised on 3 of 7 days and did 5 exercises. Well done.", FACTS)
    assert not only_given("Your child did 6 exercises.", FACTS)  # 6 was not given
    assert not only_given("Your child is 30% better.", FACTS)  # a percentage, and 30 was not given
    assert not only_given("One. Two. Three. Four.", FACTS)  # more than three sentences
    assert not only_given("", FACTS)


def test_weekly_summary_uses_the_ai_only_when_it_keeps_to_the_facts(client: TestClient, ai: FakeAi) -> None:
    owner, child = free_family_with_plan(client)
    url = f"{API}/children/{child}/weekly-summary"
    ai.answer = "This week your child did tasks on 0 of 7 days. Rest is fine too."
    r = client.get(url, headers=owner, params={"lang": "en"}).json()
    assert (r["writtenBy"], r["text"]) == ("ai", ai.answer)
    assert r["facts"]["daysWithTasks"] == 0
    prompt = str(ai.sent)
    assert "Ali" not in prompt and "2019" not in prompt  # the child's name and birth date are never sent

    ai.answer = "Your child improved by 40% this week."  # a fact nobody gave
    r = client.get(url, headers=owner, params={"lang": "ru"}).json()
    assert r["writtenBy"] == "template" and "40" not in r["text"]
    assert client.get(url, headers=owner, params={"lang": "en"}).json()["text"].startswith("This week")  # kept
    assert len(ai.sent) == 2  # the English text came from the store, the AI was not asked again


def test_plan_explanation(client: TestClient, ai: FakeAi) -> None:
    owner, child = free_family_with_plan(client)
    url = f"{API}/children/{child}/plan-explanation"
    ai.answer = "The plan has 99 exercises."
    r = client.get(url, headers=owner, params={"lang": "uz"}).json()
    assert r["writtenBy"] == "template" and r["facts"]["goals"]
    assert title(client.get(f"{API}/children/{add_child(client, owner)}/plan-explanation", headers=owner,
                            params={"lang": "en"})) == (404, "no_plan")  # fmt: skip
    assert client.get(url, headers=parent(client), params={"lang": "en"}).status_code == 404  # another family


def test_over_the_monthly_limit_the_fixed_sentence(
    client: TestClient, ai: FakeAi, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "ai_monthly_limit_usd", 0.0)
    owner, child = free_family_with_plan(client)
    r = client.get(f"{API}/children/{child}/weekly-summary", headers=owner, params={"lang": "en"}).json()
    assert r["writtenBy"] == "template" and ai.sent == []


def therapist_says(client: TestClient, owner: dict[str, str], child: str, answers: dict[str, Any]) -> None:
    health_consent(client, owner, child)
    therapist = share(client, owner, child)
    assert client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO).status_code == 200
    saved = form(client, therapist, child, answers)
    assert saved.status_code == 200, saved.text


@pytest.mark.parametrize("path", ["weekly-summary", "plan-explanation"])
@pytest.mark.parametrize(
    ("lang", "text", "answers"),
    [
        ("en", "The walking practice went well this week.", {"T2": 5}),  # level 5: no standing, no walking
        ("ru", "Ходьба на этой неделе шла хорошо.", {"T2": 5}),
        ("uz", "Bu hafta yurish mashqlari yaxshi oʻtdi.", {"T2": 5}),
        ("en", "Jumping was fun this week.", {"T6": {"items": ["jumping"]}}),
    ],
    ids=["walking-en", "walking-ru", "walking-uz", "jumping-en"],
)
def test_a_forbidden_movement_never_reaches_the_parent(
    path: str, lang: str, text: str, answers: dict[str, Any], client: TestClient, ai: FakeAi
) -> None:
    """B203, product rule 2"""
    owner, child = child_with_intake(client)
    on_pro(client, owner)
    finish(client, owner, child)
    therapist_says(client, owner, child, {"T2": 1, "T6": {"items": ["nothing"]}})
    ai.answer = text

    def written() -> tuple[str, str]:
        r = client.get(f"{API}/children/{child}/{path}", headers=owner, params={"lang": lang}).json()
        return r["writtenBy"], r["text"]

    assert written() == ("ai", text)  # nothing forbids it yet; it is kept now
    therapist_says(client, owner, child, answers)
    by, shown = written()
    assert by == "template" and shown != text


def test_an_old_answer_of_the_chat_is_checked_again(client: TestClient, ai: FakeAi) -> None:
    """B224, product rule 2: the therapist forbids jumping after the assistant suggested it."""
    owner, child = child_with_intake(client)
    on_pro(client, owner)
    finish(client, owner, child)
    therapist_says(client, owner, child, {"T2": 1, "T6": {"items": ["nothing"]}})
    url = f"{API}/children/{child}/assistant/messages"
    jump, putty = "Try jumping on a soft mat.", "Squeeze the putty ten times."
    for ai.answer in (jump, putty):
        client.post(url, headers=owner, json={"text": "Is jumping good for us?", "lang": "en"})

    def answers() -> list[str]:
        return [m["text"] for m in client.get(url, headers=owner).json() if m["speaker"] == "assistant"]

    assert answers() == [jump, putty]  # nothing forbids it yet
    therapist_says(client, owner, child, {"T6": {"items": ["jumping"]}})
    old, kept = answers()
    assert old.startswith("I can't suggest that") and kept == putty
    asked = [m["text"] for m in client.get(url, headers=owner).json() if m["speaker"] == "adult"]
    assert asked == ["Is jumping good for us?"] * 2  # the person's own words stay
    therapist_says(client, owner, child, {"T6": {"items": ["nothing"]}})
    assert answers() == [jump, putty]  # allowed again: what was saved did not change


def test_a_kept_text_is_checked_against_todays_limits(
    client: TestClient, ai: FakeAi, monkeypatch: pytest.MonkeyPatch
) -> None:
    """B203: a therapist forbids the movement after the text was written."""

    async def no_limits(*_: object) -> tuple[frozenset[str], dict[str, dict[str, str]]]:
        return frozenset(), {}

    async def no_walking(*_: object) -> tuple[frozenset[str], dict[str, dict[str, str]]]:
        return frozenset({"walking"}), {}

    async def no_bridge(*_: object) -> tuple[frozenset[str], dict[str, dict[str, str]]]:
        return frozenset(), {"bridge": {"en": "Little bridge"}}

    owner, child = free_family_with_plan(client)
    url = f"{API}/children/{child}/weekly-summary"
    ai.answer = "Walking and the little bridge went well this week."
    seen = []
    for limits in (no_limits, no_walking, no_bridge, no_limits):
        monkeypatch.setattr("app.modules.assistant.summaries.child_limits", limits)
        seen.append(client.get(url, headers=owner, params={"lang": "en"}).json()["writtenBy"])
    assert seen == ["ai", "template", "template", "ai"] and len(ai.sent) == 1


def test_a_text_that_judges_the_child_is_replaced(client: TestClient, ai: FakeAi) -> None:
    """B203, product rule 1"""
    owner, child = free_family_with_plan(client)
    for lang, text in (("en", "Your child has autism."), ("ru", "Ваш ребёнок отстаёт от сверстников.")):
        ai.answer = text
        r = client.get(f"{API}/children/{child}/weekly-summary", headers=owner, params={"lang": lang}).json()
        assert r["writtenBy"] == "template" and r["text"] != text
