"""B195: a database error in the log says what broke and where, never the values of the row."""

import asyncio
import gc
import logging
import smtplib
import subprocess
import sys
import traceback
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import SessionLocal
from app.main import app
from app.modules.accounts.models import Role, User
from app.modules.assistant.ai import get_ai
from app.modules.auth.mail import MailError, SmtpMail
from tests.test_children import API, add_child, parent

EMAIL, PHONE = "log-test@example.com", "+998900001950"


async def break_a_rule(db: AsyncSession) -> None:
    """Two users with one email."""
    db.add_all([User(email=EMAIL, phone=PHONE, role=Role.parent), User(email=EMAIL, role=Role.parent)])
    await db.flush()


def text_of(caplog: pytest.LogCaptureFixture) -> str:
    """What a handler writes: the message and the traceback."""
    return "\n".join(logging.Formatter().format(r) for r in caplog.records)


def no_values(text: str) -> bool:
    return EMAIL not in text and PHONE not in text and "[parameters:" not in text


@pytest.mark.anyio
async def test_a_database_error_is_logged_without_its_values(
    session: AsyncSession, caplog: pytest.LogCaptureFixture
) -> None:
    log = logging.getLogger("app")
    try:
        await break_a_rule(session)
    except IntegrityError as e:
        assert EMAIL in str(e)  # the error itself has the values
        log.exception("unhandled error")
        log.exception("%6.2fs ! %s failed, %s: %s", 0.1, "job", type(e).__name__, e)  # how arq writes it
        log.error("failed %(why)s", {"why": e})
        log.error(e)
        try:
            raise RuntimeError(f"could not save {EMAIL}") from e
        except RuntimeError:
            log.exception("a later error")
    await session.rollback()
    text = text_of(caplog)
    assert len(caplog.records) == 5 and no_values(text), text
    assert "uq_users_email" in text and "sqlstate=23505" in text and "IntegrityError" in text
    assert "break_a_rule" in text  # the line of code


def test_a_forgotten_task_is_logged_without_the_values(caplog: pytest.LogCaptureFixture) -> None:
    """B223: asyncio writes the task, with the words of its error, into the message itself."""

    async def forgotten() -> None:
        raise IntegrityError(f"insert {EMAIL}", {"phone": PHONE}, ValueError(EMAIL))

    async def main() -> None:
        task = asyncio.create_task(forgotten())
        await asyncio.wait([task])
        del task
        gc.collect()

    asyncio.run(main())  # a loop of its own: the one of the anyio tests does not log
    text = text_of(caplog)
    assert "Task exception was never retrieved" in text and "IntegrityError" in text and no_values(text), text


@pytest.mark.anyio
async def test_a_failed_email_does_not_name_the_person(monkeypatch: pytest.MonkeyPatch) -> None:
    """B223: the callers write the MailError into the log."""

    def refuse(_self: SmtpMail, _message: object) -> None:
        raise smtplib.SMTPRecipientsRefused({EMAIL: (550, f"no such user {EMAIL}".encode())})

    monkeypatch.setattr(SmtpMail, "_send", refuse)
    with pytest.raises(MailError) as e:
        await SmtpMail("host", 465, "user", "password", "FlexiKeys <no-reply@example.com>").send(EMAIL, "s", "t")
    assert str(e.value) == "SMTPRecipientsRefused" and no_values("".join(traceback.format_exception(e.value)))


def test_other_errors_keep_their_words(caplog: pytest.LogCaptureFixture) -> None:
    try:
        raise ValueError("words")
    except ValueError as e:
        logging.getLogger("app").exception("failed: %s", e)
    assert text_of(caplog).count("words") >= 2 and "ValueError: words" in text_of(caplog)


async def broken() -> None:
    async with SessionLocal() as db:
        await break_a_rule(db)


@pytest.fixture
def client() -> Iterator[TestClient]:
    app.dependency_overrides[get_ai] = broken
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c
    app.dependency_overrides.pop(get_ai)


def test_an_address_that_breaks(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    owner = parent(client)
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"
    caplog.clear()
    r = client.post(url, headers=owner, json={"text": "Hello", "lang": "en"})
    assert (r.status_code, r.json()["title"]) == (500, "internal_error")
    text = text_of(caplog)
    assert "unhandled error" in text and "uq_users_email" in text and no_values(text), text


WORKER = """
import logging
import app.worker
from sqlalchemy.exc import IntegrityError

logging.basicConfig()
try:
    raise IntegrityError("INSERT", {"email": "x@example.com"}, Exception("Key (email)=(x@example.com) already exists"))
except IntegrityError as e:
    logging.getLogger("arq.worker").exception("job failed: %s", e)
"""


def test_the_worker_hides_the_values_too() -> None:
    """In its own process, because here app.main has done it already."""
    r = subprocess.run([sys.executable, "-c", WORKER], capture_output=True, text=True, timeout=60)  # noqa: S603
    assert r.returncode == 0, r.stderr
    assert "job failed: IntegrityError" in r.stderr and "x@example.com" not in r.stderr
