"""A8.1: the owner shares a child with a therapist by phone or by link; the therapist accepts; stopping cuts access."""

import asyncio
import contextlib
import threading
import uuid
from collections.abc import Awaitable, Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import SessionLocal
from app.main import app
from app.modules.accounts.models import User
from app.modules.children.repository import lock_child
from app.modules.therapists.models import CareLink, ShareStatus, stop_all
from tests.at_once import during
from tests.test_admin_changes import audit_for
from tests.test_billing_plan import on_free, on_pro
from tests.test_children import API, add_child, add_helper, parent
from tests.test_videos_register import run, title

_phones = iter(range(1, 10_000))


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def new_phone() -> str:
    return f"+99891600{next(_phones):04d}"


def sign_in(client: TestClient, phone: str, invite_code: str | None = None) -> tuple[dict[str, str], dict[str, Any]]:
    code = client.post(f"{API}/auth/phone/start", json={"phone": phone}).json()["demoCode"]
    body = {"phone": phone, "code": code, "inviteCode": invite_code}
    got = client.post(f"{API}/auth/phone/verify", json=body).json()
    return {"Authorization": f"Bearer {got['accessToken']}"}, got["user"]


def shared_child(client: TestClient) -> tuple[dict[str, str], str]:
    owner = parent(client)
    child = add_child(client, owner)
    on_pro(client, owner)  # sharing is Pro (A7.2)
    consent = client.put(f"{API}/children/{child}/consents/therapist_share", headers=owner, json={"granted": True})
    assert consent.status_code == 200
    return owner, child


def test_a_phone_invite_the_therapist_accepts_and_the_owner_stops(client: TestClient) -> None:
    owner, child = shared_child(client)
    phone = new_phone()
    sent = client.post(f"{API}/children/{child}/therapists", headers=owner, json={"phone": phone})
    assert sent.status_code == 201, sent.text
    link = sent.json()
    assert (link["status"], link["phone"], link["code"]) == ("invited", phone, None)
    again = client.post(f"{API}/children/{child}/therapists", headers=owner, json={"phone": phone})
    assert title(again) == (409, "already_invited")

    # The invited number signs in for the first time: a therapist account, not a parent with a family.
    therapist, user = sign_in(client, phone)
    assert user["role"] == "therapist"
    assert client.get(f"{API}/children", headers=therapist).json() == []
    invites = client.get(f"{API}/therapist/invites", headers=therapist).json()
    assert [i["id"] for i in invites] == [link["id"]] and invites[0]["childName"] == "Ali"
    assert client.get(f"{API}/therapist/children", headers=therapist).json() == []  # not before accepting

    accepted = client.post(f"{API}/therapist/invites/{link['id']}/accept", headers=therapist)
    assert accepted.status_code == 200 and accepted.json()["id"] == child
    assert [c["id"] for c in client.get(f"{API}/therapist/children", headers=therapist).json()] == [child]
    assert client.get(f"{API}/therapist/children/{child}", headers=therapist).status_code == 200
    assert client.get(f"{API}/therapist/invites", headers=therapist).json() == []
    # A share opens the therapist addresses only, never the family's own.
    assert title(client.get(f"{API}/children/{child}", headers=therapist)) == (404, "not_found")
    assert title(client.get(f"{API}/children/{child}/plan", headers=therapist)) == (404, "not_found")

    seen = client.get(f"{API}/children/{child}/therapists", headers=owner).json()
    assert [(s["status"], s["phone"]) for s in seen] == [("active", phone)]

    # The owner stops the share: the very next request is "not found".
    assert client.delete(f"{API}/children/{child}/therapists/{link['id']}", headers=owner).status_code == 204
    assert title(client.get(f"{API}/therapist/children/{child}", headers=therapist)) == (404, "not_found")
    assert client.get(f"{API}/therapist/children", headers=therapist).json() == []
    assert client.get(f"{API}/children/{child}/therapists", headers=owner).json() == []
    actions = [a for a, _, _ in audit_for(client, uuid.UUID(child))]
    assert {"child.therapist_invited", "child.therapist_accepted", "therapist.child_viewed"} <= set(actions)
    assert actions[-1] == "child.therapist_stopped"


def test_a_link_works_once_and_makes_a_new_number_a_therapist(client: TestClient) -> None:
    owner, child = shared_child(client)
    sent = client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()
    code = sent["code"]
    assert sent["phone"] is None and len(code) >= 20
    assert all(s["code"] is None for s in client.get(f"{API}/children/{child}/therapists", headers=owner).json())

    therapist, user = sign_in(client, new_phone(), invite_code=code)
    assert user["role"] == "therapist"
    accepted = client.post(f"{API}/therapist/invites/accept", headers=therapist, json={"code": code})
    assert accepted.status_code == 200 and accepted.json()["id"] == child

    other, other_user = sign_in(client, new_phone(), invite_code=code)  # a used link makes nobody a therapist
    assert other_user["role"] == "parent"
    assert client.post(f"{API}/therapist/invites/accept", headers=other, json={"code": code}).status_code == 403
    second, _ = sign_in(
        client,
        new_phone(),
        invite_code=client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()["code"],
    )
    assert title(client.post(f"{API}/therapist/invites/accept", headers=second, json={"code": code})) == (
        404,
        "invite_not_found",
    )


