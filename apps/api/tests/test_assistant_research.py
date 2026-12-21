# ruff: noqa: F811, RUF001  (pytest fixtures as arguments; the made-up library uses real dashes)
"""A9.8: the assistant answers only from the research library: the AI gets only the entries that match, its answer
names the papers, and with no matching entry the assistant says it does not know. The library here is made up; the
real knowledge base is kept outside the repository."""

import json
import uuid
from collections.abc import Awaitable, Callable, Iterator
from dataclasses import dataclass, replace
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.db import SessionLocal
from app.core.errors import AppError
from app.core.settings import settings
from app.main import app
from app.modules.accounts.models import Lang
from app.modules.assistant import research
from app.modules.assistant.ai import AiReply, FakeAi, get_ai
from app.modules.assistant.models import AiUsage, Chat
from tests.test_assistant_chat import ai, client  # noqa: F401
from tests.test_children import API, add_child, parent
from tests.test_therapist_form import share
from tests.test_videos_register import run, title

KB = """# Made-up knowledge base

## 1. Hands

### KB-HAND-01 — Two-hand play

**Tags:** CP · MACS I–III · ages 2+

**For families:** Play games that need both hands, like opening a box.

**Clinical notes:** Bimanual training, 30 minutes a day.

**Evidence:** \\[S1\\], \\[S2\\]

### KB-TECH-02 — Apps in research

**Tags:** team and investor reference · not for parents

**Clinical notes:** Few app studies, all low quality.

**Evidence:** \\[S2\\]

## 8. Massage

### KB-MAS-01 — Massage

**Tags:** all

**For families:** Massage relaxes muscles.

**Evidence:** \\[S1\\]

## 9. Safety

### KB-SAFE-01 — Stop signs

**Tags:** all

**For families:** Stop if your child has pain.

**Evidence:** Team protocol (pending physio sign-off)

## Sources

| ID | Paper | Year | PMID |
| --- | --- | --- | --- |
| S1 | Novak et al. — [Traffic lights](https://doi.org/x) | 2020 | 1 |
| S2 | Hoare et al. — [Bimanual review](https://doi.org/y) | 2019 | 2 |
"""


