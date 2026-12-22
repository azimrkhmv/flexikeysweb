"""A9.2, A9.3, B30: the assistant chat. The AI never gets the child's name or birth date; Free families have a daily
limit; emergency words get 103 first; the AI knows the child's plan; an answer never suggests what the child must
avoid."""

from collections.abc import Iterator
from datetime import date

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response

from app.core.settings import settings
from app.main import app
from app.modules.accounts.models import Lang
from app.modules.assistant.ai import FakeAi, get_ai
from app.modules.assistant.safety import answer_lang, date_pattern, is_emergency, name_pattern
from tests.test_billing_plan import on_free, on_pro
from tests.test_children import API, add_child, add_helper, parent
from tests.test_intake_save import health_consent, save
from tests.test_plan_create import approved_putty  # noqa: F401
from tests.test_plan_read import family_with_plan, move_start
from tests.test_therapist_form import share
from tests.test_videos_register import title


@pytest.fixture
def ai() -> Iterator[FakeAi]:
    fake = FakeAi()
    app.dependency_overrides[get_ai] = lambda: fake
    yield fake
    app.dependency_overrides.pop(get_ai)


@pytest.fixture
def client(ai: FakeAi) -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


@pytest.mark.parametrize(
    "written",
    ["2019-05-01", "2019/5/1", "01.05.2019", "1.5.2019", "1.5.19", "01/05/2019", "5/1/2019", "1-5-2019", "01 05 2019",
     "1 May 2019", "1st of May 2019", "May 1, 2019", "may 1st 2019", "1-may 2019", "2019-yil 1-may", "2019 yil 1 mayda",
     "1 мая 2019", "2019 йил 1 май", "1 май 2019"],
)  # fmt: skip
def test_a_birth_date_is_found_in_every_usual_form(written: str) -> None:
    """B188"""
    assert date_pattern(date(2019, 5, 1)).sub("[date]", f"({written}), tired") == "([date]), tired"


@pytest.mark.parametrize(
    "other", ["11.5.2019", "1.5.20190", "1.15.2019", "1 May", "2019", "21 May 2019", "1 march 2019"]
)
def test_other_dates_stay(other: str) -> None:
    assert date_pattern(date(2019, 5, 1)).sub("[date]", other) == other


def test_the_ai_never_gets_the_name_or_birth_date(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)  # Ali, born 2019-05-01
    url = f"{API}/children/{child}/assistant/messages"
    first = client.post(url, headers=owner, json={"text": "ALI was born 2019-05-01 and is tired today", "lang": "en"})
    assert first.status_code == 200, first.text
    assert first.json()["answer"].startswith("This is a pretend answer")
    client.post(url, headers=owner, json={"text": "What should Ali do after 01.05.2019?", "lang": "uz"})
    sent = str(ai.sent)
    assert "ali" not in sent.lower().replace("uzbekistan", "") and "2019" not in sent
    assert ("the child" in sent and "7 years old" in sent) or "years old" in sent
    assert len(ai.sent[1]) == 4  # the instructions, the first question and answer, the new question
    # B92: with Uzbek and Russian endings, and in Cyrillic letters
    mixed = "Alining qoʻli charchadi. Алига нима қилай? У Али болит рука"
    client.post(url, headers=owner, json={"text": mixed, "lang": "uz"})
    sent = str(ai.sent[2]).lower().replace("uzbekistan", "")
    assert "ali" not in sent and "али" not in sent and sent.count("the child") >= 3


def test_the_name_in_every_form() -> None:
    def hidden(name: str, text: str) -> str:
        return name_pattern(name).sub("*", text)

    assert hidden("Madina", "Madinaning, Мадины, Мадине, с Мадиной, Мадинага, madinam") == "*, *, *, с *, *, *"
    assert hidden("Oʻgʻiloy", "Ogiloyga, O'g'iloyning, Угилой, Ўғилой") == "*, *, *, *"
    assert hidden("Тимур", "Тимуру, с Тимуром, Timurga") == "*, с *, *"
    assert hidden("Ali", "alive, align, Alisher") == "alive, align, Alisher"  # other words stay


def test_each_word_of_a_longer_name_is_hidden() -> None:
    """B200"""

    def hidden(name: str, text: str) -> str:
        return name_pattern(name).sub("*", text)

    assert hidden("Ali Vali", "Ali, Valining, Алига, Ali Vali, Vali Ali, ALI-VALI") == "*, *, *, *, *, *"
    assert hidden("Анна-Мария", "Анне, Марию, Anna, Анна Мария") == "*, *, *, *"
    assert hidden("Alijon", "Ali, Alining, Alijonga, Али") == "*, *, *, *"
    assert hidden("Ali V.", "Ali V. has 5 V. balls, Ali") == "* has 5 V. balls, *"  # one letter alone stays
    assert hidden("Ali Vali", "alive, valid, Alisher") == "alive, valid, Alisher"


