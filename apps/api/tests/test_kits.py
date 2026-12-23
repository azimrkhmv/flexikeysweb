"""A11.1: the Home Kit box, ordered by the family's owner, by courier or pickup; our team moves the order from placed
to delivered. Placeholder price and items until G3."""

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.accounts.models import Role
from app.modules.kits.service import forget_deleted_families, load_kits
from tests.test_admin_changes import make
from tests.test_children import API, add_child, add_helper, parent
from tests.test_places_admin import PLACE
from tests.test_videos_register import run, title

ORDERS = f"{API}/family/kit-orders"


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        run(c, load_kits)
        yield c


def courier(child: str, **extra: Any) -> dict[str, Any]:
    return {
        "productSlug": "standard", "childId": child, "delivery": "courier", "region": "tashkent_city",
        "district": "Chilonzor", "address": "Bunyodkor 1, kv 5", "phone": "+998 90 123 45 67", "allergy": "no",
        **extra,
    }  # fmt: skip


def test_an_order_goes_from_placed_to_delivered(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    (kit,) = client.get(f"{API}/kits", headers=owner).json()
    assert kit["slug"] == "standard" and kit["priceSom"] > 0 and "putty" in kit["items"]

    made = client.post(ORDERS, headers=owner, json=courier(child))
    assert made.status_code == 201, made.text
    order = made.json()
    assert (order["status"], order["phone"], order["priceSom"]) == ("placed", "+998901234567", kit["priceSom"])
    helper = add_helper(client, owner)
    assert [o["id"] for o in client.get(ORDERS, headers=helper).json()] == [order["id"]]  # the family sees it

    _, admin, _ = make(client, Role.admin)
    assert order["id"] in [o["id"] for o in client.get(f"{API}/admin/kit-orders", headers=admin).json()]
    url = f"{API}/admin/kit-orders/{order['id']}"
    assert title(client.patch(url, headers=admin, json={"status": "delivered"})) == (409, "invalid_status_change")
    for step in ("confirmed", "shipped", "delivered"):
        assert client.patch(url, headers=admin, json={"status": step}).json()["status"] == step
    assert title(client.patch(url, headers=admin, json={"status": "cancelled"})) == (409, "invalid_status_change")
    assert title(client.post(f"{ORDERS}/{order['id']}/cancel", headers=owner)) == (409, "too_late")


def test_what_an_order_needs(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    assert title(client.post(ORDERS, headers=owner, json=courier(child, address=" "))) == (422, "address_needed")
    assert title(client.post(ORDERS, headers=owner, json=courier(child, phone="12"))) == (422, "invalid_phone")
    assert title(client.post(ORDERS, headers=owner, json=courier(child, district="Nowhere"))) == (
        422,
        "invalid_district",
    )
    assert title(client.post(ORDERS, headers=owner, json=courier(child, productSlug="gold"))) == (422, "unknown_kit")
    pickup = courier(child, delivery="pickup", address=None)
    assert title(client.post(ORDERS, headers=owner, json=pickup)) == (422, "unknown_place")
    _, admin, _ = make(client, Role.admin)
    place = client.post(f"{API}/admin/places", headers=admin, json=PLACE).json()
    made = client.post(ORDERS, headers=owner, json={**pickup, "pickupPlaceId": place["id"]}).json()
    assert (made["delivery"], made["pickupPlaceId"], made["address"]) == ("pickup", place["id"], None)
    # The owner cancels while it is still placed.
    assert client.post(f"{ORDERS}/{made['id']}/cancel", headers=owner).json()["status"] == "cancelled"


def test_only_the_owner_orders_for_their_own_child(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    helper = add_helper(client, owner)
    assert title(client.post(ORDERS, headers=helper, json=courier(child))) == (403, "owner_only")
    stranger = parent(client)
    add_child(client, stranger)
    assert title(client.post(ORDERS, headers=stranger, json=courier(child))) == (404, "not_found")
    order = client.post(ORDERS, headers=owner, json=courier(child)).json()
    assert title(client.post(f"{ORDERS}/{order['id']}/cancel", headers=stranger)) == (404, "not_found")
    assert client.get(ORDERS, headers=stranger).json() == []
    assert title(client.get(f"{API}/admin/kit-orders", headers=owner)) == (403, "forbidden")


def test_no_order_without_the_allergy_answer(client: TestClient) -> None:
    """A11.2: P17a must be answered; a "yes" names the materials, and our team checks them before confirming."""
    owner = parent(client)
    child = add_child(client, owner)
    for missing in ({"allergy": None}, {"allergy": "yes"}, {"allergy": "yes", "allergyWhich": " "}):
        assert title(client.post(ORDERS, headers=owner, json=courier(child, **missing))) == (422, "allergy_needed")
    order = client.post(ORDERS, headers=owner, json=courier(child, allergy="yes", allergyWhich="latex")).json()
    assert (order["allergy"], order["allergyWhich"], order["allergyChecked"]) == ("yes", "latex", False)

    _, admin, _ = make(client, Role.admin)
    url = f"{API}/admin/kit-orders/{order['id']}"
    assert title(client.patch(url, headers=admin, json={"status": "confirmed"})) == (409, "allergy_not_checked")
    done = client.patch(url, headers=admin, json={"status": "confirmed", "allergyChecked": True}).json()
    assert (done["status"], done["allergyChecked"]) == ("confirmed", True)


def test_a_deleted_family_is_forgotten_once_its_order_is_finished(client: TestClient) -> None:
    """B187: the order stays for accounting, without the phone, the address and the allergy answer."""
    _, admin, _ = make(client, Role.admin)
    owner, other = parent(client), parent(client)
    ask = {"allergy": "yes", "allergyWhich": "latex"}
    gone = client.post(ORDERS, headers=owner, json=courier(add_child(client, owner), **ask)).json()["id"]
    kept = client.post(ORDERS, headers=other, json=courier(add_child(client, other), **ask)).json()["id"]
    assert client.post(f"{ORDERS}/{kept}/cancel", headers=other).status_code == 200  # finished, but the family is there
    assert client.delete(f"{API}/me", headers=owner).status_code == 204

    def look(order: str) -> Any:
        run(client, forget_deleted_families)
        return next(o for o in client.get(f"{API}/admin/kit-orders", headers=admin).json() if o["id"] == order)

    assert look(gone)["phone"] == "+998901234567" and look(gone)["allergyWhich"] == "latex"  # the box is still to come
    client.patch(f"{API}/admin/kit-orders/{gone}", headers=admin, json={"status": "cancelled"})
    after = look(gone)
    assert (after["phone"], after["address"], after["allergyWhich"]) == ("", None, None)
    assert after["priceSom"] > 0 and after["items"] and after["status"] == "cancelled"
    assert look(kept)["phone"] == "+998901234567" and look(kept)["allergyWhich"] == "latex"
