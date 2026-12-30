"""Saving intake answers, a few at a time, so a parent can stop and continue later.

A round uses one question set for good: P1-P41 (spec §5, "p41") or the CEO's questionnaire (IQ2, by its date).
New rounds take settings.intake_questionnaire.

Any member of the child's family may answer (the helper too: "answer the questions", TASKS.md section 3).
Health questions need the child's health consent; without it nothing in the request is saved.
"""

import uuid
from datetime import UTC, date, datetime, timedelta
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import storage
from app.core.crypto import decrypt_json, encrypt_json
from app.core.errors import AppError
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.models import User
from app.modules.children.consents import has_consent, require_consent
from app.modules.children.models import ConsentKind
from app.modules.children.service import get_visible_child, lock_child
from app.modules.intake import questionnaire, repository
from app.modules.intake.bridge import rules_view
from app.modules.intake.models import IntakeAnswer, IntakeRound
from app.modules.intake.rules import QUESTIONS, check_answer, missing_answers
from app.modules.intake.schemas import (
    AnswersIn,
    FileLink,
    QuestionnaireOut,
    RoundOut,
    RoundSummary,
    VoiceLink,
    VoiceNote,
)
from app.modules.plans import refine
from app.modules.plans.service import create_plan
from app.modules.therapists.form import answers_in_use, therapist_input
from app.modules.today.service import daily_updates

MAX_NUMBER = 2**31 - 1  # a bigger one does not fit in the column: the database would refuse the question (B225)


async def _round(
    db: AsyncSession, child_id: uuid.UUID, number: int, *, create_first: bool = False, lock: bool = False
) -> IntakeRound:
    """The child's round, or 404. Only saving answers may start the first one."""
    if not 1 <= number <= MAX_NUMBER:
        raise AppError(404, "not_found")
    find = repository.lock_round if lock else repository.round_of
    found = await find(db, child_id, number)
    if found:
        return found
    if create_first and number == 1:  # round 1 starts with the first saved answer; later rounds start in A2.7
        await lock_child(db, child_id)  # two first answers at once: the second one finds the round of the first
        if found := await find(db, child_id, number):
            return found
        found = IntakeRound(child_id=child_id, number=1, questionnaire=settings.intake_questionnaire)
        db.add(found)
        await db.flush()
        return found
    raise AppError(404, "not_found")


async def _out(db: AsyncSession, r: IntakeRound) -> RoundOut:
    """The health answers are stored encrypted, so they are opened here."""
    rows = await repository.answers_of(db, r.id)
    answers = {qid: decrypt_json(secret) if secret else value for qid, value, secret in rows}
    return RoundOut(number=r.number, questionnaire=r.questionnaire, completed_at=r.completed_at, answers=answers)


async def get_round(db: AsyncSession, user: User, child_id: uuid.UUID, number: int) -> RoundOut:
    """Every member of the family may see the answers and continue."""
    await get_visible_child(db, user, child_id)
    return await _out(db, await _round(db, child_id, number))


# ---------------------------------------------------------------- saving answers


async def _checked(db: AsyncSession, r: IntakeRound, child_id: uuid.UUID, answers: dict[str, Any]) -> dict[str, bool]:
    """Which of these answers are health answers, once every one of them is valid."""
    health_of: dict[str, bool] = {}  # all valid, or nothing is saved
    if r.questionnaire == "p41":
        health_of = {q.id: q.health for q in (check_answer(qid, v) for qid, v in answers.items())}
        voice = answers.get("P39_voice")
        # product rule 6: only a file of this child
        if voice is not None and not (voice.startswith(f"children/{child_id}/p39/") and storage.exists(voice)):
            raise AppError(422, "invalid_answer", question="P39_voice", reason="not_uploaded")  # this child's, uploaded
        return health_of
    for qid, value in answers.items():
        q = questionnaire.check_answer(qid, value)
        health_of[qid] = q["health"]
        if (
            q["kind"] == "file"
            and value
            # product rule 6: only files of this child
            and not all(key.startswith(f"children/{child_id}/intake/") and storage.exists(key) for key in value)
        ):
            raise AppError(422, "invalid_answer", question=qid, reason="not_uploaded")  # this child's, uploaded
    given = {**(await _out(db, r)).answers, **answers}  # an age in months must fit the child's age (B61)
    for qid, value in answers.items():
        months = questionnaire.older_than_child(qid, value, given, datetime.now(TASHKENT).date())
        if months is not None:
            raise AppError(422, "invalid_answer", question=qid, reason="older_than_child", months=months)
    return health_of


