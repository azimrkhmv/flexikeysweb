"""The database queries of the shares and of the therapist form."""

import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy import ColumnElement, Row, and_, false, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.accounts.models import User
from app.modules.children.models import Child
from app.modules.intake.models import IntakeAnswer, IntakeRound
from app.modules.plans.models import Plan, PlanReason
from app.modules.therapists.models import CareLink, Profession, ShareStatus, TherapistAnswer, TherapistProfile
from app.modules.videos.models import Exercise

# ---------------------------------------------------------------- shares


async def shared_with(db: AsyncSession, child_id: uuid.UUID, therapist_id: uuid.UUID) -> Row[Child, CareLink] | None:
    """The child and its active share with this therapist; None without one."""
    query = (
        select(Child, CareLink)
        .join(CareLink, CareLink.child_id == Child.id)
        .where(
            Child.id == child_id,
            CareLink.therapist_id == therapist_id,
            CareLink.status == ShareStatus.active,
        )
    )
    return (await db.execute(query)).first()


def _is_open() -> ColumnElement[bool]:
    """An active share, or an invite that can still be accepted. `expires_at` is about the invite only: of an accepted
    share it is long past."""
    waiting = and_(CareLink.status == ShareStatus.invited, CareLink.expires_at > func.now())
    return or_(CareLink.status == ShareStatus.active, waiting)


async def open_links(db: AsyncSession, child_id: uuid.UUID) -> list[CareLink]:
    """Active shares and the invites that did not run out, oldest first."""
    query = select(CareLink).where(CareLink.child_id == child_id, _is_open()).order_by(CareLink.created_at)
    return list(await db.scalars(query))


async def person_with(db: AsyncSession, email: str | None, phone: str | None) -> User | None:
    """Compares only the one that was given: "no phone" would find a stranger."""
    match = User.email == email if email else User.phone == phone if phone else None
    if match is None:
        return None
    return await db.scalar(select(User).where(match))


async def has_open_link(
    db: AsyncSession, child_id: uuid.UUID, email: str | None, phone: str | None, therapist_id: uuid.UUID | None
) -> bool:
    """This person is already invited or has the child already: by the address, or by the account behind it."""
    same = []
    if email:
        same.append(CareLink.email == email)
    if phone:
        same.append(CareLink.phone == phone)
    if therapist_id:
        same.append(CareLink.therapist_id == therapist_id)
    query = select(CareLink.id).where(CareLink.child_id == child_id, _is_open(), or_(false(), *same))
    return await db.scalar(query) is not None


async def lock_invite(db: AsyncSession, link_id: uuid.UUID, therapist_id: uuid.UUID) -> CareLink | None:
    """The invite as it is now, not as it was read before; it cannot change until the commit. The therapist's row is
    locked first, so one person accepts one invite at a time."""
    await db.execute(select(User.id).where(User.id == therapist_id).with_for_update(key_share=True))
    query = select(CareLink).where(CareLink.id == link_id).with_for_update()
    return await db.scalar(query.execution_options(populate_existing=True))


async def is_shared(db: AsyncSession, child_id: uuid.UUID, therapist_id: uuid.UUID) -> bool:
    """Only an accepted share counts, not a waiting invite."""
    query = select(CareLink.id).where(
        CareLink.child_id == child_id,
        CareLink.therapist_id == therapist_id,
        CareLink.status == ShareStatus.active,
    )
    return await db.scalar(query) is not None


async def waiting_invites(db: AsyncSession, therapist_id: uuid.UUID) -> Sequence[Row[CareLink, str]]:
    """The invite and the child's name, oldest first; not the ones that ran out."""
    query = (
        select(CareLink, Child.name)
        .join(Child, Child.id == CareLink.child_id)
        .where(
            CareLink.therapist_id == therapist_id,
            CareLink.status == ShareStatus.invited,
            CareLink.expires_at > func.now(),
        )
        .order_by(CareLink.created_at)
    )
    return (await db.execute(query)).all()


async def shared_children(db: AsyncSession, therapist_id: uuid.UUID) -> Sequence[Row[Child, CareLink]]:
    """By the day the therapist accepted. The consent is not asked here."""
    query = (
        select(Child, CareLink)
        .join(CareLink, CareLink.child_id == Child.id)
        .where(CareLink.therapist_id == therapist_id, CareLink.status == ShareStatus.active)
        .order_by(CareLink.accepted_at)
    )
    return (await db.execute(query)).all()


# ---------------------------------------------------------------- the form


