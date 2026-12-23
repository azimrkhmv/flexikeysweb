"""The therapist form (A8.2, spec §6): T1 is the therapist's profile, T2-T11 are answers about one shared child.

A therapist's answer wins over the parent's (product rule 4): T2 replaces P12, T5 replaces P10 and P11, T6 replaces
P14 and T7 replaces P33 in the answers the plan is built from, and each replaced answer carries the therapist's name,
so the parent sees "Updated by …". When two therapists answer the same question, the newer answer is used; but every
therapist's restrictions (T6) and excluded exercises (T8) count. T9 (notes on the parent's movement clips) lives with
the clips (A8.3).

A change to T2, T5, T6, T7 or T8 rebuilds the plan at once by the rules (A8.5); with AI_PLAN on, the worker asks the AI
afterwards (B176, plans/refine.py).

IQ6: "L" holds the therapist's assessment of the CEO's questionnaire (section L: date, GMFM scores, trunk control,
goals, aids, hand function, massage areas). Its L2 (GMFCS) is T2 and its L9 (restrictions) is T6. A T6 answer also
replaces the questionnaire's red flags: the hold ("until a therapist has looked") ends and the therapist's restrictions
are the ones used (rule 4). The scores are for therapists only and never reach the parent (rule 1).

An answer stays after the share stops: a restriction a therapist gave must not quietly disappear (rule 2).
"""

import uuid
from datetime import datetime
from typing import Any

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.crypto import decrypt_json, encrypt_json
from app.core.errors import AppError
from app.core.settings import settings
from app.core.time import TASHKENT
from app.modules.accounts.models import User
from app.modules.audit import service as audit
from app.modules.children.consents import has_consent, require_consent
from app.modules.children.models import Child, ConsentKind
from app.modules.children.service import get_visible_child, lock_child
from app.modules.intake import questionnaire
from app.modules.intake.bridge import rules_view
from app.modules.intake.health import health_answered
from app.modules.intake.models import IntakeRound
from app.modules.intake.rules import QUESTIONS
from app.modules.plans import refine  # the module, not its functions: refine.py imports this file too
from app.modules.plans.models import Plan
from app.modules.plans.safety import P14_TAGS, plan_facts
from app.modules.plans.safety import Therapist as TherapistInput
from app.modules.plans.schemas import ReasonOut
from app.modules.plans.service import create_plan, lock_round
from app.modules.therapists import repository
from app.modules.therapists.models import Profession, TherapistProfile
from app.modules.therapists.questions import FORM, HEALTH, REBUILDS, REPLACING, replaces, required
from app.modules.therapists.schemas import (
    FormIn,
    FormOut,
    InUse,
    Message,
    PlanReasons,
    ProfileIn,
    ProfileOut,
    UpdatedBy,
)
from app.modules.therapists.service import get_shared_child


async def _therapist_rows(
    db: AsyncSession, child_id: uuid.UUID, questions: list[str], health: bool
) -> list[tuple[str, Any, UpdatedBy]]:
    """Therapists' answers to these questions, oldest first."""
    return [
        (
            a.question_id,
            decrypt_json(a.secret) if a.secret else a.value,
            UpdatedBy(therapist_name=name, profession=prof, at=a.updated_at),
        )
        for a, name, prof in await repository.therapist_answers(db, child_id, questions)
        if health or a.question_id not in HEALTH
    ]


async def answers_in_use(
    db: AsyncSession, child_id: uuid.UUID, parent: dict[str, Any], health: bool
) -> tuple[dict[str, Any], dict[str, UpdatedBy]]:
    """The answers the plan is built from: the parent's, with every therapist answer put in (the newest wins)."""
    answers, by = dict(parent), {}
    for question, value, who in await _therapist_rows(db, child_id, REPLACING, health):
        for p, v in replaces(question, value).items():
            answers[p] = v  # product rule 4
            if not p.startswith("_"):  # the red flags are not parent questions
                by[p] = who
    return answers, by