async def _store(
    db: AsyncSession, round_id: uuid.UUID, answers: dict[str, Any], health_of: dict[str, bool], user_id: uuid.UUID
) -> None:
    """Adds or overwrites the answers, so that no health answer is ever stored readable."""
    for qid, health in health_of.items():
        value = answers[qid]
        # Health answers: encrypted in `secret`, never readable in `value` (A2.5). "Not sure" stays empty.
        plain, secret = (None, None if value is None else encrypt_json(value)) if health else (value, None)
        await repository.upsert_answer(db, round_id, qid, plain, secret, user_id)


async def save_answers(db: AsyncSession, user: User, child_id: uuid.UUID, number: int, body: AnswersIn) -> RoundOut:
    """All answers of the request or none: the commit comes last."""
    await get_visible_child(db, user, child_id)
    # A new round is only kept if everything below holds. The lock: a save waits for a finish that has begun (B199).
    r = await _round(db, child_id, number, create_first=True, lock=True)
    if r.completed_at is not None:
        raise AppError(409, "round_finished")
    health_of = await _checked(db, r, child_id, body.answers)
    if any(health_of.values()):
        await require_consent(db, child_id, ConsentKind.health)
    await _store(db, r.id, body.answers, health_of, user.id)
    if any(health_of.values()):  # taken back at this very moment: the save waited for it (intake/health.py)
        await require_consent(db, child_id, ConsentKind.health)
    await db.commit()
    return await _out(db, r)


async def list_rounds(db: AsyncSession, user: User, child_id: uuid.UUID) -> list[RoundSummary]:
    """Without the answers: the page asks for one round when it is opened."""
    await get_visible_child(db, user, child_id)
    return [
        RoundSummary(
            number=r.number, questionnaire=r.questionnaire, started_at=r.created_at, completed_at=r.completed_at
        )
        for r in await repository.rounds_of(db, child_id)
    ]


# ---------------------------------------------------------------- finishing a round


async def _has_this_quick_plan(db: AsyncSession, r: IntakeRound, today: date) -> bool:
    """The child's newest plan is today's quick plan of this round, and no answer was saved since. (A therapist's
    change makes a newer quick plan by itself.)"""
    newest = await repository.newest_plan(db, r.child_id)
    if newest is None or not newest.quick or newest.round_id != r.id or newest.start_date != today:
        return False
    saved = await repository.last_answer_at(db, r.id)
    return saved is None or saved <= newest.created_at


def _missing(r: IntakeRound, answers: dict[str, Any], health: bool, quick: bool, today: date) -> list[str]:
    """The required questions without an answer, by the rules of this round's question set."""
    if quick and r.questionnaire == "p41":
        raise AppError(409, "quick_not_offered")
    if quick:
        return questionnaire.quick_missing(answers, health, today)
    if r.questionnaire == "p41":
        return missing_answers(answers, health)
    return questionnaire.missing_answers(answers, health, today)


async def finish_round(
    db: AsyncSession, user: User, child_id: uuid.UUID, number: int, quick: bool, skip: bool = False
) -> RoundOut:
    """The round and its plan are saved in one commit, so that no round is finished without a plan. `skip` (B260): games
    only, whatever was answered so far. Nobody knows yet what is dangerous for this child (product rule 2)."""
    child = await get_visible_child(db, user, child_id)
    # The plan is made from the round, the consent and the therapists' answers: none of them changes until the commit.
    # A second press waits here until the first one is saved. The child before the round, like everywhere.
    await lock_child(db, child_id)
    r = await _round(db, child_id, number, lock=True)
    if r.completed_at is not None:
        if await repository.has_full_plan(db, r.id):
            return await _out(db, r)
        raise AppError(409, "round_finished")
    answers = (await _out(db, r)).answers
    # The health consent is required (TASKS.md section 3, 1 Nov 2026; B67), but not for a plan of games only (B260).
    if r.questionnaire != "p41" and not skip:
        await require_consent(db, child_id, ConsentKind.health)
    health = not skip and await has_consent(db, child_id, ConsentKind.health)
    today = datetime.now(TASHKENT).date()
    missing = _missing(r, answers, health, quick, today)
    if skip:
        missing = [qid for qid in missing if questionnaire.QUESTIONS[qid]["step"] == "A"]
    if missing:
        raise AppError(422, "round_incomplete", missing=missing)
    if skip and await repository.newest_plan(db, child_id) is not None:
        return await _out(db, r)  # sent again, or a better plan is there already
    if quick and await _has_this_quick_plan(db, r, today):
        return await _out(db, r)
    if not quick:
        r.completed_at = datetime.now(UTC)
    rules = rules_view(r.questionnaire, answers, today)  # the CEO's questionnaire read as P answers (IQ3)
    used, _ = await answers_in_use(db, child_id, rules, health)  # product rule 4: a therapist's answer wins (A8.2)
    therapist = await therapist_input(db, child_id, health)
    # In the same transaction: always a plan with a round.
    plan = await create_plan(db, child, r.id, used, health, therapist, quick=quick)
    await db.commit()
    if settings.ai_plan:
        await refine.enqueue(child_id, plan.id)  # only after the commit: the worker must find the plan
    return await _out(db, r)


