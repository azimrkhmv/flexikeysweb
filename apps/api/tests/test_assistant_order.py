"""B202: a question and its answer saved in the same moment (on Windows the clock moves in steps) stay in order."""

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.crypto import encrypt_json
from app.main import app
from app.modules.assistant.models import Chat, ChatMessage, Speaker
from app.modules.assistant.repository import last_messages
from tests.test_children import API, add_child, parent
from tests.test_videos_register import run


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def test_the_question_comes_before_the_answer_of_the_same_moment(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    me = uuid.UUID(client.get(f"{API}/me", headers=owner).json()["id"])

    async def write(db: Any) -> uuid.UUID:
        chat = Chat(child_id=uuid.UUID(child), user_id=me)
        db.add(chat)
        await db.flush()
        now = datetime.now(UTC)
        for speaker in (Speaker.assistant, Speaker.adult):  # the answer first: otherwise the rows are right by luck
            text = encrypt_json(speaker.value)
            db.add(ChatMessage(chat_id=chat.id, speaker=speaker, text_secret=text, lang="en", created_at=now))
            await db.flush()
        await db.commit()
        return chat.id

    chat_id = run(client, write)

    def last(limit: int) -> list[Speaker]:
        """What the AI gets with the next question."""
        return [m.speaker for m in run(client, lambda db: last_messages(db, chat_id, limit))]

    seen = client.get(f"{API}/children/{child}/assistant/messages", headers=owner).json()
    assert [m["speaker"] for m in seen] == ["adult", "assistant"]
    assert last(10) == [Speaker.adult, Speaker.assistant]
    assert last(1) == [Speaker.assistant]