def test_the_ai_never_gets_the_first_name_of_a_longer_name(client: TestClient, ai: FakeAi) -> None:
    """B200"""
    owner = parent(client)
    child = add_child(client, owner)
    r = client.patch(f"{API}/children/{child}", headers=owner, json={"name": "Umida Karimova"})
    assert r.status_code == 200, r.text
    url = f"{API}/children/{child}/assistant/messages"
    client.post(url, headers=owner, json={"text": "What can Umida do today?", "lang": "en"})
    client.post(url, headers=owner, json={"text": "Умида устала", "lang": "ru"})
    sent = str(ai.sent).lower()
    assert len(ai.sent) == 2 and "umida" not in sent and "умида" not in sent and "karimova" not in sent


# B93: the answer follows the language of the question, not the screen.
def test_the_language_of_the_question() -> None:
    uz, ru, en = Lang.uz, Lang.ru, Lang.en
    assert answer_lang("Что делаем сегодня?", uz) == ru
    assert answer_lang("Bugun nima qilamiz?", ru) == uz
    assert answer_lang("Болам бугун машқ қилмади", ru) == uz  # Uzbek in Cyrillic letters
    assert answer_lang("Bolam bugun mashq qilmadi, устал", ru) == uz  # mixed: most of it is Uzbek
    assert answer_lang("Rebenok segodnya ustal, chto delat?", uz) == ru  # Russian in Latin letters
    assert answer_lang("What do we do today?", uz) == en
    assert answer_lang("Ogiloy", uz) == uz and answer_lang("ok 👍", ru) == ru  # no word tells: the screen's language
    assert answer_lang("Bugun игра", uz) == uz and answer_lang("Bugun игра", ru) == ru  # a tie: the screen's language


