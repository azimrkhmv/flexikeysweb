"""The pilot, for the sign-up step: the centre link behind a ref code (B113)."""

import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.pilot.models import CenterLink

CODE = re.compile(r"^[a-z0-9][a-z0-9-]{1,31}$")


def clean_code(raw: str | None) -> str | None:
    """A ref code as the website sends it: trimmed, lowercase; None if it cannot be one."""
    code = (raw or "").strip().lower()
    return code if CODE.fullmatch(code) else None


async def link_for(db: AsyncSession, raw: str | None) -> CenterLink | None:
    code = clean_code(raw)
    return (await db.execute(select(CenterLink).where(CenterLink.code == code))).scalar_one_or_none() if code else None
