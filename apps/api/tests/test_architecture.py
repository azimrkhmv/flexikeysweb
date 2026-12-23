"""The shape of the server's code, checked by reading the files (B181, docs/agents/backend-task-file.md §2).

Everywhere: only main.py knows the routers; a module never opens another module's repository; settings, db and the
other shared parts come from app.core. Inside a module, the layer rules count once it has its README.md.
"""

import ast
from collections.abc import Iterator
from importlib.util import resolve_name
from pathlib import Path

import pytest

API = Path(__file__).parents[1]
MODULES = API / "app/modules"

# A module is finished (B174) when it has its README.md, its worker's last file. Nobody keeps a list by hand.
DONE_MODULES = {readme.parent.name for readme in MODULES.glob("*/README.md")}
NOT_NEEDED = {  # files that would be empty
    "audit": {"router.py", "schemas.py"},  # no addresses of its own: every module writes to it
    "health": {"schemas.py"},
    "privacy": {"schemas.py"},
}
DEPENDENCIES = {"app/modules/accounts/access.py", "app/modules/auth/session.py"}  # `_: Admin`, `user: CurrentUser`

MOVED = {"settings", "db", "errors", "logs", "crypto", "storage", "redis", "schemas"}  # to app/core/ in B181
QUERIES = {"select", "insert", "update", "delete"}
RUNS_QUERY = {"execute", "scalar", "scalars", "stream", "stream_scalars"}


def imports(source: str, package: str) -> Iterator[tuple[int, str]]:
    """Every import in the file, also inside functions, as (line, full dotted name). `from a.b import c` gives a.b.c."""
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            for name in node.names:
                yield node.lineno, name.name
        elif isinstance(node, ast.ImportFrom):
            base = resolve_name("." * node.level + (node.module or ""), package) if node.level else node.module or ""
            for name in node.names:
                yield node.lineno, f"{base}.{name.name}"


def outside_problems(path: str, source: str) -> list[str]:
    """The rules for every file. `path` is relative to apps/api/, with forward slashes."""
    parts = path.split("/")
    own = parts[2] if parts[:2] == ["app", "modules"] and len(parts) > 3 else None
    found = []
    for line, name in imports(source, ".".join(parts[:-1])):
        bits = name.split(".")
        if bits[0] == "app" and len(bits) > 1 and bits[1] in MOVED:
            found.append(f"{path}:{line} uses the old path app.{bits[1]}; it is app.core.{bits[1]} now")
        if bits[:2] != ["app", "modules"] or len(bits) < 4 or parts[0] != "app":
            continue  # the tests may open any part of a module
        module, part = bits[2], bits[3]
        if part == "router" and path != "app/main.py":
            found.append(f"{path}:{line} imports the router of {module}; use its service.py")
        if part == "repository" and module != own:
            found.append(f"{path}:{line} imports the repository of {module}; use its service.py")
    return found


def inside_problems(path: str, source: str) -> list[str]:
    """The layer rules for one file of a finished module: router -> service -> repository -> models. A file with
    another name (play/cards.py) follows the rules of service.py."""
    parts = path.split("/")
    module, file = parts[2], parts[-1]
    found = []
    for line, name in imports(source, ".".join(parts[:-1])):
        bits = name.split(".")
        if bits[0] in ("fastapi", "starlette") and file != "router.py" and path not in DEPENDENCIES:
            if name != "fastapi.BackgroundTasks" or file in ("schemas.py", "repository.py", "models.py"):
                found.append(f"{path}:{line} only router.py knows HTTP; a service raises AppError ({name})")
        if file == "router.py" and name.startswith(f"app.modules.{module}.repository"):
            found.append(f"{path}:{line} a router asks its service, not its repository")
        if file == "repository.py" and bits[:2] == ["app", "modules"] and len(bits) > 3 and bits[3] != "models":
            found.append(f"{path}:{line} a repository knows only models.py files ({name})")
    for node in ast.walk(ast.parse(source)):
        if not isinstance(node, ast.Call) or file == "models.py":
            continue
        call = node.func
        if isinstance(call, ast.Name) and call.id in QUERIES and file != "repository.py":
            found.append(f"{path}:{node.lineno} {call.id}() belongs in repository.py")
        if isinstance(call, ast.Attribute) and isinstance(call.value, ast.Name) and call.value.id in ("db", "session"):
            on, what = call.value.id, call.attr
            if file == "router.py" and (on == "db" or what in RUNS_QUERY):  # `session` there is auth/session.py
                found.append(f"{path}:{node.lineno} a router never uses the database ({on}.{what}())")
            elif file == "repository.py" and what in ("commit", "rollback"):
                found.append(f"{path}:{node.lineno} only a service ends the transaction ({on}.{what}())")
            elif file not in ("router.py", "repository.py") and what in RUNS_QUERY:
                found.append(f"{path}:{node.lineno} {on}.{what}() belongs in repository.py")
    return found


