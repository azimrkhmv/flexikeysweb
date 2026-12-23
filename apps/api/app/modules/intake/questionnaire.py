"""The CEO's parent questionnaire of 16 Oct 2026 (IQ1): its questions and which ones a parent is shown.

The questions and display rules R1-R19 are data (app/content/questionnaire.json). This file only reads them; the
website reads the same file with the same logic (apps/web/src/content/questionnaire.ts), and
tests/questionnaire_cases.json proves the two show the same questions for the same child.

An answer of None ("Not sure") or a missing answer never matches a rule, so it never hides a question: the parent
is asked more, not less.
"""

import json
import re
from datetime import date
from pathlib import Path
from typing import Any

from app.core.errors import AppError

DATA: dict[str, Any] = json.loads((Path(__file__).parents[2] / "content" / "questionnaire.json").read_text("utf-8"))
QUESTIONS: dict[str, dict[str, Any]] = {q["id"]: q for q in DATA["questions"]}
DEFS: dict[str, Any] = DATA["defs"]
LEVEL = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5}
VERSION: str = DATA["version"]  # the content's revision
SET = "2026-10-16"  # the id a round stores (settings.intake_questionnaire): the CEO's questionnaire of 16 Oct
# Questions with their own "Don't know" answer get no automatic "Not sure" (B66); an older round's None stays valid.
OWN_DONT_KNOW = {"CP1", "CP1_types", "DS1", "E1"}
# No "Not sure": name, birthday and the family facts (B60; TASKS.md section 3 replaces spec §5 for these), and
# OWN_DONT_KNOW. The website's NO_NOT_SURE (content/questionnaire.ts) is the same list.
NO_NOT_SURE = {
    "A1", "A2", "A3", "A4", "A4_kg", "A5", "A7_langs", "A9", "B1", "B3_parts",
    "QC_move", "QC_hands", "QC_body", "QC_senses", "QC_talk", "QC_daily",
} | OWN_DONT_KNOW  # fmt: skip
AGE_MIN, AGE_MAX = 2, 18  # FlexiKeys is for children aged 2 to 18 (founders, 30 Oct 2026)
TEXT_MAX, LONGTEXT_MAX, FILES_MAX, CLIPS_MAX = 200, 1000, 5, 11  # 11 baseline video tasks (section K)
FILE_KEY = re.compile(r"children/[0-9a-f-]{36}/intake/[0-9a-f-]{36}")
TIME = re.compile(r"([01]\d|2[0-3]):[0-5]\d")

Answers = dict[str, Any]


def _years(born: Any, today: date) -> int | None:
    try:
        b = date.fromisoformat(born)
    except (TypeError, ValueError):
        return None
    return today.year - b.year - ((today.month, today.day) < (b.month, b.day))


def age_in_months(born: Any, today: date) -> int | None:
    try:
        b = date.fromisoformat(born)
    except (TypeError, ValueError):
        return None
    return (today.year - b.year) * 12 + today.month - b.month - (today.day < b.day)


def body_pattern(answers: Answers) -> str | None:
    """B61: the pattern the rules read (as the retired B3 asked it), worked out from the body parts ticked in B3_parts.
    An old round's B3 answer still counts. None: nothing ticked, "None", or not answered."""
    parts = answers.get("B3_parts")
    if not isinstance(parts, list):
        old = answers.get("B3")
        return old if old in ("right_side", "left_side", "mostly_legs", "whole_body") else None
    p = set(parts) - {"none"}
    right, left = p & {"right_arm", "right_leg"}, p & {"left_arm", "left_leg"}
    arms, legs = p & {"left_arm", "right_arm"}, p & {"left_leg", "right_leg"}
    core = p & {"trunk", "head_neck"}
    if not p:
        return None
    if not right and not left:
        return "whole_body"  # trunk, head and neck, or face and mouth only
    if not left:
        return "right_side"
    if not right:
        return "left_side"
    if (len(arms) == 2 and len(legs) == 2) or core:
        return "whole_body"  # all four limbs, or limbs on both sides with the trunk or head and neck
    if len(legs) == 2:
        return "three_limbs" if arms else "mostly_legs"
    return "whole_body"  # limbs on both sides in another mix: the cautious reading


CP_TYPES = ("spastic", "dyskinetic", "ataxic")


def cp_type(answers: Answers) -> str | None:
    """B69: the CP type the rules and P10 read, from the types ticked in CP1_types: one type -> that type; "mixed", or
    two or more types -> "mixed"; "dont_know" -> "dont_know". An old round's CP1 answer still counts. None: not
    answered or "Not sure"."""
    ticked = answers.get("CP1_types")
    if not isinstance(ticked, list) or not ticked:
        old = answers.get("CP1")
        return old if isinstance(old, str) else None
    types = [t for t in CP_TYPES if t in ticked]
    if "mixed" in ticked or len(types) >= 2:
        return "mixed"
    if types:
        return types[0]
    return "dont_know" if "dont_know" in ticked else None


