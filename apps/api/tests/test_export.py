"""A12.1: the owner downloads everything stored about a child; the file holds every table about the child."""

import uuid
from collections.abc import Iterator
from typing import Any
from urllib.parse import unquote

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import app
from app.modules.privacy.service import child_tables
from tests.test_children import API, add_child, add_helper, parent
from tests.test_intake_bridge import client as new_client  # noqa: F401
from tests.test_intake_bridge import finished
from tests.test_intake_questionnaire import CP_WALKING
from tests.test_intake_save import health_consent, save
from tests.test_therapist_form import PHYSIO, form, share
from tests.test_therapist_section_l import SCORES
from tests.test_videos_register import run, title


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def test_the_file_holds_everything_about_the_child(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, {"P1": "Ali", "P12": "walker", "P14": ["jumping"]}).status_code == 200
    client.post(
        f"{API}/children/{child}/voice-cards", headers=owner, json={"category": "food", "label": "Non", "emoji": "🍞"}
    )

    got = client.get(f"{API}/children/{child}/export", headers=owner)
    assert got.status_code == 200
    assert got.headers["content-disposition"].startswith('attachment; filename="flexikeys-Ali-')
    data = got.json()
    assert data["child"]["name"] == "Ali"
    assert set(data["tables"]) == {t.name for t, _ in child_tables()}  # every table about a child

    answers = {a["question_id"]: a for a in data["tables"]["intake_answers"]}
    assert answers["P12"]["decrypted"] == "walker"  # a health answer, readable for the parent
    assert [c["label"] for c in data["tables"]["voice_cards"]] == ["Non"]

    async def counts(db: Any) -> dict[str, int]:
        out = {}
        for table, parent_table in child_tables():
            if parent_table is None:
                out[table.name] = await db.scalar(
                    select(func.count()).select_from(table).where(table.c.child_id == uuid.UUID(child))
                )
        return out

    for name, n in run(client, counts).items():  # every row, not only some
        assert len(data["tables"][name]) == n, name


@pytest.mark.parametrize("name", ["Мадина", "Gʻulom", 'Ali "Alisher"', "Ali\nAli"])
def test_the_file_is_named_after_any_child(client: TestClient, name: str) -> None:
    """B182: a header takes only plain letters, so any other name goes into `filename*`, percent-encoded."""
    owner = parent(client)
    child = add_child(client, owner, name=name)
    got = client.get(f"{API}/children/{child}/export", headers=owner)
    assert got.status_code == 200
    assert got.json()["child"]["name"] == name
    plain, encoded = got.headers["content-disposition"].split("; filename*=UTF-8''")
    assert plain == 'attachment; filename="flexikeys.json"'
    assert unquote(encoded).startswith(f"flexikeys-{name}-")


def test_only_the_owner_downloads(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    helper = add_helper(client, owner)
    assert title(client.get(f"{API}/children/{child}/export", headers=helper)) == (403, "owner_only")


def test_the_therapists_scores_and_other_peoples_chats_stay_out(new_client: TestClient) -> None:  # noqa: F811
    """B185: product rule 1 (no scores or percentages for parents), and a chat belongs to the person who wrote it."""
    owner, child = finished(new_client, CP_WALKING)
    therapist = share(new_client, owner, child)
    new_client.put(f"{API}/therapist/profile", headers=therapist, json=PHYSIO)
    assert form(new_client, therapist, child, {"L": SCORES, "T2": 3}).status_code == 200
    helper = add_helper(new_client, owner)
    for who, words in ((owner, "owner words"), (helper, "helper words"), (therapist, "therapist words")):
        ask = {"text": f"{words}: he is having a seizure", "lang": "en"}  # the fixed 103 answer: no AI needed
        assert new_client.post(f"{API}/children/{child}/assistant/messages", headers=who, json=ask).status_code == 200

    got = new_client.get(f"{API}/children/{child}/export", headers=owner)
    tables = got.json()["tables"]
    assert [a["question_id"] for a in tables["therapist_answers"]] == ["T2"]
    assert "62.5" not in got.text
    assert len(tables["chats"]) == 1 and len(tables["chat_messages"]) == 2  # the owner's question and its answer
    assert "owner words" in got.text and "helper words" not in got.text and "therapist words" not in got.text
