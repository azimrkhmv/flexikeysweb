"""A7.1: Free and Pro per family; the first 14 days of Pro for free, once per family (B216). A7.3: paying; an admin
upgrades."""

import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update

from app.core.settings import settings
from app.main import app
from app.modules.accounts.models import FamilyMember, MemberRole, Role
from app.modules.billing.models import FamilyPlan
from app.modules.billing.repository import lock_family_plan
from app.modules.billing.service import extend, status_of
from app.modules.children.models import Child
from tests.at_once import during
from tests.test_admin_changes import make
from tests.test_children import API, add_child, add_helper, parent
from tests.test_videos_register import run, title


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def on_pro(client: TestClient, owner: dict[str, str]) -> None:
    """The owner's family on Pro (its trial), for tests of what Free does not include (A7.2)."""
    assert client.post(f"{API}/family/trial", headers=owner).status_code in (200, 409)


def on_free(client: TestClient, owner: dict[str, str]) -> None:
    """The owner's family on Free, as one that signed up before B216 and never tried Pro."""
    owner_id = uuid.UUID(client.get(f"{API}/me", headers=owner).json()["id"])
    family = select(FamilyMember.family_id).where(
        FamilyMember.user_id == owner_id, FamilyMember.role == MemberRole.owner
    )

    async def no_free_days(db: Any) -> None:
        await db.execute(delete(FamilyPlan).where(FamilyPlan.family_id.in_(family)))
        await db.commit()

    run(client, no_free_days)


def test_the_rules() -> None:
    now = datetime(2026, 10, 1, tzinfo=UTC)
    assert status_of(None, now).model_dump() == {
        "plan": "free", "trial": False, "trial_used": False, "trial_ends_at": None, "paid_until": None,
    }  # fmt: skip
    started = FamilyPlan(trial_started_at=now - timedelta(days=13))
    assert (status_of(started, now).plan, status_of(started, now).trial) == ("pro", True)
    ended = FamilyPlan(trial_started_at=now - timedelta(days=15))
    assert (status_of(ended, now).plan, status_of(ended, now).trial_used) == ("free", True)
    paid = FamilyPlan(trial_started_at=now - timedelta(days=1), paid_until=now + timedelta(days=30))
    assert (status_of(paid, now).plan, status_of(paid, now).trial) == ("pro", False)


def plan(client: TestClient, who: dict[str, str]) -> Any:
    return client.get(f"{API}/family/plan", headers=who)


def test_the_owner_starts_the_trial_once(client: TestClient) -> None:
    owner = parent(client)
    on_free(client, owner)
    child = add_child(client, owner)
    helper = add_helper(client, owner)
    assert plan(client, owner).json()["plan"] == "free"
    assert title(client.post(f"{API}/family/trial", headers=helper)) == (403, "owner_only")
    started = client.post(f"{API}/family/trial", headers=owner).json()
    assert (started["plan"], started["trial"]) == ("pro", True)
    ends = datetime.fromisoformat(started["trialEndsAt"])
    assert timedelta(days=13, hours=23) < ends - datetime.now(UTC) <= timedelta(days=14)
    assert plan(client, helper).json()["plan"] == "pro"  # the whole family
    assert title(client.post(f"{API}/family/trial", headers=owner)) == (409, "trial_used")

    async def fifteen_days_later(db: Any) -> None:
        family = await db.scalar(select(Child.family_id).where(Child.id == uuid.UUID(child)))
        moved = datetime.now(UTC) - timedelta(days=15)
        await db.execute(update(FamilyPlan).where(FamilyPlan.family_id == family).values(trial_started_at=moved))
        await db.commit()

    run(client, fifteen_days_later)
    after = plan(client, owner).json()
    assert (after["plan"], after["trialUsed"]) == ("free", True)


def test_pro_is_free_for_the_first_14_days_after_sign_up(client: TestClient) -> None:
    """B216: nothing to press. Signing up again does not start the days again, and they are used up afterwards."""
    owner = parent(client)  # signed up a moment ago
    first = plan(client, owner).json()
    assert (first["plan"], first["trial"], first["trialUsed"], first["paidUntil"]) == ("pro", True, True, None)
    left = datetime.fromisoformat(first["trialEndsAt"]) - datetime.now(UTC)
    assert timedelta(days=13, hours=23) < left <= timedelta(days=14)

    body = {"region": "tashkent_city", "district": "Chilonzor", "consent": True}
    assert client.patch(f"{API}/me/signup", headers=owner, json=body).status_code == 200
    assert plan(client, owner).json()["trialEndsAt"] == first["trialEndsAt"]
    assert title(client.post(f"{API}/family/trial", headers=owner)) == (409, "trial_used")


def test_staff_have_no_family_plan(client: TestClient) -> None:
    _, admin, _ = make(client, Role.admin)
    assert title(plan(client, admin)) == (404, "no_family")