async def therapist_input(db: AsyncSession, child_id: uuid.UUID, health: bool) -> TherapistInput | None:
    """What the child's therapists set, for the plan engine (plans/safety.py Therapist). The newest T2 and T7 are used;
    the restrictions (T6) and the assigned and excluded exercises (T8) of every therapist count, and an exclusion beats
    an assignment."""
    rows = await _therapist_rows(db, child_id, ["T2", "T6", "T7", "T8"], health)
    if not rows:
        return None
    newest = {q: v for q, v, _ in rows}  # oldest first, so the newest stays
    exclude = {e for q, v, _ in rows if q == "T8" for e in v["exclude"]}  # product rule 4: of every therapist
    return TherapistInput(
        restrictions=frozenset(
            r for q, v, _ in rows if q == "T6" for r in v["items"] if r in (*P14_TAGS, "high_intensity")
        ),
        goals=tuple(newest["T7"]["goals"]) if "T7" in newest else (),
        assign=frozenset(e for q, v, _ in rows if q == "T8" for e in v["assign"]) - exclude,
        exclude=frozenset(exclude),
        gmfcs=newest.get("T2"),
    )


async def _saved_answers(db: AsyncSession, round_id: uuid.UUID | None, health: bool) -> dict[str, Any]:
    """Without the health consent the health answers (the encrypted ones) are left out, as if never given: taking the
    consent back stops their use at once (B186), and the rules then take the careful choice (product rule 2)."""
    rows = await repository.saved_answers(db, round_id)
    return {q: decrypt_json(secret) if secret else value for q, value, secret in rows if health or secret is None}


async def _round_answers(db: AsyncSession, round_id: uuid.UUID | None, health: bool) -> dict[str, Any]:
    """A round's answers as the rules read them (the CEO's questionnaire through intake/bridge.py, IQ3)."""
    questionnaire_id = await repository.questionnaire_of(db, round_id)
    saved = await _saved_answers(db, round_id, health)
    answers = rules_view(questionnaire_id or "p41", saved, datetime.now(TASHKENT).date())
    if health:
        return answers
    # The new questionnaire does not count its movement picture (C10) as health, but P12, made from it, is.
    return {q: v for q, v in answers.items() if q not in QUESTIONS or not QUESTIONS[q].health}


async def latest_parent_answers(db: AsyncSession, child_id: uuid.UUID) -> dict[str, Any]:
    """From the newest round, also while it is still open."""
    health = await has_consent(db, child_id, ConsentKind.health)
    return await _round_answers(db, await repository.latest_round_id(db, child_id), health)


async def child_limits(db: AsyncSession, child: Child) -> tuple[frozenset[str], dict[str, dict[str, str]]]:
    """What the child must avoid now, by the plan's own rules: the latest answers with the therapists' put in.
    No answers yet = every cautious restriction (product rule 2). For the assistant (A9.3, B30): the restrictions,
    and the title of each exercise they forbid (a restriction, a surgery's body area, or a therapist took it out)."""
    last = await repository.last_finished_round(db, child.id)
    health = await has_consent(db, child.id, ConsentKind.health)
    parent = await _round_answers(db, last.id if last else None, health)
    used, _ = await answers_in_use(db, child.id, parent, health)
    therapist = await therapist_input(db, child.id, health)
    today = datetime.now(TASHKENT).date()
    facts = plan_facts(used, birth_date=child.birth_date, start_date=today, health_consent=health, therapist=therapist)
    excluded = therapist.exclude if therapist else frozenset()
    forbidden = {
        eid: title
        for eid, title, area, conflicts in await repository.exercise_limits(db)
        if facts.restrictions.intersection(conflicts) or area in facts.surgery or eid in excluded
    }
    return facts.restrictions, forbidden


async def plan_inputs(
    db: AsyncSession, child_id: uuid.UUID, round_id: uuid.UUID
) -> tuple[dict[str, Any], bool, TherapistInput | None]:
    """What a plan is built from now: the round's answers with the therapists' put in, whether the health consent is
    given and the health answers are there (deleted ones must be given again first, B186), and what the therapists
    set."""
    consent = await has_consent(db, child_id, ConsentKind.health)
    used, _ = await answers_in_use(db, child_id, await _round_answers(db, round_id, consent), consent)
    health = consent and await health_answered(db, round_id)
    return used, health, await therapist_input(db, child_id, consent)


