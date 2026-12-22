"""A10.4: booking, confirm and cancel, in person or online; the database makes a double booking impossible."""

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.main import app
from app.modules.places.models import Booking, BookingMode, BookingStatus, Slot
from tests.at_once import during
from tests.test_children import API, add_child, parent
from tests.test_clinic_slots import clinic_with_place, soon
from tests.test_videos_register import run, title


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def published(client: TestClient, **extra: Any) -> tuple[dict[str, str], str, str]:
    clinic, place = clinic_with_place(client)
    body = {"startsAt": soon(26), "minutes": 30, **extra}
    slot = client.post(f"{API}/clinic/places/{place}/slots", headers=clinic, json=body).json()
    return clinic, place, slot["id"]


def test_book_confirm_and_cancel(client: TestClient) -> None:
    clinic, place, slot = published(client, online=True)
    owner = parent(client)
    child = add_child(client, owner)
    assert [s["id"] for s in client.get(f"{API}/places/{place}/slots", headers=owner).json()] == [slot]
    booked = client.post(f"{API}/children/{child}/bookings", headers=owner, json={"slotId": slot, "mode": "online"})
    assert booked.status_code == 201, booked.text
    b = booked.json()
    assert (b["status"], b["placeId"], b["slotId"]) == ("booked", place, slot)
    assert client.get(f"{API}/places/{place}/slots", headers=owner).json() == []  # taken: no longer listed

    other = parent(client)
    second = client.post(
        f"{API}/children/{add_child(client, other)}/bookings", headers=other, json={"slotId": slot, "mode": "online"}
    )
    assert title(second) == (409, "slot_taken")

    seen = client.get(f"{API}/clinic/places/{place}/bookings", headers=clinic).json()
    assert [(x["childName"], x["status"]) for x in seen] == [("Ali", "booked")] and seen[0]["parentPhone"]
    confirm = f"{API}/clinic/bookings/{b['id']}/confirm"
    assert title(client.post(confirm, headers=clinic, json={})) == (422, "online_link_needed")
    ok = client.post(confirm, headers=clinic, json={"onlineLink": "https://meet.example/x"}).json()
    assert (ok["status"], ok["onlineLink"]) == ("confirmed", "https://meet.example/x")
    assert title(client.delete(f"{API}/clinic/places/{place}/slots/{slot}", headers=clinic)) == (409, "slot_booked")

    cancelled = client.post(f"{API}/children/{child}/bookings/{b['id']}/cancel", headers=owner).json()
    assert (cancelled["status"], cancelled["cancelledBy"]) == ("cancelled", "family")
    assert [s["id"] for s in client.get(f"{API}/places/{place}/slots", headers=owner).json()] == [slot]  # free again
    again = client.post(f"{API}/children/{child}/bookings", headers=owner, json={"slotId": slot, "mode": "online"})
    assert again.status_code == 201


def test_the_database_refuses_a_second_booking(client: TestClient) -> None:
    _, _, slot = published(client)
    owner = parent(client)
    child = uuid.UUID(add_child(client, owner))

    async def twice(db: Any) -> None:
        db.add(Booking(slot_id=uuid.UUID(slot), child_id=child, mode=BookingMode.in_person))
        await db.flush()
        db.add(Booking(slot_id=uuid.UUID(slot), child_id=child, mode=BookingMode.in_person))
        await db.flush()

    with pytest.raises(IntegrityError):
        run(client, twice)


def test_modes_and_other_clinics(client: TestClient) -> None:
    clinic, _, slot = published(client)  # in person only
    owner = parent(client)
    child = add_child(client, owner)
    url = f"{API}/children/{child}/bookings"
    assert title(client.post(url, headers=owner, json={"slotId": slot, "mode": "online"})) == (422, "mode_not_offered")
    assert title(client.post(url, headers=owner, json={"slotId": str(uuid.uuid4()), "mode": "in_person"})) == (
        422,
        "slot_gone",
    )
    b = client.post(url, headers=owner, json={"slotId": slot, "mode": "in_person"}).json()
    stranger, _ = clinic_with_place(client)
    assert title(client.post(f"{API}/clinic/bookings/{b['id']}/confirm", headers=stranger, json={})) == (
        404,
        "not_found",
    )
    assert title(client.post(f"{API}/clinic/bookings/{b['id']}/cancel", headers=stranger)) == (404, "not_found")
    done = client.post(f"{API}/clinic/bookings/{b['id']}/cancel", headers=clinic).json()
    assert (done["status"], done["cancelledBy"]) == ("cancelled", "clinic")
    assert [x["status"] for x in client.get(url, headers=owner).json()] == ["cancelled"]