# ---------------------------------------------------------------- the next round


def _check_ready(last: IntakeRound | None) -> tuple[IntakeRound, datetime]:
    """The last round and when it was finished, if the child may start a new one now."""
    if last is None:
        raise AppError(409, "no_first_round")  # round 1 starts by saving answers
    if last.completed_at is None:
        raise AppError(409, "round_open", number=last.number)
    ready = last.completed_at + timedelta(days=settings.intake_repeat_days)
    if datetime.now(UTC) < ready:
        raise AppError(409, "too_early", fromDate=ready.date().isoformat())
    return last, last.completed_at


def _health_question(question_set: str, qid: str) -> bool | None:
    """True or False when a round of this question set asks this question, None when it does not."""
    if question_set == "p41":
        return QUESTIONS[qid].health if qid in QUESTIONS else None
    q = questionnaire.QUESTIONS.get(qid)
    return q["health"] if q and q["audience"] == "parent" else None


async def _carry_over(
    db: AsyncSession, user_id: uuid.UUID, last: IntakeRound, finished_at: datetime, new: IntakeRound
) -> None:
    """Last time's answers go into the new round, so that the parent only checks them."""
    keep_health = await has_consent(db, new.child_id, ConsentKind.health)
    daily = await daily_updates(db, new.child_id, since=finished_at)  # the profile moved by the daily questions
    old = await repository.saved_answers(db, last.id)
    for a in old:  # a switch of question set keeps only the questions both sets share (none for P1-P41)
        health = _health_question(new.questionnaire, a.question_id)
        if health is not None and (keep_health or not health):
            db.add(
                IntakeAnswer(
                    round_id=new.id,
                    question_id=a.question_id,
                    value=daily.get(a.question_id, a.value),
                    secret=a.secret,
                    answered_by=a.answered_by,
                )
            )
    if new.questionnaire != "p41":  # a retired question's answer moves on as its replacement (never a health answer)
        plain = {a.question_id: a.value for a in old if a.value is not None}
        had = {a.question_id for a in old}  # also "Not sure" to the replacement: that answer was copied above
        for qid, value in questionnaire.upgrade(plain).items():
            if qid not in had and _health_question(new.questionnaire, qid) is False:
                db.add(IntakeAnswer(round_id=new.id, question_id=qid, value=value, answered_by=user_id))


async def start_next_round(db: AsyncSession, user: User, child_id: uuid.UUID) -> RoundOut:
    """The old round stays as it is: the new one gets copies of its answers."""
    await get_visible_child(db, user, child_id)
    await lock_child(db, child_id)  # a second press waits here and then finds the round of the first one
    last, finished_at = _check_ready(await repository.last_round(db, child_id))
    new = IntakeRound(child_id=child_id, number=last.number + 1, questionnaire=settings.intake_questionnaire)
    db.add(new)
    await db.flush()  # gives the round its id, for its answers
    await _carry_over(db, user.id, last, finished_at, new)
    await db.commit()
    return await _out(db, new)


# ---------------------------------------------------------------- files, the question set


async def voice_link(db: AsyncSession, user: User, child_id: uuid.UUID) -> VoiceLink:
    """The recording goes straight to storage, so that it never passes through this server."""
    await get_visible_child(db, user, child_id)
    key = f"children/{child_id}/p39/{uuid.uuid4()}"
    return VoiceLink(storage_key=key, upload_url=storage.upload_url(key))


async def voice_note(db: AsyncSession, user: User, child_id: uuid.UUID, number: int) -> VoiceNote:
    """A link that stops working after a while, because the recording is private."""
    await get_visible_child(db, user, child_id)
    key = (await _out(db, await _round(db, child_id, number))).answers.get("P39_voice")
    if not key:
        raise AppError(404, "not_found")
    return VoiceNote(url=storage.download_url(key))


async def file_link(db: AsyncSession, user: User, child_id: uuid.UUID) -> FileLink:
    """Like the voice note, in a folder of its own: `_checked` takes only keys from there."""
    await get_visible_child(db, user, child_id)
    key = f"children/{child_id}/intake/{uuid.uuid4()}"
    return FileLink(storage_key=key, upload_url=storage.upload_url(key))


def active_questionnaire() -> QuestionnaireOut:
    """A setting, the same for every child; no database needed."""
    return QuestionnaireOut(active=settings.intake_questionnaire)