def test_a_russian_question_on_the_uzbek_screen_is_answered_in_russian(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"
    client.post(url, headers=owner, json={"text": "Сколько минут нужно играть?", "lang": "uz"})
    assert "Answer in Russian" in ai.sent[-1][0]["content"]
    client.post(url, headers=owner, json={"text": "Болам чарчади, нима қилай?", "lang": "ru"})
    assert "Answer in Uzbek (Latin script)" in ai.sent[-1][0]["content"]
    r = client.post(url, headers=owner, json={"text": "u rebenka sudorogi", "lang": "uz"}).json()
    assert r["emergency"] is True and r["answer"].startswith("Позвоните 103")


def test_free_has_a_daily_limit_and_pro_none(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "free_ai_messages_per_day", 2)
    owner = parent(client)
    on_free(client, owner)
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"

    def ask() -> Response:
        return client.post(url, headers=owner, json={"text": "How long should we play?", "lang": "ru"})

    assert [ask().json()["remainingToday"] for _ in range(2)] == [1, 0]
    assert title(ask()) == (429, "daily_limit")
    on_pro(client, owner)
    assert ask().json()["remainingToday"] is None


def test_another_family_cannot_ask_about_the_child(client: TestClient) -> None:
    child = add_child(client, parent(client))
    r = client.post(
        f"{API}/children/{child}/assistant/messages", headers=parent(client), json={"text": "Hi", "lang": "en"}
    )
    assert r.status_code == 404


# A9.3: emergency words, in each of the three languages, get 103 before any limit or AI call.
EMERGENCIES = {
    "en": "He had a seizure ten minutes ago",
    "ru": "У ребёнка судороги, что делать?",
    "uz": "Bolada tutqanoq boʻldi",
}


@pytest.mark.parametrize("lang", EMERGENCIES)
def test_emergency_words_get_103_first(
    lang: str, client: TestClient, ai: FakeAi, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "free_ai_messages_per_day", 0)  # even with no messages left today
    owner = parent(client)
    r = client.post(
        f"{API}/children/{add_child(client, owner)}/assistant/messages",
        headers=owner,
        json={"text": EMERGENCIES[lang], "lang": lang},
    ).json()
    assert r["emergency"] is True and "103" in r["answer"]
    assert ai.sent == []  # no AI call


def test_emergency_words() -> None:
    for text in (
        "He fell and hit his head",
        "она не дышит",
        "nafas ololmayapti",
        "кучли оғрияпти",
        "boshini urib oldi",
        # B91, the way people type: no apostrophe, x for h, Cyrillic without its special letters, Russian in Latin
        "qattiq ogri",
        "Bola xushidan ketdi",
        "каттик огрияпти",
        "u rebenka sudorogi",
        "on ne dishit",
    ):
        assert is_emergency(text), text
    for text in (
        "Приступайте к упражнению",
        "How long should we play?",
        "Qachon mashq qilamiz?",
        "one dish of plov",
        "Ребёнок сегодня устал. Что делать?",
    ):
        assert not is_emergency(text), text


def test_an_answer_with_a_forbidden_movement_is_replaced(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"  # no answers yet: every cautious restriction
    ai.answer = "Try jumping on a soft mat for five minutes."
    r = client.post(url, headers=owner, json={"text": "What can we do for the legs?", "lang": "en"}).json()
    assert r["answer"].startswith("I can't suggest that") and r["emergency"] is False
    assert "jumping" in ai.sent[0][0]["content"]  # the AI was told what to avoid
    ai.answer = "Squeeze the putty ten times with each hand."
    r = client.post(url, headers=owner, json={"text": "And for the hands?", "lang": "en"}).json()
    assert r["answer"] == ai.answer


# A9.4: the chat is kept until deleted; the therapist gets topics and warnings only, never the chat.
def test_the_chat_is_kept_until_deleted(client: TestClient) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    url = f"{API}/children/{child}/assistant/messages"
    client.post(url, headers=owner, json={"text": "How do we do the putty exercise?", "lang": "en"})
    chat = client.get(url, headers=owner).json()
    assert [(m["speaker"], m["text"][:10]) for m in chat] == [("adult", "How do we "), ("assistant", "This is a ")]
    assert client.get(url, headers=parent(client)).status_code == 404  # another family
    assert client.delete(url, headers=owner).status_code == 204
    assert client.get(url, headers=owner).json() == []

    client.post(url, headers=owner, json={"text": "Again", "lang": "en"})
    me = client.get(f"{API}/me", headers=owner).json()["id"]
    assert client.delete(f"{API}/children/{child}/chats/{me}", headers=owner).status_code == 204  # the owner
    assert client.get(url, headers=owner).json() == []


def test_the_therapist_sees_topics_and_warnings_never_the_chat(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    therapist = share(client, owner, child)
    url = f"{API}/children/{child}/assistant/messages"
    for text in ("How do we do the putty exercise?", "He is tired and refuses the exercise", "У него судороги"):
        client.post(url, headers=owner, json={"text": text, "lang": "en"})
    ai.answer = "Let him jump on the bed."  # replaced: a warning
    client.post(url, headers=owner, json={"text": "Something fun for today?", "lang": "en"})

    r = client.get(f"{API}/therapist/children/{child}/assistant-summary", headers=therapist)
    assert r.status_code == 200, r.text
    s = r.json()
    assert s["questions"] == 4
    assert {t["topic"]: t["count"] for t in s["topics"]}["exercise"] == 2
    assert sorted(w["kind"] for w in s["warnings"]) == ["emergency", "restricted"]
    assert "putty" not in r.text and "jump" not in r.text  # never the words of the chat
    assert client.get(f"{API}/therapist/children/{child}/assistant-summary", headers=parent(client)).status_code in (
        403,
        404,
    )


# A9.6: past the month's AI money the assistant gives fixed answers; emergencies still get 103.
def test_over_the_monthly_limit_fixed_answers(client: TestClient, ai: FakeAi, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "ai_monthly_limit_usd", 0.0)
    owner = parent(client)
    child = add_child(client, owner)
    url = f"{API}/children/{child}/assistant/messages"
    r = client.post(url, headers=owner, json={"text": "How long should we play?", "lang": "en"}).json()
    assert r["answer"].startswith("The assistant has used its time for this month") and ai.sent == []
    r = client.post(url, headers=owner, json={"text": "Он не дышит", "lang": "ru"}).json()
    assert r["emergency"] is True and "103" in r["answer"]


# B30: the assistant knows the child's plan, finished tasks and restrictions; it never suggests a forbidden exercise.
def test_the_ai_knows_the_plan_and_what_was_done(client: TestClient, ai: FakeAi, approved_putty: None) -> None:  # noqa: F811
    owner, child = family_with_plan(client)
    day = next(d for d in client.get(f"{API}/children/{child}/plan", headers=owner).json()["days"] if d["exercises"])
    move_start(client, child, day["day"])  # today is a day with the putty
    url = f"{API}/children/{child}/assistant/messages"
    client.post(url, headers=owner, json={"text": "Что делаем сегодня?", "lang": "en"})  # B93: a Russian question
    told = ai.sent[-1][0]["content"]
    assert "Сжимаем пластилин (not done yet)" in told and "finished 0 tasks" in told and "Suggest no other" in told
    assert client.post(
        f"{API}/children/{child}/done", headers=owner, json={"day": day["day"], "exerciseId": "putty_squeeze"}
    )
    client.post(url, headers=owner, json={"text": "And now?", "lang": "en"})
    told = ai.sent[-1][0]["content"]
    assert "Squeeze the putty (done)" in told and "finished 1 tasks" in told

    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"
    client.post(url, headers=owner, json={"text": "Hi", "lang": "en"})
    assert "no plan yet" in ai.sent[-1][0]["content"]


@pytest.mark.parametrize("answer", ["Try the Little bridge today.", "Сделайте мостик!", "Kichik koʻprik qiling."])
def test_an_answer_naming_a_forbidden_exercise_is_replaced(answer: str, client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    url = f"{API}/children/{add_child(client, owner)}/assistant/messages"  # no answers yet: every cautious restriction
    ai.answer = answer  # "bridge" is ruled out by high_intensity, and its title has no word of the movement list
    r = client.post(url, headers=owner, json={"text": "What else can we do?", "lang": "en"}).json()
    assert r["answer"].startswith("I can't suggest that")


# A9.9: a shared therapist asks the assistant in their own chat; it is not part of the family's summary.
def test_a_shared_therapist_asks_in_their_own_chat(
    client: TestClient, ai: FakeAi, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "free_ai_messages_per_day", 0)
    owner = parent(client)
    child = add_child(client, owner)
    therapist = share(client, owner, child)
    url = f"{API}/children/{child}/assistant/messages"
    client.post(url, headers=owner, json={"text": "How do we do the putty exercise?", "lang": "en"})

    r = client.post(url, headers=therapist, json={"text": "What is next in the plan?", "lang": "ru"})
    assert r.status_code == 200, r.text
    assert r.json()["remainingToday"] is None  # not counted against the family
    assert "a therapist who guides the family" in ai.sent[-1][0]["content"]
    assert client.get(url, headers=therapist).json()[0]["text"] == "What is next in the plan?"
    assert len(client.get(url, headers=owner).json()) == 2  # the parent's chat only: their question and the answer

    s = client.get(f"{API}/therapist/children/{child}/assistant-summary", headers=therapist).json()
    assert s["questions"] == 1 and "plan" not in [t["topic"] for t in s["topics"]]  # the family's question only

    family = parent(client)
    other = share(client, family, add_child(client, family))  # a therapist of another family's child
    assert client.post(url, headers=other, json={"text": "Hi", "lang": "en"}).status_code == 404
    assert client.get(url, headers=other).status_code == 404
    assert client.delete(url, headers=therapist).status_code == 204
    assert client.get(url, headers=therapist).json() == []


# B41: "Everything we store" lists every adult's chat for the owner (never the words); a helper sees only their own.
def test_the_owner_sees_every_chat_about_the_child(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    helper = add_helper(client, owner)
    therapist = share(client, owner, child)
    url = f"{API}/children/{child}/assistant/messages"
    for who in (owner, helper, therapist):
        assert client.post(url, headers=who, json={"text": "A private worry", "lang": "en"}).status_code == 200

    seen = client.get(f"{API}/children/{child}/chats", headers=owner)
    assert seen.status_code == 200, seen.text
    assert [c["messages"] for c in seen.json()] == [2, 2, 2] and "worry" not in seen.text
    mine = client.get(f"{API}/children/{child}/chats", headers=helper).json()
    assert len(mine) == 1
    assert client.delete(f"{API}/children/{child}/chats/{mine[0]['userId']}", headers=owner).status_code == 204
    assert len(client.get(f"{API}/children/{child}/chats", headers=owner).json()) == 2
    assert client.get(f"{API}/children/{child}/chats", headers=parent(client)).status_code == 404


def test_the_ai_is_told_the_childs_own_condition(client: TestClient, ai: FakeAi) -> None:
    """FA9: not every child has cerebral palsy (founders, 2026-10-22)."""
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, {"P9": ["autism"]}).status_code == 200
    client.post(f"{API}/children/{child}/assistant/messages", headers=owner, json={"text": "Hello", "lang": "en"})
    system = ai.sent[-1][0]["content"]
    assert "condition: autism" in system and "cerebral palsy" not in system