HOME_CODE = {"uzbek": "uz", "russian": "ru", "en": "en", "other": "other"}


def home_language(answers: Answers, ui: str) -> str | None:
    """B72: the language spoken with the child at home, from the ones ticked in A7_langs: one language -> that one;
    several -> the app's language if it is ticked, otherwise the first of uz, ru, en; only "other" -> "other". An old
    round's A7 answer still counts. None: not answered. Same as the website's homeLanguage."""
    ticked = answers.get("A7_langs")
    if not isinstance(ticked, list) or not ticked:
        return HOME_CODE.get(answers.get("A7"))  # type: ignore[arg-type]
    codes = [HOME_CODE.get(o) for o in ticked]
    langs = [lang for lang in ("uz", "ru", "en") if lang in codes]
    if not langs:
        return "other" if "other" in codes else None
    return ui if ui in langs else langs[0]


I8_MOVES = {
    "I8_place": {"state": "state", "private": "private"},
    "I8_lang": {"uzbek_doctor": "uz", "russian_doctor": "ru"},
}


def upgrade(answers: Answers) -> Answers:
    """Saved answers in today's questions: an old round's answer to a retired question also counts as its replacement,
    as on the website (content/questionnaire.ts upgrade), so an open old round can still be finished."""
    out = dict(answers)
    if "A7_langs" not in out and isinstance(out.get("A7"), str):
        out["A7_langs"] = [out["A7"]]  # B72: the same option ids
    old_i8 = out.get("I8")
    if isinstance(old_i8, list) and "I8_place" not in out and "I8_lang" not in out:  # B75
        for qid, moves in I8_MOVES.items():
            if moved := [moves[o] for o in old_i8 if o in moves]:
                out[qid] = moved
    for qid, value in out.items():
        pairs = QUESTIONS[qid].get("pair") if qid in QUESTIONS else None
        if pairs and isinstance(value, list):  # B74: both of a pair ticked counts as "by themselves"
            out[qid] = [v for v in value if not any(v == help_ and alone in value for alone, help_ in pairs.items())]
    return out


def facts(answers: Answers, today: date) -> dict[str, int | str | None]:
    """Age in years, the GMFCS, MACS and CFCS levels (1-5; a therapist's L2 wins over the parent's C10), the body
    pattern (body_pattern) and the CP type (cp_type)."""
    return {
        "pattern": body_pattern(answers),
        "cp_type": cp_type(answers),
        "age": _years(answers.get("A2"), today),
        "gmfcs": LEVEL.get(answers.get("L2") or answers.get("C10")),  # type: ignore[arg-type]
        "macs": LEVEL.get(answers.get("D1")),  # type: ignore[arg-type]
        "cfcs": LEVEL.get(answers.get("G2")),  # type: ignore[arg-type]
    }


def _given(value: Any) -> bool:
    return value is not None and value != "" and value != []


def _in_range(value: Any, cond: dict[str, Any]) -> bool:
    if not isinstance(value, int | float) or isinstance(value, bool):
        return False
    return ("min" not in cond or value >= cond["min"]) and ("max" not in cond or value <= cond["max"])


def holds(cond: dict[str, Any] | None, answers: Answers, f: dict[str, int | str | None]) -> bool:
    if cond is None:
        return True
    if "ref" in cond:
        return holds(DEFS[cond["ref"]], answers, f)
    if "all" in cond:
        return all(holds(c, answers, f) for c in cond["all"])
    if "any" in cond:
        return any(holds(c, answers, f) for c in cond["any"])
    if "not" in cond:
        return not holds(cond["not"], answers, f)
    if "fact" in cond:
        v = f[cond["fact"]]
        return v in cond["in"] if "in" in cond else _in_range(v, cond)
    v = answers.get(cond["q"])
    if "answered" in cond:
        return _given(v) is bool(cond["answered"])
    if "in" in cond:
        return bool(set(v) & set(cond["in"])) if isinstance(v, list) else v in cond["in"]
    return _in_range(v, cond)


# The Quick check (B76): six questions decide how much of sections C to H a parent is asked. "No difficulty" hides a
# section, and its questions count as their `typical` answer; "A little" keeps its `core` questions; "A lot" keeps them
# all. Children who stand or walk alone skip the baby-level questions the same way (`hide_when`), and the dates of
# `under_months` stop at 6 years. All of this is worked out on read: a saved answer is never changed.
QUICK_CHECK = [q for q in DATA["questions"] if q.get("controls")]
LATER = [
    q["id"]
    for q in DATA["questions"]
    if q["audience"] == "parent" and DATA["steps"].index(q["step"]) > DATA["steps"].index("QC")
]


