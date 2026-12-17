"""B161: an admin deletes a person's account for good, from the Users page."""

import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.db import SessionLocal
from app.main import app
from app.modules.accounts.models import Family, Role, User
from app.modules.auth.models import RefreshToken
from app.modules.children.models import Child
from app.modules.privacy.models import StorageCleanup
from tests.test_admin_changes import audit_for, make
from tests.test_children import ALI
from tests.test_children import parent as signed_up_parent

API = "/api/v1"


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def count(client: TestClient, model: type, **where: object) -> int:
    async def run() -> int:
        async with SessionLocal() as db:
            stmt = select(func.count()).select_from(model)
            for k, v in where.items():
                stmt = stmt.where(getattr(model, k) == v)
            return int(await db.scalar(stmt) or 0)

    return client.portal.call(run)  # type: ignore[union-attr]


def test_an_admin_deletes_a_parent_with_their_family_and_children(client: TestClient) -> None:
    admin_id, admin, _ = make(client, Role.admin)
    parent = signed_up_parent(client)  # signed up the real way: owns a new family
    uid = uuid.UUID(client.get(f"{API}/me", headers=parent).json()["id"])
    r = client.post(f"{API}/children", headers=parent, json=ALI)
    assert r.status_code == 201, r.text
    child_id = uuid.UUID(r.json()["id"])
    family_id = uuid.UUID(r.json()["familyId"])

    r = client.delete(f"{API}/admin/users/{uid}", headers=admin)
    assert r.status_code == 204, r.text

    assert count(client, User, id=uid) == 0
    assert count(client, Child, id=child_id) == 0
    assert count(client, Family, id=family_id) == 0
    assert count(client, RefreshToken, user_id=uid) == 0
    assert count(client, StorageCleanup) >= 1  # the child's files go in the nightly cleanup
    assert ("user.deleted", admin_id, {"role": "parent"}) in audit_for(client, uid)
    # Signed out at once: the access token finds no account, the refresh token is gone.
    assert client.patch(f"{API}/me", headers=parent, json={"name": "x"}).status_code == 401


def test_an_admin_deletes_a_staff_account(client: TestClient) -> None:
    _, admin, _ = make(client, Role.admin)
    uid, _, _ = make(client, Role.physio)
    assert client.delete(f"{API}/admin/users/{uid}", headers=admin).status_code == 204
    assert count(client, User, id=uid) == 0


def test_an_admin_cannot_delete_themselves_and_unknown_is_404(client: TestClient) -> None:
    admin_id, admin, _ = make(client, Role.admin)
    r = client.delete(f"{API}/admin/users/{admin_id}", headers=admin)
    assert (r.status_code, r.json()["title"]) == (409, "cannot_change_self")
    assert count(client, User, id=admin_id) == 1
    r = client.delete(f"{API}/admin/users/{uuid.uuid4()}", headers=admin)
    assert (r.status_code, r.json()["title"]) == (404, "not_found")


def test_only_an_admin_who_did_the_second_step_can_delete(client: TestClient) -> None:
    uid, _, _ = make(client, Role.parent)
    _, other_parent, _ = make(client, Role.parent)
    r = client.delete(f"{API}/admin/users/{uid}", headers=other_parent)
    assert r.status_code == 403
    assert count(client, User, id=uid) == 1
