# ruff: noqa: F811, RUF001  (pytest fixtures as arguments; Uzbek and Russian sentences)
"""B201: the AI never gets a name of the family, a phone number or an email that somebody typed in the chat. Every
person and number here is invented."""

from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.modules.accounts.models import Lang
from app.modules.assistant.ai import FakeAi
from app.modules.assistant.safety import name_pattern, without_contacts
from app.modules.assistant.service import without_people
from app.modules.children.models import Child, Sex
from tests.test_assistant_chat import ai, client  # noqa: F401
from tests.test_assistant_research import library, pick  # noqa: F401
from tests.test_children import API, add_child, add_helper, parent
from tests.test_therapist_form import share

FAMILY = [("Dilnoza Karimova", "a family member"), ("Kamila", "a sibling")]
PHONES = [
    "+998 90 123 45 67", "+998901234567", "998 90 123 45 67", "90 123 45 67", "90-123-45-67", "(90) 123-45-67",
    "901234567", "90 1234567", "+7 (915) 123-45-67", "8 915 123 45 67", "123-45-67",
]  # fmt: skip


def cleaned(text: str, name: str = "Timur", others: list[tuple[str, str]] = FAMILY) -> str:
    child = Child(name=name, birth_date=date(2019, 5, 1), sex=Sex.boy, lang=Lang.uz)
    return without_people(text, child, others)


@pytest.mark.parametrize(
    ("typed", "sent"),
    [
        ("u Timura bolit ruka", "u the child bolit ruka"),
        ("Timuru 5 let, s Timurom, o Timure", "the child 5 let, s the child, o the child"),
        ("Можно Тимуру играть с Камилой?", "Можно the child играть с a sibling?"),
        ("Mozhno igrat s Kamiloy?", "Mozhno igrat s a sibling?"),
        ("Kamilaga ham, Timurga ham", "a sibling ham, the child ham"),
        ("Dilnoza opa aytdi", "a family member opa aytdi"),
        ("Men Dilnozaman, bu Timurmi?", "Men a family member, bu the child?"),
        ("Мен Дилнозаман", "Мен a family member"),
        ("Меня зовут Дилноза Каримова", "Меня зовут a family member"),
        ("Каримова придёт", "a family member придёт"),
        ("Write to name@example.com, please", "Write to [email], please"),
        ("Timur was born 01.05.2019, tel. 90 123 45 67", "the child was born [date], tel. [phone]"),
    ],
)
def test_who_a_person_is_goes(typed: str, sent: str) -> None:
    assert cleaned(typed) == sent


@pytest.mark.parametrize("phone", PHONES)
def test_a_phone_number_goes(phone: str) -> None:
    assert without_contacts(f"tel {phone}, keyin") == "tel [phone], keyin"
    assert without_contacts(f"{phone}ga yozing") == "[phone]ga yozing"  # an Uzbek ending


@pytest.mark.parametrize(
    "text",
    [
        "the same time, very good, nine times, 10 minutes",
        "1 2 3 4 5 6 7 8 9 10",
        "5 10 15 20 25 30",
        "299 000 so'm",
        "call 103",
        "22.12.2026, 10:30-11:15",
        "level 45 of 100, 3x10, 2-3 marta",
        "Kim bilan oʻynasin?",
        "Можно ли прыгать? Нам 6 лет",
    ],
)
def test_other_words_and_numbers_stay(text: str) -> None:
    others = [("Kim Elena", "a family member"), ("Li", "a sibling"), ("Vera", "a sibling"), ("Tim", "a sibling")]
    assert cleaned(text, "Nina", others) == text


def test_russian_endings_in_latin_letters() -> None:
    def hidden(name: str, text: str) -> str:
        return name_pattern(name).sub("*", text)

    assert hidden("Мадина", "u Madiny, Madine 6 let, Madinu, s Madinoy") == "u *, * 6 let, *, s *"
    assert hidden("Zulfiya", "u Zulfii, Zulfiyu, s Zulfiyey") == "u *, *, s *"
    assert hidden("Sergey", "u Sergeya, Sergeyu, s Sergeyem") == "u *, *, s *"
    assert hidden("Laylo", "Layloga, u Laylo; layer") == "*, u *; layer"


def test_a_shared_surname_means_the_child() -> None:
    others = [("Aziz Karimov", "a family member"), ("Kim Elena", "a family member")]
    assert cleaned("Timur Karimov charchadi, Karimov", "Timur Karimov", others) == "the child charchadi, the child"
    assert (
        cleaned("Aziz Karimov keldi, Aziz ham", "Timur Karimov", others) == "a family member keldi, a family member ham"
    )
    assert cleaned("Kim Elena, Елена", "Timur Karimov", others) == "a family member, a family member"


SECRETS = [
    "timur",
    "тимур",
    "kamil",
    "камил",
    "dilnoz",
    "дилноз",
    "karim",
    "карим",
    "botir",
    "example.com",
    "123 45",
    "90123",
]


def family(client: TestClient) -> tuple[dict[str, str], str]:
    owner = parent(client)
    helper = add_helper(client, owner)
    for who, name in ((owner, "Dilnoza Karimova"), (helper, "Botir")):
        assert client.patch(f"{API}/me", headers=who, json={"name": name}).status_code == 200
    add_child(client, owner, name="Kamila", sex="girl")
    return owner, add_child(client, owner, name="Timur")


TYPED = (
    "Men Dilnozaman, tel. +998 90 123 45 67, name@example.com. Mozhno Timuru igrat s Kamiloy? "
    "Каримова и Botir говорят, что у Тимура болит рука"
)


def test_the_ai_never_gets_the_family(client: TestClient, ai: FakeAi) -> None:
    owner, child = family(client)
    therapist = share(client, owner, child)
    url = f"{API}/children/{child}/assistant/messages"
    for who, text in ((owner, TYPED), (owner, "And tomorrow?"), (therapist, "Botir va Kamilaga 901234567 dan yozdim")):
        assert client.post(url, headers=who, json={"text": text, "lang": "ru"}).status_code == 200
    assert len(ai.sent) == 3 and len(ai.sent[1]) == 4  # the first question is in the earlier messages of the second
    for sent in ai.sent:
        assert [s for s in SECRETS if s in str(sent).lower()] == []
    asked = ai.sent[0][-1]["content"]
    assert all(w in asked for w in ("the child", "a sibling", "a family member", "[phone]", "[email]"))
    assert client.get(url, headers=owner).json()[0]["text"] == TYPED  # the parent's own chat keeps their words


def test_the_research_question_is_clean_too(library: None, client: TestClient, ai: FakeAi) -> None:
    owner, child = family(client)
    ai.replies = [pick("KB-HAND-01"), "Open a box together [KB-HAND-01]."]
    r = client.post(f"{API}/children/{child}/assistant/messages", headers=owner, json={"text": TYPED, "lang": "ru"})
    assert r.status_code == 200 and len(ai.sent) == 2
    for sent in ai.sent:
        assert [s for s in SECRETS if s in str(sent).lower()] == []