def quick_check_on(answers: Answers) -> bool:
    """False for an old round: answers after the Quick check and none to it. It shows everything, as before."""
    return any(q["id"] in answers for q in QUICK_CHECK) or not any(i in answers for i in LATER)


def _section_answer(step: str, answers: Answers, f: dict[str, int | str | None]) -> Any:
    qc = next((q for q in QUICK_CHECK if q["controls"] == step), None)
    if qc is None:
        return None
    value = answers.get(qc["id"])
    return "some" if value == "none" and "at_least_some" in qc and holds(qc["at_least_some"], answers, f) else value


def _skipped(question: dict[str, Any], answers: Answers, f: dict[str, int | str | None], months: int | None) -> bool:
    owner = QUESTIONS.get(question["id"].removesuffix("_note")) if question["id"].endswith("_note") else None
    q = owner if owner and owner.get("ladder") else question  # the "own words" box goes with its question
    if "under_months" in q and months is not None and months >= q["under_months"]:
        return True
    if "hide_when" in q and holds(q["hide_when"], answers, f):
        return True
    if q.get("always"):
        return False
    answer = _section_answer(q["step"], answers, f)
    return answer == "none" or (answer == "some" and not q.get("core"))


def effective_answers(answers: Answers, today: date) -> Answers:
    """The answers the rules read: a missing answer to a question the Quick check or the child's ability hides counts
    as its `typical`. Same as the website's effectiveAnswers."""
    if not quick_check_on(answers):
        return answers
    f, months, out = facts(answers, today), age_in_months(answers.get("A2"), today), dict(answers)
    for q in DATA["questions"]:
        if q.get("typical") is None or q["id"] in answers:
            continue
        if "typical_from_age" in q and (months is None or months < q["typical_from_age"]):
            continue
        hidden = "hide_when" in q and holds(q["hide_when"], answers, f)
        if hidden or _section_answer(q["step"], answers, f) == "none":
            out[q["id"]] = q["typical"]
    return out


def typical_filled(answers: Answers, today: date) -> list[str]:
    """The questions answered by effective_answers, for the therapist's "Not asked" label."""
    return [i for i in effective_answers(answers, today) if i not in answers]


def shown(question_id: str, answers: Answers, today: date) -> bool:
    e = effective_answers(answers, today)
    return holds(QUESTIONS[question_id]["show"], e, facts(e, today))


def shown_options(question_id: str, answers: Answers, today: date) -> list[str] | None:
    """The options this parent sees (R8, R11, R15 hide some); None for a question without options."""
    q = QUESTIONS[question_id]
    if q["options"] is None:
        return None
    e = effective_answers(answers, today)
    f, rules = facts(e, today), q["option_show"] or {}
    return [o for o in q["options"] if holds(rules.get(o), e, f)]


def visible(answers: Answers, today: date, audience: str = "parent") -> list[str]:
    """Every question this child's parent is asked now, in questionnaire order (sign-up questions left out)."""
    e = effective_answers(answers, today)
    f, saved = facts(e, today), facts(answers, today)
    on, months = quick_check_on(answers), age_in_months(answers.get("A2"), today)
    return [
        q["id"]
        for q in DATA["questions"]
        if q["audience"] == audience
        and not q["signup"]
        and holds(q["show"], e, f)
        and (not _skipped(q, answers, saved, months) if on else "controls" not in q)
    ]


