"""Home Kits, for the server commands: the boxes of app/content/kits.json."""

import json
from pathlib import Path

from sqlalchemy import func, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.kits.models import KitProduct

KITS = Path(__file__).parents[2] / "content" / "kits.json"


async def load_kits(db: AsyncSession) -> int:
    """Add or update every box of kits.json; one that left the file stays, inactive (old orders name it)."""
    rows = [
        {"slug": k["slug"], "name": k["name"], "items": k["items"], "price_som": k["priceSom"], "active": True}
        for k in json.loads(KITS.read_text())["kits"]
    ]
    stmt = insert(KitProduct).values(rows)
    changed = {c: stmt.excluded[c] for c in ("name", "items", "price_som", "active")}
    await db.execute(stmt.on_conflict_do_update(index_elements=["slug"], set_=changed | {"updated_at": func.now()}))
    await db.execute(update(KitProduct).where(KitProduct.slug.not_in([r["slug"] for r in rows])).values(active=False))
    await db.commit()
    return len(rows)