def test_only_the_owner_shares_and_only_with_the_consent(client: TestClient) -> None:
    owner = parent(client)
    on_free(client, owner)
    child = add_child(client, owner)
    helper = add_helper(client, owner)
    url = f"{API}/children/{child}/therapists"
    assert title(client.post(url, headers=owner, json={"phone": new_phone()})) == (403, "child_consent_required")
    client.put(f"{API}/children/{child}/consents/therapist_share", headers=owner, json={"granted": True})
    assert title(client.post(url, headers=owner, json={})) == (403, "pro_only")  # Free does not include it (A7.2)
    on_pro(client, owner)
    assert title(client.post(url, headers=helper, json={"phone": new_phone()})) == (403, "owner_only")
    assert client.get(url, headers=helper).status_code == 200  # a helper may see who the child is shared with
    assert title(client.post(url, headers=owner, json={"phone": "123"})) == (422, "invalid_phone")

    # A parent's number cannot be invited as a therapist.
    _, parent_user = sign_in(client, phone := new_phone())
    assert parent_user["role"] == "parent"
    assert title(client.post(url, headers=owner, json={"phone": phone})) == (409, "not_a_therapist")

    for _ in range(5):
        assert client.post(url, headers=owner, json={}).status_code == 201
    assert title(client.post(url, headers=owner, json={})) == (409, "too_many_shares")


def test_taking_back_the_consent_stops_every_share_for_good(client: TestClient) -> None:
    owner, child = shared_child(client)
    code = client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()["code"]
    therapist, _ = sign_in(client, new_phone(), invite_code=code)
    client.post(f"{API}/therapist/invites/accept", headers=therapist, json={"code": code})
    consent = f"{API}/children/{child}/consents/therapist_share"
    client.put(consent, headers=owner, json={"granted": False})
    assert title(client.get(f"{API}/therapist/children/{child}", headers=therapist)) == (404, "not_found")
    client.put(consent, headers=owner, json={"granted": True})  # given again later: the old share stays stopped
    assert title(client.get(f"{API}/therapist/children/{child}", headers=therapist)) == (404, "not_found")
    assert client.get(f"{API}/children/{child}/therapists", headers=owner).json() == []


def test_an_existing_therapist_sees_only_their_own_invites(client: TestClient) -> None:
    owner, child = shared_child(client)
    phone = new_phone()
    link = client.post(f"{API}/children/{child}/therapists", headers=owner, json={"phone": phone}).json()
    therapist, _ = sign_in(client, phone)
    stranger, _ = sign_in(
        client,
        new_phone(),
        invite_code=client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()["code"],
    )
    # The invite was for another number: it does not exist for this therapist.
    assert title(client.post(f"{API}/therapist/invites/{link['id']}/accept", headers=stranger)) == (
        404,
        "invite_not_found",
    )
    assert client.get(f"{API}/therapist/invites", headers=stranger).json() == []
    # A second phone invite to a number that already has a therapist account goes straight to them.
    owner2, child2 = shared_child(client)
    later = client.post(f"{API}/children/{child2}/therapists", headers=owner2, json={"phone": phone}).json()
    assert {i["id"] for i in client.get(f"{API}/therapist/invites", headers=therapist).json()} == {
        link["id"],
        later["id"],
    }
    # Parents never reach the therapist lists.
    assert title(client.get(f"{API}/therapist/children", headers=owner)) == (403, "forbidden")


# B205: an invite that ran out is not open any more.
def ran_out(client: TestClient, *links: str) -> None:
    """The 7 days of these invites (or accepted shares) ended a day ago."""

    async def eight_days_later(db: AsyncSession) -> None:
        ids = [uuid.UUID(link) for link in links]
        past = datetime.now(UTC) - timedelta(days=1)
        await db.execute(update(CareLink).where(CareLink.id.in_(ids)).values(expires_at=past))
        await db.commit()

    run(client, eight_days_later)


def test_an_invite_that_ran_out_does_not_stop_a_new_one(client: TestClient) -> None:
    owner, child = shared_child(client)
    url = f"{API}/children/{child}/therapists"
    email = f"t{uuid.uuid4().hex[:8]}@example.com"
    first = client.post(url, headers=owner, json={"email": email})
    assert first.status_code == 201, first.text
    assert title(client.post(url, headers=owner, json={"email": email})) == (409, "already_invited")
    ran_out(client, first.json()["id"])
    assert client.get(url, headers=owner).json() == []
    again = client.post(url, headers=owner, json={"email": email})
    assert again.status_code == 201, again.text
    assert [s["id"] for s in client.get(url, headers=owner).json()] == [again.json()["id"]]


def test_five_invites_that_ran_out_do_not_stop_the_sixth(client: TestClient) -> None:
    owner, child = shared_child(client)
    links = [invite_link(client, owner, child)["id"] for _ in range(5)]
    assert title(client.post(f"{API}/children/{child}/therapists", headers=owner, json={})) == (409, "too_many_shares")
    ran_out(client, *links)
    assert client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).status_code == 201


