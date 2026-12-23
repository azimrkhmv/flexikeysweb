"""The consents page of a child: seeing the consents, giving one, taking one back. It stands apart from consents.py,
which every module asks: a changed health consent makes a new plan, and the plan itself asks consents.py."""

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import User
from app.modules.audit import service as audit
from app.modules.children import repository
from app.modules.children.models import ChildConsent, ConsentKind
from app.modules.children.schemas import ConsentChange, Consents
from app.modules.children.service import get_visible_child, require_owner
from app.modules.intake.health import ask_again, forget_health_answers
from app.modules.play.models import forget_voices
from app.modules.therapists.form import rebuild_plan
from app.modules.therapists.models import stop_all


async def _consents(db: AsyncSession, child_id: uuid.UUID) -> Consents:
    """All four: one that was never asked is a no."""
    rows = await repository.consent_states(db, child_id)
    state = {kind.value: False for kind in ConsentKind} | {k.value: g for k, g in rows}
    return Consents(**state)


async def get_consents(db: AsyncSession, user: User, child_id: uuid.UUID) -> Consents:
    """A helper sees them too, only the owner changes them."""
    await get_visible_child(db, user, child_id)
    return await _consents(db, child_id)


async def set_consent(
    db: AsyncSession, user: User, child_id: uuid.UUID, kind: ConsentKind, body: ConsentChange
) -> Consents:
    """What follows from the change (sharing, recordings, plan) is in the same commit, so that it is never half done."""
    child = await get_visible_child(db, user, child_id)
    await require_owner(db, user, child.family_id)
    if kind == ConsentKind.health:
        await repository.lock_child(db, child_id)
    row = await repository.consent_row(db, child_id, kind)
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
        if body.granted:
            await ask_again(db, child_id)
        else:
            await forget_health_answers(db, child_id)
        await db.flush()
        await rebuild_plan(db, child_id)
    audit.record(db, user.id, f"child.consent_{'given' if body.granted else 'withdrawn'}", child_id, kind=kind.value)
    await db.commit()
    return await _consents(db, child_id)
