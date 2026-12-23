"""Which values each question of the therapist form takes, and what a therapist's answer changes."""

from typing import Annotated, Any, Literal

from pydantic import AfterValidator, Field, TypeAdapter, model_validator

from app.core.schemas import ApiModel
from app.modules.intake import questionnaire
from app.modules.intake.rules import QUESTIONS
from app.modules.therapists.models import Profession


def one_of(question: str) -> AfterValidator:
    """A value that must be one of the options of a parent question."""
    allowed = QUESTIONS[question].options or ()

    def check(v: str) -> str:
        if v not in allowed:
            raise ValueError(f"not an answer to {question}")
        return v

    return AfterValidator(check)


Level = Annotated[int, Field(ge=1, le=5)]  # GMFCS, MACS, CFCS: I-V
Text = Annotated[str, Field(min_length=1, max_length=1000)]


class CpType(ApiModel):  # T5
    type: Annotated[str, one_of("P10")] | None = None
    parts: Annotated[str, one_of("P11")] | None = None


def must_not(v: str) -> str:
    """P14's options, and "high_intensity" (L9's "maximum effort": no hard exercise)."""
    if v not in (*(QUESTIONS["P14"].options or ()), "high_intensity"):
        raise ValueError("not a restriction")
    return v


class MustNot(ApiModel):  # T6 (L9): a checklist and text, or "nothing"
    items: list[Annotated[str, AfterValidator(must_not)]] = Field(default=[], max_length=7)
    text: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def _filled(self) -> "MustNot":
        if "nothing" in self.items and (len(self.items) > 1 or self.text.strip()):
            raise ValueError('"nothing" goes alone')
        if not self.items and not self.text.strip():
            raise ValueError("empty")
        return self


class Goals(ApiModel):  # T7: up to 3, from the P33 list or in own words
    goals: list[Annotated[str, one_of("P33")]] = Field(default=[])
    own: list[Annotated[str, Field(min_length=1, max_length=200)]] = Field(default=[])

    @model_validator(mode="after")
    def _count(self) -> "Goals":
        if not 1 <= len(self.goals) + len(self.own) <= 3:
            raise ValueError("1 to 3 goals")
        return self


class Exercises(ApiModel):  # T8: exercise ids from the library
    assign: list[str] = Field(default=[], max_length=50)
    exclude: list[str] = Field(default=[], max_length=50)

    @model_validator(mode="after")
    def _apart(self) -> "Exercises":
        if set(self.assign) & set(self.exclude):
            raise ValueError("an exercise is both assigned and excluded")
        return self


SECTION_L = [
    q for q, v in questionnaire.QUESTIONS.items() if v["audience"] == "therapist" and q not in ("L2", "L9")
]  # L2 is T2, L9 is T6


def section_l(v: dict[str, Any]) -> dict[str, Any]:
    """The therapist's section L answers, each checked like a questionnaire answer."""
    if not v:
        raise ValueError("empty")
    for q, answer in v.items():
        if q not in SECTION_L or questionnaire.problem_with(questionnaire.QUESTIONS[q], answer):
            raise ValueError(f"not an answer to {q}")
    return v


FORM: dict[str, TypeAdapter[Any]] = {
    "T2": TypeAdapter(Level),  # gross motor (GMFCS)
    "T3": TypeAdapter(Level),  # hand use (MACS)
    "T4": TypeAdapter(Level),  # communication (CFCS)
    "T5": TypeAdapter(CpType),
    "T6": TypeAdapter(MustNot),
    "T7": TypeAdapter(Goals),
    "T8": TypeAdapter(Exercises),
    "T10": TypeAdapter(Literal["weekly", "every_2_weeks", "monthly"]),  # how often progress updates come
    "T11": TypeAdapter(Text),  # a message shown on the parent dashboard
    "L": TypeAdapter(Annotated[dict[str, Any], AfterValidator(section_l)]),  # IQ6: section L of the questionnaire
}
HEALTH = {"T2", "T3", "T4", "T5", "T6", "L"}  # need the child's health consent, stored encrypted


def required(profession: Profession) -> list[str]:
    """Spec §6: T2, T6, T7 always; T3 for physio / LFK and OT; T4 for speech therapists."""
    extra = {Profession.physio: ["T3"], Profession.defectologist_ot: ["T3"], Profession.speech: ["T4"]}
    return sorted(["T2", "T6", "T7", *extra.get(profession, [])], key=lambda q: int(q[1:]))


# ponytail: GMFCS level to the parent's P12 words, a first mapping; to be checked with the physiotherapist (C8).
GMFCS_TO_P12 = {1: "walks", 2: "walks_help", 3: "walker", 4: "wheelchair", 5: "needs_help_sit"}


def replaces(question: str, value: Any) -> dict[str, Any]:
    """The parent answers this therapist answer replaces."""
    if question == "T2":
        return {"P12": GMFCS_TO_P12[value]}
    if question == "T5":
        return {p: value[k] for p, k in (("P10", "type"), ("P11", "parts")) if value[k] is not None}
    if question == "T6":
        items = value["items"] + (["other"] if value["text"].strip() and "other" not in value["items"] else [])
        return {"P14": items, "_hold": [], "_restrictions": []}  # the questionnaire's red flags: the therapist decides
    if question == "T7" and value["goals"]:
        return {"P33": value["goals"]}
    return {}


REPLACING = ["T2", "T5", "T6", "T7"]
REBUILDS = {"T2", "T5", "T6", "T7", "T8"}  # restrictions, movement level, goals, exercises