def test_two_invites_at_once_do_not_pass_the_limit(client: TestClient) -> None:
    """B225: the fifth invite is made but not committed yet when the sixth comes."""
    owner, child = shared_child(client)
    for _ in range(4):
        invite_link(client, owner, child)

    async def fifth(db: Any) -> None:
        await lock_child(db, uuid.UUID(child))
        db.add(CareLink(child_id=uuid.UUID(child), expires_at=datetime.now(UTC) + timedelta(days=7)))

    url = f"{API}/children/{child}/therapists"
    sixth = during(client, fifth, lambda: client.post(url, headers=owner, json={}))
    assert title(sixth) == (409, "too_many_shares")


def test_an_accepted_share_stays_open_after_the_seven_days(client: TestClient) -> None:
    owner, child = shared_child(client)
    url, phone = f"{API}/children/{child}/therapists", new_phone()
    link = client.post(url, headers=owner, json={"phone": phone}).json()["id"]
    therapist, _ = sign_in(client, phone)
    client.post(f"{API}/therapist/invites/{link}/accept", headers=therapist)
    ran_out(client, link)
    assert [(s["id"], s["status"]) for s in client.get(url, headers=owner).json()] == [(link, "active")]
    assert title(client.post(url, headers=owner, json={"phone": phone})) == (409, "already_invited")


# B204: two things at the same moment. One is done but not committed yet when the therapist accepts.
def accept_during(
    client: TestClient, work: Callable[[AsyncSession], Awaitable[None]], therapist: dict[str, str], code: str
) -> Response:
    done, go_on = threading.Event(), threading.Event()

    async def first() -> None:
        async with SessionLocal() as db:
            await work(db)
            await db.flush()
            done.set()
            await asyncio.to_thread(go_on.wait, 10)
            await db.commit()

    def accept() -> Response:
        return client.post(f"{API}/therapist/invites/accept", headers=therapist, json={"code": code})

    with ThreadPoolExecutor(2) as pool:
        running = pool.submit(client.portal.call, first)  # type: ignore[union-attr]
        assert done.wait(10)
        accepted = pool.submit(accept)
        with contextlib.suppress(TimeoutError):  # it waits for the first one
            accepted.result(timeout=1)
        go_on.set()
        running.result(timeout=10)
        return accepted.result(timeout=10)


def invite_link(client: TestClient, owner: dict[str, str], child: str) -> dict[str, Any]:
    sent: dict[str, Any] = client.post(f"{API}/children/{child}/therapists", headers=owner, json={}).json()
    return sent


async def take(db: AsyncSession, link_id: str, therapist_id: str) -> None:
    """What accepting does."""
    await db.execute(select(User.id).where(User.id == uuid.UUID(therapist_id)).with_for_update(key_share=True))
    link = await db.get(CareLink, uuid.UUID(link_id))
    assert link is not None
    link.therapist_id, link.status, link.accepted_at = uuid.UUID(therapist_id), ShareStatus.active, datetime.now(UTC)


def test_a_share_stopped_while_the_therapist_accepts_stays_stopped(client: TestClient) -> None:
    owner, child = shared_child(client)
    link = invite_link(client, owner, child)
    therapist, _ = sign_in(client, new_phone(), invite_code=link["code"])
    r = accept_during(client, lambda db: stop_all(db, uuid.UUID(child)), therapist, link["code"])
    assert title(r) == (404, "invite_not_found")
    assert title(client.get(f"{API}/therapist/children/{child}", headers=therapist)) == (404, "not_found")
    assert client.get(f"{API}/children/{child}/therapists", headers=owner).json() == []


def test_two_therapists_with_one_code_at_the_same_moment(client: TestClient) -> None:
    owner, child = shared_child(client)
    link = invite_link(client, owner, child)
    first, first_user = sign_in(client, new_phone(), invite_code=link["code"])
    second, _ = sign_in(client, new_phone(), invite_code=link["code"])
    r = accept_during(client, lambda db: take(db, link["id"], first_user["id"]), second, link["code"])
    assert title(r) == (404, "invite_not_found")
    assert client.get(f"{API}/therapist/children/{child}", headers=first).status_code == 200
    assert title(client.get(f"{API}/therapist/children/{child}", headers=second)) == (404, "not_found")


def test_one_therapist_accepting_two_invites_gets_one_share(client: TestClient) -> None:
    owner, child = shared_child(client)
    link, other = invite_link(client, owner, child), invite_link(client, owner, child)
    therapist, user = sign_in(client, new_phone(), invite_code=link["code"])
    r = accept_during(client, lambda db: take(db, link["id"], user["id"]), therapist, other["code"])
    assert title(r) == (409, "already_shared")
    client.delete(f"{API}/children/{child}/therapists/{link['id']}", headers=owner)
    assert title(client.get(f"{API}/therapist/children/{child}", headers=therapist)) == (404, "not_found")
