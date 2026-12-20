"""The database queries for the export, for deleting an account and for the nightly file cleanup."""

import uuid
from typing import Any

from sqlalchemy import Table, delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import Base
from app.modules.accounts.models import Family, FamilyMember, MemberRole
from app.modules.children.models import Child
from app.modules.intake.models import IntakeAnswer
from app.modules.play.models import VoiceCard
from app.modules.privacy.models import StorageCleanup


async def child_row(db: AsyncSession, child_id: uuid.UUID) -> dict[str, Any]:
    """Every column, by the name it has in the database, like the other tables of the export."""
    children = Base.metadata.tables["children"]
    query = select(children).where(children.c.id == child_id)
    return dict((await db.execute(query)).mappings().one())


async def rows_about(
    db: AsyncSession,
    table: Table,
    parent: Table | None,
    child_id: uuid.UUID,
    user_id: uuid.UUID,
    parent_ids: list[Any],
) -> list[dict[str, Any]]:
    """The rows about the child that this person may have: by `child_id`, or under one of the parent rows."""
    if parent is None:
        query = select(table).where(table.c.child_id == child_id)
        if table.name == "therapist_answers":  # product rule 1: section L holds scores and percentages
            query = query.where(table.c.question_id != "L")
        if table.name == "chats":  # the helper's and the therapist's own chats stay theirs; so do the messages
            query = query.where(table.c.user_id == user_id)
    else:
        fk = next(fk for fk in table.foreign_keys if fk.column.table is parent)
        query = select(table).where(fk.parent.in_(parent_ids))
    return [dict(r) for r in (await db.execute(query)).mappings()]


# ---------------------------------------------------------------- deleting


async def owned_family(db: AsyncSession, user_id: uuid.UUID) -> uuid.UUID | None:
    """The family that goes with the account, not one where this person only helps."""
    query = select(FamilyMember.family_id).where(FamilyMember.user_id == user_id, FamilyMember.role == MemberRole.owner)
    return await db.scalar(query)


async def child_ids(db: AsyncSession, family_id: uuid.UUID) -> list[uuid.UUID]:
    """Their files are found by the child's id."""
    query = select(Child.id).where(Child.family_id == family_id)
    return list(await db.scalars(query))


async def remove_children(db: AsyncSession, family_id: uuid.UUID) -> None:
    """With everything about them (ON DELETE CASCADE)."""
    await db.execute(delete(Child).where(Child.family_id == family_id))


async def remove_family(db: AsyncSession, family_id: uuid.UUID) -> None:
    """With its members, invitations and payments (ON DELETE CASCADE)."""
    await db.execute(delete(Family).where(Family.id == family_id))


async def recorded_cards(db: AsyncSession, user_id: uuid.UUID) -> list[VoiceCard]:
    """The My Voice cards this person made that have a recording."""
    query = select(VoiceCard).where(VoiceCard.made_by == user_id, VoiceCard.audio_key.is_not(None))
    return list(await db.scalars(query))


async def voice_notes(db: AsyncSession, user_id: uuid.UUID) -> list[IntakeAnswer]:
    """The voice notes this person recorded for the questionnaire, also their copies in later rounds."""
    query = select(IntakeAnswer).where(IntakeAnswer.answered_by == user_id, IntakeAnswer.question_id == "P39_voice")
    return list(await db.scalars(query))


async def cleanup_jobs(db: AsyncSession) -> list[StorageCleanup]:
    """The folders whose files still have to go."""
    return list(await db.scalars(select(StorageCleanup)))