def files(*folders: str) -> Iterator[tuple[str, str]]:
    for folder in folders:
        for file in sorted((API / folder).rglob("*.py")):
            yield file.relative_to(API).as_posix(), file.read_text("utf-8")


def test_modules_use_each_other_only_through_the_front_door() -> None:
    problems = [p for path, source in files("app", "tests", "migrations") for p in outside_problems(path, source)]
    assert problems == []


def test_finished_modules_keep_their_layers() -> None:
    problems = []
    for module in sorted(DONE_MODULES):
        for part in {"router.py", "schemas.py", "service.py"} - NOT_NEEDED.get(module, set()):
            if not (MODULES / module / part).is_file():
                problems.append(f"app/modules/{module}/{part} is missing")
        for path, source in files(f"app/modules/{module}"):
            problems += inside_problems(path, source)
    assert problems == []


@pytest.mark.parametrize(
    ("path", "source"),
    [
        ("app/cli.py", "from app.modules.kits.router import load_kits"),
        ("app/modules/plans/refine.py", "from app.modules.plans.router import create_plan"),
        ("app/modules/today/service.py", "from app.modules.plans import router as plans"),
        ("app/modules/today/service.py", "def f() -> None:\n    from app.modules.plans import repository"),
        ("app/modules/today/service.py", "from ..plans.repository import days"),
        ("tests/test_db.py", "from app.db import Base"),
        ("app/main.py", "from app import settings"),
    ],
)
def test_the_check_sees_a_wrong_import(path: str, source: str) -> None:
    assert len(outside_problems(path, source)) == 1


@pytest.mark.parametrize(
    ("path", "source"),
    [
        ("app/main.py", "from app.modules.kits import router as kits"),
        ("app/modules/kits/router.py", "from app.modules.kits import repository, service"),
        ("app/modules/kits/service.py", "from app.modules.children.service import get_visible_child"),
        ("app/worker.py", "from app.core import redis\nfrom app import models"),
        ("tests/test_health.py", "from app.modules.health import router"),
    ],
)
def test_the_check_lets_a_right_import_pass(path: str, source: str) -> None:
    assert outside_problems(path, source) == []


@pytest.mark.parametrize(
    ("file", "source"),
    [
        ("router.py", "rows = select(Kit)"),
        ("router.py", "async def f(db): await db.scalars(q)"),
        ("router.py", "async def f(db): await db.commit()"),
        ("router.py", "from app.modules.kits.repository import all_kits"),
        ("service.py", "from sqlalchemy import delete\nq = delete(Kit)"),
        ("service.py", "from fastapi import HTTPException"),
        ("orders.py", "from fastapi import APIRouter"),
        ("orders.py", "async def f(db): await db.execute(q)"),
        ("schemas.py", "from fastapi import BackgroundTasks"),
        ("repository.py", "from fastapi import Depends"),
        ("repository.py", "from app.modules.kits import service"),
        ("repository.py", "from app.modules.children.service import get_visible_child"),
        ("repository.py", "async def f(db): await db.commit()"),
    ],
)
def test_the_check_sees_a_broken_layer(file: str, source: str) -> None:
    assert len(inside_problems(f"app/modules/kits/{file}", source)) == 1


@pytest.mark.parametrize(
    ("path", "source"),
    [
        ("kits/router.py", "from app.modules.kits import service\n@router.delete('/x')\nasync def f(): ..."),
        ("auth/router.py", "from app.modules.auth import session\ndef f(response): session.clear(response)"),
        ("accounts/access.py", "from fastapi import Depends, Request"),
        ("kits/service.py", "from fastapi import BackgroundTasks\nfrom app.modules.kits import repository"),
        ("kits/service.py", "async def f(db): db.add(x); await db.flush(); await db.commit()"),
        ("kits/repository.py", "from sqlalchemy import select\nasync def f(db): return await db.scalars(select(Kit))"),
        ("kits/repository.py", "from app.modules.children.models import Child"),
    ],
)
def test_the_check_lets_a_right_layer_pass(path: str, source: str) -> None:
    assert inside_problems(f"app/modules/{path}", source) == []
