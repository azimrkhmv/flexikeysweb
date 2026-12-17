"""The consents page of a child: seeing the consents, giving one, taking one back. It stands apart from consents.py,
which every module asks: a changed health consent makes a new plan, and the plan itself asks consents.py."""

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.schemas import ApiModel
from app.modules.audit import service as audit
from app.modules.auth.session import CurrentUser
from app.modules.children.models import ChildConsent, ConsentKind
from app.modules.children.service import get_visible_child, require_owner
from app.modules.play.models import forget_voices
from app.modules.therapists.form import rebuild_plan
from app.modules.therapists.models import stop_all

router = APIRouter(prefix="/children", tags=["children"])


class Consents(ApiModel):
    health: bool
    movement_videos: bool
    therapist_share: bool
    voice_recording: bool


class ConsentChange(ApiModel):
    granted: bool


async def _consents(db: AsyncSession, child_id: uuid.UUID) -> Consents:
    rows = await db.execute(select(ChildConsent.kind, ChildConsent.granted).where(ChildConsent.child_id == child_id))
    state = {kind.value: False for kind in ConsentKind} | {k.value: g for k, g in rows}
    return Consents(**state)


@router.get("/{child_id}/consents")
async def get_consents(
    child_id: uuid.UUID, user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]
) -> Consents:
    await get_visible_child(db, user, child_id)
    return await _consents(db, child_id)


@router.put("/{child_id}/consents/{kind}")
async def set_consent(
    child_id: uuid.UUID,
    kind: ConsentKind,
    body: ConsentChange,
    user: CurrentUser,
    db: Annotated[AsyncSession, Depends(get_session)],
) -> Consents:
    """Give or take back one consent. Owner only."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    row = await db.scalar(select(ChildConsent).where(ChildConsent.child_id == child_id, ChildConsent.kind == kind))
    now = datetime.now(UTC)
    if row is None:
        db.add(ChildConsent(child_id=child_id, kind=kind, granted=body.granted, changed_at=now, changed_by=user.id))
    elif row.granted != body.granted:
        row.granted, row.changed_at, row.changed_by = body.granted, now, user.id
    else:
        return await _consents(db, child_id)  # no change, nothing to log
    if kind == ConsentKind.therapist_share and not body.granted:
        await stop_all(db, child_id)
    if kind == ConsentKind.voice_recording and not body.granted:
        await forget_voices(db, child_id)
    if kind == ConsentKind.health and row is not None:  # without it games only (spec §4, rule 2)
        await db.flush()  # the new plan must see the changed consent
        await rebuild_plan(db, child_id)
    audit.record(db, user.id, f"child.consent_{'given' if body.granted else 'withdrawn'}", child_id, kind=kind.value)
    await db.commit()
    return await _consents(db, child_id)
