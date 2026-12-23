"""A5.7: the next 7 days of videos, with links that work for 7 days, so they can be saved and played offline."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from app.modules.accounts.models import Role
from app.modules.videos.models import Video, VideoLang, servable
from tests.test_admin_changes import make
from tests.test_children import API, parent
from tests.test_plan_create import approved_putty  # noqa: F401 (fixture)
from tests.test_plan_read import family_with_plan, move_start
from tests.test_storage import bucket  # noqa: F401 (makes the test bucket)
from tests.test_today_done import putty_days
from tests.test_videos_register import run, title
from tests.test_videos_review import decide


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


def putty_videos(client: TestClient, who: dict[str, str], child: str, **params: str) -> list[dict[str, Any]]:
    """Only of this file's exercise: another test may have left an approved video of another one."""
    got = client.get(f"{API}/children/{child}/videos", headers=who, params=params).json()
    return [v for v in got if v["exerciseId"] == "putty_squeeze"]


def test_the_week_of_videos_with_7_day_links(client: TestClient, approved_putty: None) -> None:  # noqa: F811
    owner, child = family_with_plan(client)
    days = putty_days(client, owner, child)
    move_start(client, child, days[0] + 7)  # a week after the first putty day: putty is not in the coming 7 days
    later = [d for d in days if days[0] + 7 <= d < days[0] + 14]
    assert (len(putty_videos(client, owner, child)) == 1) == bool(later)  # the child's language: Uzbek

    move_start(client, child, days[0])  # today is a putty day
    (video,) = putty_videos(client, owner, child, lang="uz")
    assert video["lang"] == "uz"
    assert parse_qs(urlparse(video["url"]).query)["X-Amz-Expires"] == [str(7 * 24 * 3600)]
    expires = datetime.fromisoformat(video["expiresAt"])
    assert timedelta(days=6, hours=23) < expires - datetime.now(UTC) <= timedelta(days=7)
    assert httpx2.get(video["url"]).status_code == 200  # the file itself downloads with the link

    (again,) = putty_videos(client, owner, child)
    assert again["cacheKey"] == video["cacheKey"]  # same file, same key: no second download
    assert putty_videos(client, owner, child, lang="en") == []  # not approved


def test_an_approval_taken_back_ends_the_offline_video(client: TestClient, approved_putty: None) -> None:  # noqa: F811
    """Product rule 3, also for a plan that was made while the video was approved."""
    owner, child = family_with_plan(client)
    move_start(client, child, putty_days(client, owner, child)[0])  # today is a putty day
    assert len(putty_videos(client, owner, child)) == 1
    query = select(Video.id).where(Video.exercise_id == "putty_squeeze", Video.lang == VideoLang.uz, servable())
    video = run(client, lambda db: db.scalar(query))
    _, physio, _ = make(client, Role.physio)
    assert decide(client, physio, str(video), "changes_requested", "Slower, please").status_code == 200
    assert putty_videos(client, owner, child) == []


def test_only_the_family(client: TestClient) -> None:
    _, child = family_with_plan(client)
    assert title(client.get(f"{API}/children/{child}/videos", headers=parent(client))) == (404, "not_found")
