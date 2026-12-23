# ruff: noqa: F811  (pytest fixtures as arguments)
"""B193: what an admin switched off is off on the server too, not only hidden by the website."""

import uuid
from collections.abc import Callable, Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select

from app.modules.accounts.models import Role
from app.modules.assistant.ai import FakeAi
from app.modules.assistant.models import AiUsage, Chat
from app.modules.console.models import FeatureFlag
from tests.test_admin_changes import make
from tests.test_assistant_chat import EMERGENCIES, ai, client  # noqa: F401
from tests.test_children import API, add_child, parent
from tests.test_free_limits import free_family_with_plan
from tests.test_therapist_form import share
from tests.test_videos_register import run, title

Switch = Callable[[str, bool], None]
OFF = (503, "ai_unavailable")
HELLO = {"text": "How long should we play?", "lang": "en"}


@pytest.fixture
def switch(client: TestClient) -> Iterator[Switch]:
    """An admin turns a flag on or off. All tests share the flags, so afterwards every flag has its default again."""
    _, admin, _ = make(client, Role.admin)

    def put(key: str, on: bool) -> None:
        r = client.put(f"{API}/admin/feature-flags", headers=admin, json={"key": key, "enabled": on})
        assert r.status_code == 200, r.text

    async def forget(db: Any) -> None:
        await db.execute(delete(FeatureFlag))
        await db.commit()

    yield put
    run(client, forget)


def saved(client: TestClient, child: str, user_id: str) -> tuple[int, int]:
    """How many chats about the child and how many paid questions of the person there are."""

    async def count(db: Any) -> tuple[int, int]:
        chats = select(func.count()).where(Chat.child_id == uuid.UUID(child))
        usage = select(func.count()).where(AiUsage.user_id == uuid.UUID(user_id))
        return await db.scalar(chats), await db.scalar(usage)

    return run(client, count)  # type: ignore[no-any-return]


def test_no_question_goes_to_the_ai_while_the_chat_is_off(client: TestClient, ai: FakeAi, switch: Switch) -> None:
    owner = parent(client)
    me = client.get(f"{API}/me", headers=owner).json()["id"]
    child = add_child(client, owner)
    therapist = share(client, owner, child)
    url = f"{API}/children/{child}/assistant/messages"

    switch("ai_assistant", False)
    assert title(client.post(url, headers=owner, json=HELLO)) == OFF
    assert title(client.post(url, headers=therapist, json=HELLO)) == OFF
    assert ai.sent == [] and saved(client, child, me) == (0, 0)
    assert client.post(url, headers=parent(client), json=HELLO).status_code == 404  # another family learns nothing

    switch("ai_assistant", True)
    assert client.post(url, headers=owner, json=HELLO).status_code == 200
    assert len(ai.sent) == 1 and saved(client, child, me) == (1, 1)


@pytest.mark.parametrize("lang", EMERGENCIES)
def test_an_emergency_gets_103_also_with_the_chat_off(
    lang: str, client: TestClient, ai: FakeAi, switch: Switch
) -> None:
    owner = parent(client)
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"
    switch("ai_assistant", False)
    r = client.post(url, headers=owner, json={"text": EMERGENCIES[lang], "lang": lang})
    assert r.status_code == 200 and r.json()["emergency"] is True and "103" in r.json()["answer"]
    assert ai.sent == []


def test_a_chat_can_be_read_and_deleted_with_the_chat_off(client: TestClient, switch: Switch) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    therapist = share(client, owner, child)
    url = f"{API}/children/{child}/assistant/messages"
    assert client.post(url, headers=owner, json=HELLO).status_code == 200
    switch("ai_assistant", False)
    assert len(client.get(url, headers=owner).json()) == 2
    assert len(client.get(f"{API}/children/{child}/chats", headers=owner).json()) == 1
    assert client.get(f"{API}/therapist/children/{child}/assistant-summary", headers=therapist).json()["questions"] == 1
    assert client.delete(url, headers=owner).status_code == 204
    assert client.get(url, headers=owner).json() == []


def test_the_weekly_summary_is_off_until_an_admin_turns_it_on(client: TestClient, ai: FakeAi, switch: Switch) -> None:
    owner, child = free_family_with_plan(client)
    url = f"{API}/children/{child}/weekly-summary"

    def ask(who: dict[str, str]) -> Any:
        return client.get(url, headers=who, params={"lang": "en"})

    assert title(ask(owner)) == OFF and ai.sent == []
    assert ask(parent(client)).status_code == 404  # another family
    switch("ai_weekly_reports", True)
    assert ask(owner).status_code == 200 and len(ai.sent) == 1
    switch("ai_weekly_reports", False)
    assert title(ask(owner)) == OFF  # also the text that is kept in Redis