def test_a_simulated_payment_makes_the_family_pro(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    owner = parent(client)
    add_child(client, owner)
    helper = add_helper(client, owner)

    def pay(who: dict[str, str], months: int, payment: str | None = None) -> Any:
        body = {"paymentId": payment or str(uuid.uuid4()), "months": months}
        return client.post(f"{API}/family/pay", headers=who, json=body)

    assert title(pay(helper, 1)) == (403, "owner_only")
    once = str(uuid.uuid4())
    paid = pay(owner, 1, once).json()
    assert (paid["plan"], paid["trial"]) == ("pro", False)
    first = datetime.fromisoformat(paid["paidUntil"])
    assert pay(owner, 1, once).json()["paidUntil"] == paid["paidUntil"]  # the same message again: no second month
    again = pay(owner, 2).json()
    assert datetime.fromisoformat(again["paidUntil"]) - first == timedelta(days=60)  # added to the end
    assert title(pay(owner, 13)) == (422, "validation_error")
    monkeypatch.setattr(settings, "env", "prod")
    assert title(pay(owner, 1)) == (403, "payments_not_available")


def test_an_admin_upgrades_a_family_by_hand(client: TestClient) -> None:
    owner = parent(client)
    add_child(client, owner)
    me = client.get(f"{API}/me", headers=owner).json()["id"]
    _, admin, _ = make(client, Role.admin)
    done = client.post(f"{API}/admin/users/{me}/pro", headers=admin, json={"days": 30})
    assert done.status_code == 200, done.text
    # The date, not only "pro": the family is on Pro already, in its free days.
    left = datetime.fromisoformat(done.json()["paidUntil"]) - datetime.now(UTC)
    assert timedelta(days=29, hours=23) < left <= timedelta(days=30)
    after = plan(client, owner).json()
    assert (after["plan"], after["trial"], after["paidUntil"]) == ("pro", False, done.json()["paidUntil"])
    assert title(client.post(f"{API}/admin/users/{me}/pro", headers=owner, json={"days": 30})) == (403, "forbidden")
    assert title(client.post(f"{API}/admin/users/{uuid.uuid4()}/pro", headers=admin, json={"days": 30})) == (
        404,
        "no_family",
    )


# ---------------------------------------------------------------- B183: two at the same moment


def family_of_owner(client: TestClient, owner: dict[str, str]) -> uuid.UUID:
    owner_id = uuid.UUID(client.get(f"{API}/me", headers=owner).json()["id"])
    query = select(FamilyMember.family_id).where(FamilyMember.user_id == owner_id)
    family = run(client, lambda db: db.scalar(query))
    assert isinstance(family, uuid.UUID)
    return family


def days_left(answer: Any) -> int:
    """Whole days until Pro ends, rounded."""
    left = datetime.fromisoformat(answer.json()["paidUntil"]) - datetime.now(UTC)
    return round(left / timedelta(days=1))


@pytest.mark.parametrize("has_row", [True, False])
def test_two_payments_at_once_both_count(client: TestClient, has_row: bool) -> None:
    owner = parent(client)
    if not has_row:
        on_free(client, owner)
    family = family_of_owner(client, owner)
    paid = during(
        client,
        lambda db: extend(db, family, timedelta(days=30)),
        lambda: client.post(f"{API}/family/pay", headers=owner, json={"paymentId": str(uuid.uuid4()), "months": 1}),
    )
    assert paid.status_code == 200, paid.text
    assert days_left(paid) == 60
    assert plan(client, owner).json()["paidUntil"] == paid.json()["paidUntil"]


@pytest.mark.parametrize("has_row", [True, False])
def test_a_payment_by_hand_at_once_with_another_keeps_the_later_day(client: TestClient, has_row: bool) -> None:
    owner = parent(client)
    if not has_row:
        on_free(client, owner)
    family = family_of_owner(client, owner)
    _, admin, _ = make(client, Role.admin)
    until = (datetime.now(UTC) + timedelta(days=20)).date().isoformat()
    body = {"amountUzs": 99000, "method": "cash", "paidUntil": until}
    made = during(
        client,
        lambda db: extend(db, family, timedelta(days=60)),
        lambda: client.post(f"{API}/admin/families/{family}/payments", headers=admin, json=body),
    )
    assert made.status_code == 201, made.text
    assert len(made.json()["payments"]) == 1
    assert days_left(plan(client, owner)) == 60


def test_a_payment_waits_for_one_that_has_only_read_the_date(client: TestClient) -> None:
    """The first payment has the row and has written nothing yet: only the lock itself makes the second one wait."""
    owner = parent(client)
    family = family_of_owner(client, owner)
    body = {"paymentId": str(uuid.uuid4()), "months": 1}
    paid = during(
        client,
        lambda db: lock_family_plan(db, family),
        lambda: client.post(f"{API}/family/pay", headers=owner, json=body),
    )
    assert (paid.status_code, days_left(paid)) == (200, 30)


def test_two_presses_on_the_trial_at_once_start_it_once(client: TestClient) -> None:
    owner = parent(client)
    on_free(client, owner)
    family = family_of_owner(client, owner)
    started = datetime.now(UTC) - timedelta(minutes=1)

    async def first_press(db: Any) -> None:
        db.add(FamilyPlan(family_id=family, trial_started_at=started))

    second = during(client, first_press, lambda: client.post(f"{API}/family/trial", headers=owner))
    assert title(second) == (409, "trial_used")
    ends = datetime.fromisoformat(plan(client, owner).json()["trialEndsAt"])
    assert ends == started + timedelta(days=14)