async def rebuild_plan(db: AsyncSession, child_id: uuid.UUID) -> Plan | None:
    """A new plan from the last finished round and what the therapists set now; before that, from the round of a
    quick plan (B103), and the new plan is quick too. None when there is neither (the plan then comes when the
    parent finishes the questions). The caller has locked the child, and commits."""
    last = await repository.last_finished_round(db, child_id)
    quick = False
    if last is None:
        plan = await repository.newest_plan(db, child_id)
        if plan is not None and plan.quick and plan.round_id is not None:
            last, quick = await db.get(IntakeRound, plan.round_id), True
    child = await db.get(Child, child_id)
    if last is None or child is None:
        return None
    await lock_round(db, last.id)  # an answer that the parent is saving now must be in this plan (B220)
    used, health, therapist = await plan_inputs(db, child_id, last.id)
    return await create_plan(db, child, last.id, used, health, therapist, quick=quick)


async def in_use(db: AsyncSession, user: User, child_id: uuid.UUID) -> InUse:
    """Shows the parent what a therapist changed and who did it. Never section L: scores are for therapists."""
    await get_visible_child(db, user, child_id)
    health = await has_consent(db, child_id, ConsentKind.health)
    answers, by = await answers_in_use(db, child_id, await latest_parent_answers(db, child_id), health)
    messages = [
        Message(text=v, **who.model_dump())
        for _, v, who in await _therapist_rows(db, child_id, ["T11"], health)  # product rule 1
    ]
    return InUse(answers=answers, updated_by=by, messages=messages[::-1])


# ---------------------------------------------------------------- the therapist


def _profile(user: User, p: TherapistProfile) -> ProfileOut:
    """With the questions that this profession must answer."""
    return ProfileOut(
        name=user.name or "", profession=p.profession, workplace=p.workplace, required=required(p.profession)
    )


async def get_profile(db: AsyncSession, user: User) -> ProfileOut:
    """One per therapist, the same for every child."""
    p = await db.get(TherapistProfile, user.id)
    if p is None:
        raise AppError(404, "no_profile")
    return _profile(user, p)


async def set_profile(db: AsyncSession, user: User, body: ProfileIn) -> ProfileOut:
    """The name goes to the account, the rest to the profile."""
    p = await db.get(TherapistProfile, user.id)
    if p is None:
        p = TherapistProfile(user_id=user.id, profession=body.profession, workplace=body.workplace)
        db.add(p)
    p.profession, p.workplace, user.name = body.profession, body.workplace, body.name
    await db.commit()
    return _profile(user, p)


async def _not_asked(db: AsyncSession, child_id: uuid.UUID) -> list[str]:
    """B76: the questions the plan reads as their typical answer, because the parent said "No difficulty"."""
    last = await repository.latest_round_id(db, child_id)
    if await repository.questionnaire_of(db, last) in (None, "p41"):
        return []
    health = await has_consent(db, child_id, ConsentKind.health)
    return questionnaire.typical_filled(await _saved_answers(db, last, health), datetime.now(TASHKENT).date())


async def _mine(db: AsyncSession, user: User, child_id: uuid.UUID) -> dict[str, Any]:
    """What this therapist has saved about the child."""
    rows = await repository.answers_by(db, child_id, user.id)
    return {q: decrypt_json(secret) if secret else value for q, value, secret in rows}


async def _form(db: AsyncSession, user: User, child_id: uuid.UUID, profession: Profession) -> FormOut:
    """The therapist's own answers, next to what the parent said to the same things."""
    mine = await _mine(db, user, child_id)
    parent = await latest_parent_answers(db, child_id)
    return FormOut(
        answers=mine,
        missing=[q for q in required(profession) if q not in mine],
        parent_answers={q: parent[q] for q in ("P10", "P11", "P12", "P14", "P33") if q in parent},
        not_asked=await _not_asked(db, child_id),
    )


