"""A child's consents. Only the family's owner gives or takes them back; family members can see them.

Every feature that needs one calls `require_consent` at the moment of use, so taking a consent back stops that use
right away:
- health: storing and using health answers (intake, A2.4-A2.5) and the plan's health filters. Taking it back deletes
  the answers and makes the plan games only (B186);
- movement_videos: movement and feedback clips (A8.3);
- therapist_share: a therapist seeing the child (A8.1);
- voice_recording: the parent's own recorded voice on My Voice cards (G8). Taking it back deletes the recordings.
"""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.modules.children import repository
from app.modules.children.models import ConsentKind


async def has_consent(db: AsyncSession, child_id: uuid.UUID, kind: ConsentKind) -> bool:
    """For code that goes another way without the consent, instead of stopping with an error."""
    return await repository.consent_granted(db, child_id, kind)


async def require_consent(db: AsyncSession, child_id: uuid.UUID, kind: ConsentKind) -> None:
    """Call this before any use that needs the consent. Not given (or taken back) -> 403."""
    if not await has_consent(db, child_id, kind):
        raise AppError(403, "child_consent_required", consent=kind.value)
