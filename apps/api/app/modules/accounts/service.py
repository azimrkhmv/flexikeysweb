"""Accounts, for the other modules: a region and its district are checked in one place."""

import json
from pathlib import Path

from app.core.errors import AppError

# Region ids and their districts, copied from the website (apps/web/src/content/backend/districts.json).
_REGIONS: dict[str, set[str]] = {
    r["id"]: set(r["districts"])
    for r in json.loads((Path(__file__).parents[2] / "content" / "districts.json").read_text("utf-8"))
}


def check_place(region: str | None, district: str | None) -> None:
    """A region on its own is fine (B113: an older account asked only for its region); a district needs its region."""
    if region is None and district is None:
        return
    if region not in _REGIONS or (district is not None and district not in _REGIONS[region]):
        raise AppError(422, "invalid_district")
