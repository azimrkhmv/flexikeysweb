"""The addresses of the pilot numbers and the centre links (B113), for our team. The rules are in service.py."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.modules.accounts.access import Admin
from app.modules.pilot import service
from app.modules.pilot.schemas import CenterLinkIn, CenterLinkOut, PilotOut

router = APIRouter(prefix="/admin", tags=["pilot"])


@router.get("/center-links")
async def center_links(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> list[CenterLinkOut]:
    """Every centre link, oldest first, with how many parents signed up through it."""
    return await service.center_links(db)


@router.post("/center-links", status_code=201)
async def add_center_link(
    body: CenterLinkIn, admin: Admin, db: Annotated[AsyncSession, Depends(get_session)]
) -> list[CenterLinkOut]:
    """A new centre link. 422 invalid_ref_code (lowercase letters, digits and "-", 2-32), 409 code_taken."""
    return await service.add_center_link(db, admin, body)


@router.get("/pilot")
async def pilot(_: Admin, db: Annotated[AsyncSession, Depends(get_session)]) -> PilotOut:
    """Sign-ups per day, region and centre link; retained families; quiet families to call (spec 4.3)."""
    return await service.pilot(db)