def _number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def problem_with(q: dict[str, Any], value: Any) -> str | None:
    """Why this value is not a valid answer to q, or None when it is. None = "Not sure" (or clearing an answer)."""
    if value is None:
        return "answer_required" if q["required"] and q["id"] in NO_NOT_SURE - OWN_DONT_KNOW else None
    lo, hi = q["range"] or (None, None)
    allowed = set(q["options"] or []) | set(q.get("retired_options") or {})  # old answers stay valid (B61)
    match q["kind"]:
        case "single":
            return None if isinstance(value, str) and value in allowed else "not_an_option"
        case "multi":
            if not isinstance(value, list) or not value or not all(isinstance(v, str) for v in value):
                return "not_a_list"
            if len(set(value)) != len(value) or not set(value) <= allowed:
                return "not_an_option"
            if q["max"] is not None and len(value) > q["max"]:
                return "too_many"
            return "exclusive_option" if q["exclusive"] in value and len(value) > 1 else None
        case "text" | "longtext":
            if not isinstance(value, str) or not value.strip():
                return "not_text"
            return None if len(value) <= (TEXT_MAX if q["kind"] == "text" else LONGTEXT_MAX) else "too_long"
        case "date":
            try:
                parsed = date.fromisoformat(value)
            except (TypeError, ValueError):
                return "not_a_date"  # also a day that does not exist, like 31 February
            if parsed > date.today():
                return "date_in_future"
            if q["id"] == "A2":
                age = _years(value, date.today())
                return None if age is not None and AGE_MIN <= age <= AGE_MAX else "age_out_of_range"
            return None if parsed >= date(1990, 1, 1) else "not_a_date"
        case "number" | "scale":
            ok = _number(value) and (q["kind"] == "number" or isinstance(value, int)) and lo <= value <= hi
            return None if ok else "out_of_range"
        case "months":  # an age in months (0-20 years), or "not_yet"
            ok = value == "not_yet" or (type(value) is int and 0 <= value <= 240)
            return None if ok else "out_of_range"
        case "time":
            return None if isinstance(value, str) and TIME.fullmatch(value) else "not_a_time"
        case "file":  # files the parent uploaded (intake/service.py file_link); service.py checks they are this child's
            ok = (
                isinstance(value, list)
                and len(value) <= FILES_MAX
                and all(isinstance(v, str) and FILE_KEY.fullmatch(v) for v in value)
            )
            return None if ok else "not_files"
        case "media":  # the baseline video clips (section K)
            ok = isinstance(value, list) and len(value) <= CLIPS_MAX and all(isinstance(v, str) for v in value)
            return None if ok else "not_clips"
    return "unknown_kind"


def older_than_child(question_id: str, value: Any, answers: Answers, today: date) -> int | None:
    """B61: the child's age in months, when this "age in months" answer is larger than it (a typo in the answer or in
    the date of birth); None when it fits or the date of birth is not known."""
    months = age_in_months(answers.get("A2"), today)
    if QUESTIONS[question_id]["kind"] != "months" or type(value) is not int or months is None:
        return None
    return months if value > months else None


def check_answer(question_id: str, value: Any) -> dict[str, Any]:
    """The question, if the answer is valid; otherwise 422 invalid_answer saying which question and why. Only the
    parent's questions: the therapist's section L has its own form (IQ6)."""
    q = QUESTIONS.get(question_id)
    if q is None or q["audience"] != "parent":
        raise AppError(422, "invalid_answer", question=question_id, reason="unknown_question")
    if reason := problem_with(q, value):
        raise AppError(422, "invalid_answer", question=question_id, reason=reason)
    return q


def missing_answers(answers: Answers, health_consent: bool, today: date) -> list[str]:
    """Required questions this child's parent is shown and has not answered ("Not sure" counts as answered).
    Without the health consent the health questions are not asked, as on the website."""
    answers = upgrade(answers)
    return [
        qid
        for qid in visible(answers, today)
        if QUESTIONS[qid]["required"] and (health_consent or not QUESTIONS[qid]["health"]) and qid not in answers
    ]


# Quick start (B103, spec 4 of 15 Nov 2026): the questions marked "quick" that this child's full questionnaire asks
# too. Every question a safety rule reads (bridge.py) is always in it; QUICK_ROOM fills the room left under QUICK_MAX,
# in that order. A question left out reads as not answered: the cautious answer. Same as the website's quickVisible.
QUICK_MAX = 22
QUICK_ROOM = ("J9", "C6", "D7", "C3")  # how the child walks and sits, the screen question, the goals: goals first
QUICK_FOLLOW_UPS = {"E4": "E3", "E7_where": "E7"}  # room is kept for these until the question before is answered


def quick_visible(answers: Answers, today: date) -> list[str]:
    """The quick start's questions for this child now: the safety questions in questionnaire order, then the room
    ones."""
    shown = [i for i in visible(answers, today) if QUESTIONS[i].get("quick")]
    safety = [i for i in shown if i not in QUICK_ROOM]
    kept = sum(1 for f, q in QUICK_FOLLOW_UPS.items() if f not in shown and q in shown and q not in answers)
    room = [i for i in QUICK_ROOM if i in shown][: max(0, QUICK_MAX - len(safety) - kept)]
    return safety + [i for i in shown if i in room]


def quick_missing(answers: Answers, health_consent: bool, today: date) -> list[str]:
    """Required quick questions without an answer ("Not sure" counts); health ones only with the health consent."""
    answers = upgrade(answers)
    return [
        qid
        for qid in quick_visible(answers, today)
        if QUESTIONS[qid]["required"] and (health_consent or not QUESTIONS[qid]["health"]) and qid not in answers
    ]
