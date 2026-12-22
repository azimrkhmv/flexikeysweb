"""Movement and feedback clips (A8.3).

The family: get an upload link, add the clip, watch their own clips with the replies, delete any clip (the file goes
too). Adding needs the child's `movement_videos` consent.
The therapist: watch the clips of a child shared with them, and reply. Only while the share is active and the consent
is given; every time a therapist opens the clips it goes into the audit log.
"""

import logging
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.errors import AppError
from app.core.settings import settings
from app.modules.accounts.models import User
from app.modules.audit import service as audit
from app.modules.billing.service import require_pro
from app.modules.children.consents import has_consent, require_consent
from app.modules.children.models import ConsentKind
from app.modules.children.service import get_visible_child, lock_child
from app.modules.clips import repository
from app.modules.clips.models import Clip, ClipKind, ClipReply
from app.modules.clips.schemas import ClipIn, ClipOut, ClipUpload, ReplyIn, ReplyOut
from app.modules.privacy.models import StorageCleanup
from app.modules.therapists.service import get_shared_child
from app.modules.videos.models import Exercise

log = logging.getLogger("app.clips")
MAX = {ClipKind.movement: 3, ClipKind.feedback: 30}  # P40: up to 3 movement clips


async def _clips(db: AsyncSession, child_id: uuid.UUID) -> list[ClipOut]:
    """The same list for the family and the therapist; the caller has checked who may see it."""
    clips = await repository.clips_of(db, child_id)
    replies: dict[uuid.UUID, list[ReplyOut]] = {}
    for r, name in await repository.replies_to(db, [c.id for c in clips]):
        replies.setdefault(r.clip_id, []).append(ReplyOut(therapist_name=name, text=r.text, at=r.created_at))
    return [
        ClipOut(
            id=c.id,
            kind=c.kind,
            exercise_id=c.exercise_id,
            url=storage.download_url(c.storage_key),
            created_at=c.created_at,
            replies=replies.get(c.id, []),
        )
        for c in clips
    ]


# ---------------------------------------------------------------- the family


async def upload_link(db: AsyncSession, user: User, child_id: uuid.UUID) -> ClipUpload:
    """The consent is asked before the file leaves the phone, not only when the clip is added."""
    await get_visible_child(db, user, child_id)
    await require_consent(db, child_id, ConsentKind.movement_videos)
    key = f"children/{child_id}/clips/{uuid.uuid4()}"
    return ClipUpload(storage_key=key, upload_url=storage.upload_url(key))


async def add_clip(db: AsyncSession, user: User, child_id: uuid.UUID, body: ClipIn) -> ClipOut:
    """Only a file that really was uploaded, and under this child's own folder. The same request sent again (the first
    answer got lost) gives the clip that is there already."""
    await get_visible_child(db, user, child_id)
    await require_consent(db, child_id, ConsentKind.movement_videos)
    own_file = body.storage_key.startswith(f"children/{child_id}/clips/")  # product rule 6
    if not (own_file and storage.exists(body.storage_key)):
        raise AppError(422, "unknown_file")
    if body.kind == ClipKind.feedback:
        await require_pro(db, child_id, free_allows=settings.free_therapist_sharing)
        if body.exercise_id is None or await db.get(Exercise, body.exercise_id) is None:
            raise AppError(422, "unknown_exercise")
    elif body.exercise_id is not None:
        raise AppError(422, "unknown_exercise")  # a movement clip is not about one exercise
    await lock_child(db, child_id)  # two requests at once: one clip per file, and never more than the limit
    clip = await repository.clip_of_file(db, child_id, body.storage_key)
    if clip is None:
        if await repository.clip_count(db, child_id, body.kind) >= MAX[body.kind]:
            raise AppError(409, "too_many_clips", max=MAX[body.kind])
        clip = Clip(child_id=child_id, uploaded_by=user.id, **body.model_dump())
        db.add(clip)
    elif (clip.kind, clip.exercise_id) != (body.kind, body.exercise_id):
        raise AppError(422, "unknown_file")  # one file, one clip: deleting it must not empty another one
    await db.commit()
    return next(c for c in await _clips(db, child_id) if c.id == clip.id)


async def family_clips(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[ClipOut]:
    """Without asking for the consent: the family can still see and delete its clips after taking it back."""
    await get_visible_child(db, user, child_id)
    return await _clips(db, child_id)


async def delete_clip(db: AsyncSession, user: User, child_id: uuid.UUID, clip_id: uuid.UUID) -> None:
    """The row first, then the file: a storage that does not answer must not keep the clip visible."""
    await get_visible_child(db, user, child_id)
    clip = await db.get(Clip, clip_id)
    if clip is None or clip.child_id != child_id:  # product rule 6
        raise AppError(404, "not_found")
    key = clip.storage_key
    await db.delete(clip)
    audit.record(db, user.id, "clip.deleted", child_id, clip=str(clip_id))
    await db.commit()
    try:
        storage.remove(key)
    except Exception as e:  # the clip is already gone for everyone; never leave its file behind for good
        log.warning("clip file not removed, left for the nightly cleanup: %s", type(e).__name__)
        db.add(StorageCleanup(prefix=key))
        await db.commit()


# ---------------------------------------------------------------- the therapist


async def _shared_with_clips(db: AsyncSession, user: User, child_id: uuid.UUID) -> None:
    """A shared child whose parent allows movement videos; 404 otherwise, as if there were no child."""
    await get_shared_child(db, user, child_id)
    if not await has_consent(db, child_id, ConsentKind.movement_videos):  # product rule 6
        raise AppError(404, "not_found")


async def therapist_clips(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[ClipOut]:
    """The view is in the audit log before the list is read, so that no view is missing there."""
    await _shared_with_clips(db, user, child_id)
    audit.record(db, user.id, "therapist.clips_viewed", child_id)
    await db.commit()
    return await _clips(db, child_id)


async def reply(db: AsyncSession, user: User, child_id: uuid.UUID, clip_id: uuid.UUID, body: ReplyIn) -> ReplyOut:
    """The family reads it under the clip."""
    await _shared_with_clips(db, user, child_id)
    clip = await db.get(Clip, clip_id)
    if clip is None or clip.child_id != child_id:  # product rule 6
        raise AppError(404, "not_found")
    r = ClipReply(clip_id=clip_id, therapist_id=user.id, text=body.text)
    db.add(r)
    await db.commit()
    await db.refresh(r)  # created_at comes from the database
    return ReplyOut(therapist_name=user.name, text=r.text, at=r.created_at)