# ---------------------------------------------------------------- B192: the visit stays, and two at the same moment


def book(client: TestClient, owner: dict[str, str], child: str, slot: str) -> Any:
    return client.post(f"{API}/children/{child}/bookings", headers=owner, json={"slotId": slot, "mode": "in_person"})


def visits(client: TestClient, owner: dict[str, str], child: str) -> list[tuple[str, str]]:
    got = client.get(f"{API}/children/{child}/bookings", headers=owner).json()
    return [(b["id"], b["status"]) for b in got]


def test_a_cancelled_visit_stays_in_the_list_when_the_clinic_takes_the_time_back(client: TestClient) -> None:
    clinic, place = clinic_with_place(client)
    slots, body = f"{API}/clinic/places/{place}/slots", {"startsAt": soon(26), "minutes": 30}
    slot = client.post(slots, headers=clinic, json=body).json()["id"]
    owner = parent(client)
    child = add_child(client, owner)
    b = book(client, owner, child, slot).json()["id"]
    client.post(f"{API}/children/{child}/bookings/{b}/cancel", headers=owner)

    assert client.delete(f"{slots}/{slot}", headers=clinic).status_code == 204
    assert visits(client, owner, child) == [(b, "cancelled")]
    seen = client.get(f"{API}/clinic/places/{place}/bookings", headers=clinic).json()
    assert [(x["id"], x["status"]) for x in seen] == [(b, "cancelled")]
    # For everything else the time is gone.
    assert client.get(slots, headers=clinic).json() == []
    assert client.get(f"{API}/places/{place}/slots", headers=owner).json() == []
    assert title(book(client, owner, child, slot)) == (422, "slot_gone")
    assert title(client.delete(f"{slots}/{slot}", headers=clinic)) == (404, "not_found")
    again = client.post(slots, headers=clinic, json=body)  # the same hour can be published again
    assert again.status_code == 201, again.text
    assert [s["id"] for s in client.get(slots, headers=clinic).json()] == [again.json()["id"]]


def test_a_visit_cancelled_while_the_clinic_confirms_stays_cancelled(client: TestClient) -> None:
    clinic, _, slot = published(client)
    owner = parent(client)
    child = add_child(client, owner)
    b = book(client, owner, child, slot).json()["id"]

    async def family_cancels(db: Any) -> None:
        booking = await db.get(Booking, uuid.UUID(b))
        booking.status, booking.cancelled_by = BookingStatus.cancelled, "family"

    confirmed = during(
        client, family_cancels, lambda: client.post(f"{API}/clinic/bookings/{b}/confirm", headers=clinic, json={})
    )
    assert title(confirmed) == (409, "booking_cancelled")
    assert visits(client, owner, child) == [(b, "cancelled")]


async def take_slot(db: Any, slot: str) -> Slot:
    """What booking and deleting a time both do first."""
    found = await db.scalar(select(Slot).where(Slot.id == uuid.UUID(slot)).with_for_update(key_share=True))
    assert isinstance(found, Slot)
    return found


def test_a_time_booked_while_the_clinic_deletes_it_stays(client: TestClient) -> None:
    clinic, place, slot = published(client)
    owner = parent(client)
    child = add_child(client, owner)

    async def family_books(db: Any) -> None:
        await take_slot(db, slot)
        db.add(Booking(slot_id=uuid.UUID(slot), child_id=uuid.UUID(child), mode=BookingMode.in_person))

    url = f"{API}/clinic/places/{place}/slots/{slot}"
    assert title(during(client, family_books, lambda: client.delete(url, headers=clinic))) == (409, "slot_booked")
    assert [status for _, status in visits(client, owner, child)] == ["booked"]


def test_a_time_deleted_while_a_family_books_it_is_gone(client: TestClient) -> None:
    _, _, slot = published(client)
    owner = parent(client)
    child = add_child(client, owner)

    async def clinic_deletes(db: Any) -> None:
        (await take_slot(db, slot)).removed_at = datetime.now(UTC)

    assert title(during(client, clinic_deletes, lambda: book(client, owner, child, slot))) == (422, "slot_gone")
    assert visits(client, owner, child) == []