@pytest.fixture
def library(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    (tmp_path / "kb.md").write_text(KB, "utf-8")
    monkeypatch.setattr(settings, "research_path", str(tmp_path))  # a folder of Markdown files
    yield
    research.library.cache_clear()


def pick(*ids: str, plan: bool = False) -> str:
    return "```json\n" + json.dumps({"entries": list(ids), "plan": plan}) + "\n```"


def ask(client: TestClient, text: str = "How can my child use both hands?", lang: str = "en") -> str:
    owner = parent(client)
    r = client.post(f"{API}/children/{add_child(client, owner)}/assistant/messages", headers=owner,
                    json={"text": text, "lang": lang})  # fmt: skip
    assert r.status_code == 200, r.text
    return str(r.json()["answer"])


def test_the_library_is_read_from_the_knowledge_base(library: None) -> None:
    entries = research.library(settings.research_path)
    assert set(entries) == {"KB-HAND-01", "KB-TECH-02", "KB-SAFE-01"}  # massage is a later feature (FA7)
    assert entries["KB-HAND-01"].sources == ("Novak et al., 2020", "Hoare et al., 2019")
    assert entries["KB-HAND-01"].tags == "CP · MACS I–III · ages 2+"
    assert entries["KB-SAFE-01"].sources == ("Team protocol (pending physio sign-off)",)
    assert "KB-TECH-02" not in research.for_asker(entries, therapist=False)  # "not for parents"
    assert "KB-CONF-05".startswith(research.LEFT_OUT)  # "What massage does": home massage is later (FA7)


def test_an_answer_uses_only_the_matching_passage_and_names_its_papers(
    library: None,
    client: TestClient,
    ai: FakeAi,
) -> None:
    ai.replies = [pick("KB-HAND-01", "KB-NOPE-09"), "Open a box together, using both hands [KB-HAND-01]."]
    answer = ask(client)
    assert answer == "Open a box together, using both hands.\n\nSource: Novak et al., 2020; Hoare et al., 2019"
    finder, answerer = ai.sent
    assert "KB-TECH-02" not in str(finder)  # a parent's question: entries "not for parents" are not offered
    assert "Play games that need both hands" in answerer[0]["content"]
    assert "Stop if your child has pain" not in answerer[0]["content"]  # only the matching passage
    assert "never suggest home massage" in answerer[0]["content"]  # FA7


def test_with_no_matching_passage_it_does_not_know(library: None, client: TestClient, ai: FakeAi) -> None:
    ai.replies = [pick()]
    assert ask(client, "Kakoy vrach luchshe?", "ru") == research.NO_SOURCE[Lang.ru]
    assert len(ai.sent) == 1  # no second AI call


@pytest.mark.parametrize("answer", ["Open a box together.", "Open a box [KB-SAFE-01].", "Open a box [KB-MAS-01]."])
def test_an_answer_without_a_given_source_is_not_shown(
    answer: str,
    library: None,
    client: TestClient,
    ai: FakeAi,
) -> None:
    ai.replies = [pick("KB-HAND-01"), answer]
    assert ask(client) == research.NO_SOURCE[Lang.en]


def test_a_question_about_the_plan_is_answered_from_the_plan(
    library: None,
    client: TestClient,
    ai: FakeAi,
) -> None:
    ai.replies = [pick(plan=True), "Today there is no task in the plan."]
    assert ask(client, "What do we do today?") == "Today there is no task in the plan."
    assert "Answer only about the child's plan" in ai.sent[1][0]["content"]


def test_a_therapist_may_get_entries_not_for_parents(library: None, client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    therapist = share(client, owner, child)
    ai.replies = [pick("KB-TECH-02"), "Few studies exist [KB-TECH-02]."]
    r = client.post(f"{API}/children/{child}/assistant/messages", headers=therapist,
                    json={"text": "Is there research on apps?", "lang": "en"})  # fmt: skip
    assert r.json()["answer"] == "Few studies exist.\n\nSource: Hoare et al., 2019"


def costs(client: TestClient, user_id: str) -> list[tuple[bool, Decimal]]:
    """Of each question: does it count for the family's day, and what did it cost?"""

    async def go(db: Any) -> list[tuple[bool, Decimal]]:
        rows = await db.scalars(select(AiUsage).where(AiUsage.user_id == uuid.UUID(user_id)))
        return [(u.family_id is not None, u.cost_usd) for u in rows]

    return run(client, go)  # type: ignore[no-any-return]


@dataclass
class PaidAi(FakeAi):
    """Every call costs a cent; `before` runs first, with the number of the call."""

    before: Callable[[int], Awaitable[None]] | None = None

    async def chat(self, messages: list[dict[str, str]]) -> AiReply:
        if self.before:
            await self.before(len(self.sent) + 1)
        reply = await super().chat(messages)
        return replace(reply, cost_usd=Decimal("0.01"))


def test_the_first_call_is_paid_also_when_the_second_fails(client: TestClient, library: None) -> None:
    """B208: 503 and nothing in the chat; the cost counts for the month, not as one of the family's questions."""

    async def fail_second(n: int) -> None:
        if n == 2:
            raise AppError(503, "ai_unavailable")

    paid = PaidAi(replies=[pick("KB-HAND-01")], before=fail_second)
    app.dependency_overrides[get_ai] = lambda: paid
    owner = parent(client)
    me = client.get(f"{API}/me", headers=owner).json()["id"]
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"
    body = {"text": "How can my child use both hands?", "lang": "en"}
    assert title(client.post(url, headers=owner, json=body)) == (503, "ai_unavailable")
    assert client.get(url, headers=owner).json() == [] and costs(client, me) == [(False, Decimal("0.010000"))]


def test_a_chat_deleted_while_the_ai_thinks_stays_deleted(client: TestClient) -> None:
    """B208: the person gets the answer, nothing of it is saved, and the call is counted."""
    owner = parent(client)
    me = client.get(f"{API}/me", headers=owner).json()["id"]
    child = add_child(client, owner)
    url = f"{API}/children/{child}/assistant/messages"
    body = {"text": "How can my child use both hands?", "lang": "en"}
    assert client.post(url, headers=owner, json=body).status_code == 200  # the chat is there

    async def delete_it(n: int) -> None:
        async with SessionLocal() as db:
            await db.execute(delete(Chat).where(Chat.child_id == uuid.UUID(child)))
            await db.commit()

    paid = PaidAi(before=delete_it)
    app.dependency_overrides[get_ai] = lambda: paid
    second = client.post(url, headers=owner, json=body)
    assert second.status_code == 200 and second.json()["answer"].startswith("This is a pretend answer")
    assert client.get(url, headers=owner).json() == []
    assert (True, Decimal("0.010000")) in costs(client, me)
