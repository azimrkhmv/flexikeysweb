"""The stored health answers when the health consent changes (B186): deleted when it is taken back, and asked
again when it is given again. Until they are answered again nobody knows what is dangerous for the child, so the plan
has games only (product rule 2)."""

import uuid
from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json
from app.core.time import TASHKENT
from app.modules.children.service import forget_file
from app.modules.intake import questionnaire, repository
from app.modules.intake.models import IntakeRound
from app.modules.intake.rules import QUESTIONS, missing_answers


def _health_questions(question_set: str) -> set[str]:
    """The health questions of this question set, also those only a therapist answers."""
    if question_set == "p41":
        return {qid for qid, q in QUESTIONS.items() if q.health}
    return {qid for qid, q in questionnaire.QUESTIONS.items() if q["health"]}


async def forget_health_answers(db: AsyncSession, child_id: uuid.UUID) -> None:
    """The health consent was taken back: the health answers of every round are deleted, with the files uploaded for
    them (these go with the nightly cleanup). The other answers stay. The caller commits."""
    for r in await repository.lock_rounds(db, child_id):
        health = _health_questions(r.questionnaire)
        for a in await repository.saved_answers(db, r.id):
            if a.secret is None and a.question_id not in health:  # "Not sure" to a health question has no secret
                continue
            q = questionnaire.QUESTIONS.get(a.question_id)
            if a.secret and q and q["kind"] == "file":
                for key in decrypt_json(a.secret) or []:
                    forget_file(db, key)
            await db.delete(a)


async def health_answered(db: AsyncSession, round_id: uuid.UUID) -> bool:
    """Whether a plan may count on this round's health answers. A finished round had all of them, so any left means they
    were not deleted. An open round (the quick start's) must have every one that the quick start asks."""
    r = await db.get(IntakeRound, round_id)
    if r is None:
        return False
    rows = await repository.saved_answers(db, round_id)
    if r.completed_at is not None:
        health = _health_questions(r.questionnaire)
        return any(a.secret is not None or a.question_id in health for a in rows)
    answers = {a.question_id: decrypt_json(a.secret) if a.secret else a.value for a in rows}
    if r.questionnaire == "p41":
        return set(missing_answers(answers, True)) <= set(missing_answers(answers, False))
    today = datetime.now(TASHKENT).date()
    asked = questionnaire.quick_missing
    return set(asked(answers, True, today)) <= set(asked(answers, False, today))


async def ask_again(db: AsyncSession, child_id: uuid.UUID) -> None:
    """The health consent was given again: the last round is opened again when its health answers were deleted, so that
    the parent can answer at once and not only with the next round in 3 months. The caller commits."""
    last = await repository.last_round(db, child_id)
    if last is not None and last.completed_at is not None and not await health_answered(db, last.id):
        last.completed_at = None