async def _profession(db: AsyncSession, user: User) -> Profession:
    """No form without a profile."""
    p = await db.get(TherapistProfile, user.id)
    if p is None:
        raise AppError(409, "profile_needed")  # T1 first: it decides which answers are required
    return p.profession


async def get_form(db: AsyncSession, user: User, child_id: uuid.UUID) -> FormOut:
    """Another therapist's answers are not in it."""
    await get_shared_child(db, user, child_id)
    return await _form(db, user, child_id, await _profession(db, user))


async def _checked(db: AsyncSession, answers: dict[str, Any]) -> dict[str, Any]:
    """All valid, or an error before anything is stored. Returns them in the shape that is kept."""
    clean: dict[str, Any] = {}
    for q, raw in answers.items():
        if q not in FORM:
            raise AppError(422, "invalid_answer", question=q, reason="unknown_question")
        if raw is None:
            clean[q] = None
            continue
        try:
            clean[q] = FORM[q].dump_python(FORM[q].validate_python(raw), mode="json", by_alias=True)
        except ValidationError:
            raise AppError(422, "invalid_answer", question=q) from None
    if t8 := clean.get("T8"):
        ids = set(t8["assign"]) | set(t8["exclude"])
        known = await repository.known_exercises(db, ids)
        if ids - known:
            raise AppError(422, "invalid_answer", question="T8", reason="unknown_exercise")
    return clean


async def _store(db: AsyncSession, child_id: uuid.UUID, user_id: uuid.UUID, clean: dict[str, Any]) -> None:
    """Adds, overwrites or removes the answers. A health answer is never stored readable."""
    for q, value in clean.items():
        if value is None:
            old = await repository.answer_row(db, child_id, user_id, q)
            if old:
                await db.delete(old)
            continue
        plain, secret = (None, encrypt_json(value)) if q in HEALTH else (value, None)
        await repository.upsert_answer(db, child_id, user_id, q, plain, secret)


async def save_form(db: AsyncSession, user: User, child_id: uuid.UUID, body: FormIn) -> FormOut:
    """The answers and the new plan are one commit, so that no plan stays without a restriction that was saved. An
    answer that did not change is not saved again: it would become the newest one, which wins over another
    therapist's (rule 4), and the same form sent twice would make a second plan."""
    await get_shared_child(db, user, child_id)
    profession = await _profession(db, user)
    clean = await _checked(db, body.answers)
    await lock_child(db, child_id)  # from here the consent, the answers and the plan change only one after the other
    if HEALTH & {q for q, v in clean.items() if v is not None}:
        await require_consent(db, child_id, ConsentKind.health)
    before = await _mine(db, user, child_id)
    changed = {q: v for q, v in clean.items() if v != before.get(q)}
    plan = None
    if changed:
        await _store(db, child_id, user.id, changed)
        audit.record(db, user.id, "therapist.form_saved", child_id, questions=sorted(changed))
        if REBUILDS & changed.keys():
            plan = await rebuild_plan(db, child_id)
    await db.commit()
    if plan is not None and settings.ai_plan:
        await refine.enqueue(child_id, plan.id)
    return (await _form(db, user, child_id, profession)).model_copy(update={"plan_rebuilt": plan is not None})


async def plan_reasons(db: AsyncSession, user: User, child_id: uuid.UUID) -> PlanReasons:
    """So that the therapist can judge the plan and change it with the form (product rule 4)."""
    await get_shared_child(db, user, child_id)
    plan = await repository.newest_plan(db, child_id)
    if plan is None:
        raise AppError(404, "no_plan")
    return PlanReasons(
        exercises_allowed=plan.exercises_allowed,
        quick=bool(plan.quick),
        by_ai=plan.engine_version.endswith("+ai"),
        reasons=[
            ReasonOut(slot=r.slot, goal=r.goal, ref=r.ref, level=r.level, source=r.source)
            for r in await repository.reasons_of(db, plan.id)
        ],
    )