async def therapist_answers(
    db: AsyncSession, child_id: uuid.UUID, questions: list[str]
) -> Sequence[Row[TherapistAnswer, str | None, Profession | None]]:
    """Every therapist's answers to these questions with their name and profession, oldest first. It does not ask
    whether the share is still active, so that no restriction quietly disappears (product rule 2)."""
    query = (
        select(TherapistAnswer, User.name, TherapistProfile.profession)
        .outerjoin(User, User.id == TherapistAnswer.therapist_id)  # a deleted therapist's answers still count
        .outerjoin(TherapistProfile, TherapistProfile.user_id == TherapistAnswer.therapist_id)
        .where(TherapistAnswer.child_id == child_id, TherapistAnswer.question_id.in_(questions))
        .order_by(TherapistAnswer.updated_at)
    )
    return (await db.execute(query)).all()


async def saved_answers(db: AsyncSession, round_id: uuid.UUID | None) -> Sequence[Row[str, Any, str | None]]:
    """The parent's answers: question id, the plain value and the encrypted one, as they are stored."""
    query = select(IntakeAnswer.question_id, IntakeAnswer.value, IntakeAnswer.secret).where(
        IntakeAnswer.round_id == round_id
    )
    return (await db.execute(query)).all()


async def questionnaire_of(db: AsyncSession, round_id: uuid.UUID | None) -> str | None:
    """Which question set the round uses; None without a round."""
    query = select(IntakeRound.questionnaire).where(IntakeRound.id == round_id)
    return await db.scalar(query)


async def latest_round_id(db: AsyncSession, child_id: uuid.UUID) -> uuid.UUID | None:
    """Finished or not."""
    query = select(IntakeRound.id).where(IntakeRound.child_id == child_id).order_by(IntakeRound.number.desc()).limit(1)
    return await db.scalar(query)


async def last_finished_round(db: AsyncSession, child_id: uuid.UUID) -> IntakeRound | None:
    """The one that the full plan is made from."""
    query = (
        select(IntakeRound)
        .where(IntakeRound.child_id == child_id, IntakeRound.completed_at.is_not(None))
        .order_by(IntakeRound.number.desc())
        .limit(1)
    )
    return await db.scalar(query)


async def exercise_limits(db: AsyncSession) -> Sequence[Row[str, dict[str, Any], str, list[str]]]:
    """Of the whole library: id, title, body area, and the restrictions that rule the exercise out."""
    query = select(Exercise.id, Exercise.title, Exercise.body_area, Exercise.conflicts)
    return (await db.execute(query)).all()


async def newest_plan(db: AsyncSession, child_id: uuid.UUID) -> Plan | None:
    """Quick or full."""
    query = select(Plan).where(Plan.child_id == child_id).order_by(Plan.created_at.desc()).limit(1)
    return await db.scalar(query)


async def answers_by(
    db: AsyncSession, child_id: uuid.UUID, therapist_id: uuid.UUID
) -> Sequence[Row[str, Any, str | None]]:
    """Only this therapist's own: question id, the plain value and the encrypted one, as they are stored. Not the row
    objects: the session would keep them, and after `upsert_answer` the plan would be made from the old values."""
    query = select(TherapistAnswer.question_id, TherapistAnswer.value, TherapistAnswer.secret).where(
        TherapistAnswer.child_id == child_id, TherapistAnswer.therapist_id == therapist_id
    )
    return (await db.execute(query)).all()


async def known_exercises(db: AsyncSession, ids: set[str]) -> set[str]:
    """Those of the ids that are in the library."""
    return set(await db.scalars(select(Exercise.id).where(Exercise.id.in_(ids))))


async def answer_row(
    db: AsyncSession, child_id: uuid.UUID, therapist_id: uuid.UUID, question_id: str
) -> TherapistAnswer | None:
    """The whole row, to delete it."""
    query = select(TherapistAnswer).where(
        TherapistAnswer.child_id == child_id,
        TherapistAnswer.therapist_id == therapist_id,
        TherapistAnswer.question_id == question_id,
    )
    return await db.scalar(query)


async def upsert_answer(
    db: AsyncSession, child_id: uuid.UUID, therapist_id: uuid.UUID, question_id: str, value: Any, secret: str | None
) -> None:
    """One answer per therapist and question: a second one takes the place of the first."""
    stmt = insert(TherapistAnswer).values(
        id=uuid.uuid4(),
        child_id=child_id,
        therapist_id=therapist_id,
        question_id=question_id,
        value=value,
        secret=secret,
    )
    await db.execute(
        stmt.on_conflict_do_update(
            constraint="uq_therapist_answers_child_id",
            set_={
                "value": stmt.excluded.value,
                "secret": stmt.excluded.secret,
                "updated_at": stmt.excluded.updated_at,
            },
        )
    )


async def reasons_of(db: AsyncSession, plan_id: uuid.UUID) -> list[PlanReason]:
    """In the order of the plan."""
    query = select(PlanReason).where(PlanReason.plan_id == plan_id).order_by(PlanReason.position)
    return list(await db.scalars(query))
