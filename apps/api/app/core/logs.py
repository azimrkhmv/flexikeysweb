"""Logging with a request number in every line, and one line per request. The words of a database error never reach a
log line (B195): they hold the values of the row, for example a parent's email."""

import logging
import time
import traceback
import uuid
from collections.abc import Awaitable, Callable, Iterator, Mapping

from asyncpg.exceptions import InterfaceError, PostgresError  # type: ignore[import-untyped]
from fastapi import FastAPI, Request, Response
from sqlalchemy.exc import EmulatedDBAPIException, SQLAlchemyError

from app.core.errors import problem, request_id

log = logging.getLogger("app")

# Their words hold the values of a row: "Key (email)=(…) already exists", "Failing row contains (…)", the parameters.
DATABASE_ERRORS = (SQLAlchemyError, EmulatedDBAPIException, PostgresError, InterfaceError)


def _chain(error: BaseException) -> Iterator[BaseException]:
    """The error, what caused it and what it holds, each once."""
    todo, seen = [error], set[int]()
    while todo:
        e = todo.pop()
        if id(e) in seen:
            continue
        seen.add(id(e))
        yield e
        inner = e.exceptions if isinstance(e, BaseExceptionGroup) else ()
        todo += [x for x in (e.__context__, e.__cause__, *inner) if x is not None]


def _from_database(error: object) -> bool:
    return isinstance(error, BaseException) and any(isinstance(e, DATABASE_ERRORS) for e in _chain(error))


def _name(error: BaseException) -> str:
    """The kind of error, and which rule of the database it broke, never the values."""
    keys = ("sqlstate", "table_name", "column_name", "constraint_name")
    facts = [f"{k}={v}" for k in keys if (v := getattr(error, k, None))]
    return type(error).__name__ + (f" ({', '.join(facts)})" if facts else "")


def _without_values(error: BaseException) -> str:
    """A traceback with the lines of code and the kinds of the errors, the first cause first."""
    parts = [f"{''.join(traceback.format_tb(e.__traceback__))}{_name(e)}" for e in _chain(error)]
    return "Database error, its words are left out (B195):\n" + "\n".join(reversed(parts))


def _clean(value: object) -> object:
    return _name(value) if isinstance(value, BaseException) and _from_database(value) else value


def hide_values() -> None:
    """For every logger of the process, also those of uvicorn, arq and asyncio: the words of a database error never
    reach a log line."""
    base_factory = logging.getLogRecordFactory()

    def factory(*args: object, **kwargs: object) -> logging.LogRecord:
        record = base_factory(*args, **kwargs)
        record.msg = _clean(record.msg)
        if isinstance(record.args, Mapping):
            record.args = {k: _clean(v) for k, v in record.args.items()}
        elif record.args:
            record.args = tuple(_clean(a) for a in record.args)
        error = record.exc_info[1] if record.exc_info else None
        if error is not None and _from_database(error):
            record.exc_text = _without_values(error)  # logging.Formatter takes this text when it is there
            if record.name == "asyncio":  # "Task exception was never retrieved", then the task with the error's words
                record.msg = str(record.msg).split("\n", 1)[0]
        return record

    logging.setLogRecordFactory(factory)


def setup() -> None:
    hide_values()
    base_factory = logging.getLogRecordFactory()

    def factory(*args: object, **kwargs: object) -> logging.LogRecord:
        record = base_factory(*args, **kwargs)
        record.request_id = request_id.get()
        return record

    logging.setLogRecordFactory(factory)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(request_id)s] %(name)s: %(message)s")


def install(app: FastAPI) -> None:
    """Give each request a number (or keep the caller's X-Request-ID), log it, and send it back in X-Request-ID."""

    @app.middleware("http")
    async def with_request_id(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
        rid = request.headers.get("x-request-id", "")[:64] or uuid.uuid4().hex
        request_id.set(rid)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            log.exception("unhandled error")
            response = problem(500, "internal_error")
        ms = (time.perf_counter() - start) * 1000
        log.info("%s %s %s %.0fms", request.method, request.url.path, response.status_code, ms)
        response.headers["X-Request-ID"] = rid
        return response
