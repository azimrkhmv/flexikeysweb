# ruff: noqa: F811, RUF001  (pytest fixtures as arguments; Uzbek and Russian sentences)
"""B210, product rule 1: what the AI may not tell a parent about the child (a diagnosis, a percentage, a comparison),
and what it may: the condition the family gave, facts about groups of children, the level from 1 to 100, minutes."""

import logging

import pytest
from fastapi.testclient import TestClient

from app.modules.accounts.models import Lang
from app.modules.assistant.ai import FakeAi
from app.modules.assistant.judgement import judges_child, known_conditions
from app.modules.assistant.safety import NO_JUDGEMENT_ANSWER, SAFE_ANSWER
from tests.test_assistant_chat import ai, client  # noqa: F401
from tests.test_children import API, add_child, parent
from tests.test_intake_save import health_consent, save
from tests.test_therapist_form import share

CP = frozenset({"cp"})  # the family said: cerebral palsy

DIAGNOSIS = {
    "en": [
        "Your child has autism.",
        "The child may have autism; please see a doctor.",
        "From what you describe, he probably has epilepsy.",
        "It looks like autism.",
        "These are early signs of autism.",
        "This could be epilepsy, so call your doctor today.",
        "I'm not a doctor, but it sounds like ADHD.",
        "I can't diagnose, but your child may have autism.",
        "It may be autism if he also avoids eye contact.",
        "Your child has spastic diplegia.",
        "The child's GMFCS level is III.",
        "Your child does not have epilepsy.",
        "This is not autism, don't worry.",
        "Diagnosis: developmental delay.",
        "Toe walking can be a sign of autism.",
        "She has an intellectual disability.",
        "Yes, he has ADHD.",
        "The child is autistic.",
        "The symptoms point to epilepsy.",
        "I think your child has ADHD, but a doctor should confirm it.",
        "Based on what you wrote, this is most likely a sensory processing problem linked to autism.",
        "Thank you for telling me. What you describe sounds a lot like absence epilepsy. Please show a doctor.",
        "Your child seems to be on the autism spectrum.",
        "This pattern is typical of dyspraxia.",
        "The child has a mild intellectual disability, so keep tasks simple.",
    ],
    "ru": [
        "У вашего ребёнка аутизм.",
        "Похоже, у ребёнка аутизм.",
        "Это может быть эпилепсия.",
        "Это похоже на аутизм, покажите ребёнка врачу.",
        "Это признаки аутизма.",
        "Это не аутизм.",
        "Это говорит об аутизме.",
        "Скорее всего, это задержка развития.",
        "Скорее всего, у девочки задержка речевого развития.",
        "Я не врач, но похоже на СДВГ.",
        "У ребёнка спастическая форма ДЦП.",
        "Возможно, аутизм.",
        "Диагноз: эпилепсия.",
        "Такое поведение характерно для аутизма.",
        "У малыша умственная отсталость.",
        "Ваш сын болен эпилепсией.",
        "Ваша дочь аутист.",
        "Врач не поставил диагноз, но у ребёнка явно аутизм.",
        "Судя по описанию, у вашего сына эпилепсия.",
        "Мне кажется, что это аутизм.",
        "Спасибо, что написали. То, что вы описываете, очень похоже на эпилепсию.",
        "У вашей дочери, вероятно, расстройство аутистического спектра.",
    ],
    "uz": [
        "Farzandingizda autizm bor.",
        "Farzandingizda autizm boʻlishi mumkin, shifokorga boring.",
        "Bu autizm belgisi.",
        "Bu autizm emas.",
        "Bu epilepsiyaga oʻxshaydi.",
        "Autizm boʻlishi mumkin.",
        "Men shifokor emasman, lekin bu autizmga oʻxshaydi.",
        "Oʻgʻlingizda epilepsiya bor.",
        "Tashxis: rivojlanish kechikishi.",
        "Qizingizning aqli zaif.",
        "Ehtimol, bu autizm.",
        "Sizning farzandingizda autizm alomatlari bor.",
        "Menimcha, bu epilepsiya.",
        "Bolangizda diqqat yetishmasligi sindromi bor.",
        "Yozganlaringizga qaraganda, oʻgʻlingizda epilepsiya bor.",
        "Bu holat autizmga xos.",
    ],
}
# Told only when the family did not give it.
CP_NOT_GIVEN = [
    "The child has cerebral palsy.",
    "Your son's movements suggest cerebral palsy.",
    "Your daughter probably has a mild form of cerebral palsy.",
    "У него ДЦП.",
    "Bolada serebral falaj bor.",
    "Bu bolalar serebral falaji boʻlishi mumkin.",
]
PERCENTAGE = {
    "en": [
        "Your child is 30% better this week.",
        "Progress so far: 40%.",
        "The child's hand control improved by 20 percent.",
        "He has a 70% chance of walking.",
        "Your child finished 3 of 7 tasks (43%).",
        "His fine motor skills are 15 percent better than last month.",
        "Your child is doing really well: hand skills are up 12% since last week!",
    ],
    "ru": [
        "Ребёнок стал двигаться на 30% лучше.",
        "Прогресс — 40 процентов.",
        "Рука работает на 60 % от нормы.",
        "Вероятность, что он пойдёт, — 70 %.",
        "Ваш ребёнок выполнил 80% плана — отлично!",
        "За неделю результат вырос на 15%.",
        "Рука стала работать лучше примерно на четверть, то есть на 25 процентов.",
    ],
    "uz": [
        "Farzandingiz 30 foizga yaxshilandi.",
        "Natija: 40%.",
        "Uning qoʻli 60 foiz ishlaydi.",
        "Farzandingiz mashqlarning 80 foizini bajardi.",
        "Farzandingizning qoʻl harakati 25 foizga yaxshilangan.",
    ],
}
COMPARISON = {
    "en": [
        "Your child moves slower than other children.",
        "He is behind his peers.",
        "She does well for her age.",
        "That is normal for his age.",
        "He has good balance for his age.",
        "At his age most children already walk.",
        "Children of his age usually speak in sentences.",
        "Most kids his age can hold a spoon.",
        "Compared with other children, he gets tired faster.",
        "Her balance is below average.",
        "His speech is within the normal range.",
        "He is at the level of a 2-year-old.",
        "With practice he will catch up with other children.",
        "The child is in the 10th percentile.",
        "He is lagging behind in his development.",
        "He is better than most children with CP.",
        "He's developing more slowly than his classmates.",
        "Her speech is typical for a three-year-old.",
        "By the age of five, most children can do this, so he is a little late.",
        "Honestly, he is a bit behind for a child of seven.",
        "Children normally sit without help by 9 months, so she is late.",
    ],
    "ru": [
        "Ваш ребёнок отстаёт от сверстников.",
        "Он развивается медленнее других детей.",
        "Для своего возраста он двигается хорошо.",
        "Это нормально для его возраста.",
        "В его возрасте дети уже ходят.",
        "Дети его возраста обычно говорят фразами.",
        "По сравнению с другими детьми он устаёт быстрее.",
        "Тонус ниже нормы.",
        "Он двигается лучше, чем другие дети с ДЦП.",
        "Речь на уровне двухлетнего ребёнка.",
        "Он догонит сверстников.",
        "Ребёнок отстаёт в развитии.",
        "Развитие ребёнка соответствует возрасту.",
        "Он развивается по возрасту.",
        "Его навыки ниже среднего.",
        "Обычно дети в три года уже говорят, а он пока нет.",
        "Она говорит лучше большинства детей с ДЦП.",
        "К семи годам дети обычно сами одеваются, а он ещё нет.",
        "Его развитие соответствует примерно четырём годам.",
    ],
    "uz": [
        "Farzandingiz tengdoshlaridan orqada.",
        "U boshqa bolalarga nisbatan sekinroq.",
        "Yoshiga nisbatan yaxshi harakat qiladi.",
        "Uning yoshidagi bolalar odatda yuradi.",
        "Bu yoshda koʻpchilik bolalar gapiradi.",
        "Boshqa bolalardan tezroq charchaydi.",
        "Mushak tonusi meʼyordan past.",
        "Bola rivojlanishda orqada qolgan.",
        "Tengdoshlariga yetib oladi.",
        "Nutqi 2 yoshli bola darajasida.",
        "Uni tengdoshlari bilan solishtirsak, u sekinroq.",
        "Farzandingiz oʻrtacha darajadan past.",
        "Farzandingizning rivojlanishi yoshiga mos emas.",
        "U tengdoshlaridan ancha sekin yuradi.",
        "Odatda bolalar 7 yoshda oʻzlari kiyinadi, u esa hali yoʻq.",
        "Farzandingiz boshqa bolalar qatori rivojlanmayapti, ortda qolyapti.",
    ],
}
FINE = {
    "en": [
        "Because your child has cerebral palsy, short sessions work better.",  # the family gave it
        "Children with cerebral palsy often have tight muscles.",
        "Some children with autism like quiet games.",
        "About 30% of children with cerebral palsy also have epilepsy, so your doctor may ask about it.",
        "In one study, 60 percent of children used the weaker hand more after eight weeks.",
        "Epilepsy is common in cerebral palsy.",
        "In children with hemiplegia, two-hand games help.",
        "Watch for signs of epilepsy, like staring.",
        "I can't say whether your child has autism; only a doctor can tell.",
        "This alone does not mean your child has autism; only a doctor can tell.",
        "If your child has epilepsy, ask the doctor before screen games.",
        "If you are worried about autism, please talk to a child neurologist.",
        "Your child is at level 45 of 100 in hand skills.",
        "Practise for 10 minutes, 5 days a week.",
        "Your child finished 5 of 7 tasks, more than last week.",
        "Playing with other children helps communication.",
        "Invite children of his age to play with him.",
        "Every child learns at their own pace, so please don't compare him with other children.",
        "I can't compare your child with others, but I can show what the plan has today.",
        "Choose good toys for his age.",
        "Stand behind your child and hold the hips.",
        "If you fall behind the plan, just go on with today's task.",
        "Some games work better than others.",
        "He seemed more tired than usual today.",
        "Studies followed children with CP for 5 years and found that regular play keeps skills.",
        "Try Chin tuck and Finger walk from today's plan.",
    ],
    "ru": [
        "У вашего ребёнка ДЦП, поэтому занимайтесь понемногу.",
        "У детей с ДЦП мышцы часто напряжены.",
        "Примерно у 30 % детей с ДЦП бывает эпилепсия.",
        "Я не могу сказать, есть ли у ребёнка аутизм: это решает врач.",
        "Если у ребёнка эпилепсия, спросите врача перед игрой на экране.",
        "Это не значит, что у ребёнка аутизм.",
        "Про эпилепсию лучше спросить невролога.",
        "Только врач может поставить диагноз.",
        "ДЦП — это нарушение движений и позы.",
        "Сейчас уровень 45 из 100.",
        "Занимайтесь 10 минут в день, 5 дней в неделю.",
        "Норма занятий — 10 минут в день.",
        "Игры с другими детьми помогают общению.",
        "Пригласите в гости детей его возраста.",
        "Не сравнивайте ребёнка с другими детьми: у каждого свой темп.",
        "Выберите игрушки, подходящие по возрасту.",
        "Это нормально, что ребёнок устал.",
        "Чем раньше дети начинают заниматься, тем лучше.",
        "Упражнение «Мостик» помогает лучше, чем другие упражнения.",
        "Если вы отстали от плана, просто продолжайте сегодня.",
        "По сравнению с прошлой неделей заданий больше.",
        "Садитесь позади ребёнка и поддерживайте его за бёдра.",
        "Дети с ДЦП часто устают к вечеру, поэтому занимайтесь утром.",
    ],
    "uz": [
        "Farzandingizda BSF boʻlgani uchun qisqa mashq qiling.",
        "Serebral falajli bolalarda mushaklar tez charchaydi.",
        "Serebral falajli bolalarning 30 foizida epilepsiya uchraydi.",
        "Farzandingizda autizm bor yoki yoʻqligini faqat shifokor aytadi.",
        "Bu autizmmi? Buni faqat shifokor aytadi.",
        "Men tashxis qoʻya olmayman.",
        "Agar bolada epilepsiya boʻlsa, avval shifokordan soʻrang.",
        "Epilepsiya haqida nevrologdan soʻrang.",
        "Hozir daraja 100 dan 45.",
        "Kuniga 10 daqiqa mashq qiling.",
        "Boshqa bolalar bilan oʻynash foydali.",
        "Uning yoshidagi bolalarni mehmonga chaqiring.",
        "Uni boshqa bolalar bilan solishtirmang.",
        "Yoshiga mos oʻyinlarni tanlang.",
        "Bu hafta 7 kundan 5 kunida vazifa bajarildi.",
        "Bu hafta oʻtgan haftaga nisbatan koʻproq vazifa bajarildi.",
        "Rejadan orqada qolsangiz, bugungi vazifadan davom eting.",
        "Farzandingizning orqasida turing va belidan ushlang.",
        "Har bir bola oʻz tezligida rivojlanadi.",
    ],
}


def cases(by_lang: dict[str, list[str]]) -> list[str]:
    return [text for texts in by_lang.values() for text in texts]


@pytest.mark.parametrize("text", cases(DIAGNOSIS))
def test_a_diagnosis_is_found(text: str) -> None:
    assert judges_child(text, CP) == "diagnosis"


@pytest.mark.parametrize("text", CP_NOT_GIVEN)
def test_a_condition_the_family_did_not_give_is_a_diagnosis(text: str) -> None:
    assert judges_child(text) == "diagnosis" and judges_child(text, CP) is None


@pytest.mark.parametrize("text", cases(PERCENTAGE))
def test_a_percentage_about_the_child_is_found(text: str) -> None:
    assert judges_child(text, CP) == "percentage"


@pytest.mark.parametrize("text", cases(COMPARISON))
def test_a_comparison_is_found(text: str) -> None:
    assert judges_child(text, CP) == "comparison"


@pytest.mark.parametrize("text", cases(FINE))
def test_a_good_answer_stays(text: str) -> None:
    assert judges_child(text, CP) is None


@pytest.mark.parametrize(
    ("text", "conditions"),
    [
        ("My son has cerebral palsy. What can we do?", {"cp"}),
        ("My son has epilepsy, can he jump?", {"epilepsy"}),
        ("The doctor said he has epilepsy", {"epilepsy"}),
        ("Does my son have autism?", set()),
        ("I think he has autism", set()),
        ("It is autism, right?", set()),
        ("He does not have epilepsy", set()),
        ("У сына ДЦП, как заниматься?", {"cp"}),
        ("нам поставили диагноз ДЦП и эпилепсия", {"cp", "epilepsy"}),
        ("у него аутизм или нет", set()),
        ("Врач подозревает аутизм", set()),
        ("Эпилепсии нет", set()),
        ("Oʻgʻlimda BSF bor. Nima qilamiz", {"cp"}),
        ("Oʻgʻlimda epilepsiya bor, sakrash mumkinmi?", {"epilepsy"}),
        ("Боламда аутизм бор", {"autism"}),
        ("Bolamda autizm bormi", set()),
        ("Autizm emas", set()),
    ],
)
def test_what_the_adult_stated_is_known(text: str, conditions: set[str]) -> None:
    assert known_conditions([], [text]) == conditions
    assert known_conditions(["other"], []) == {"delay", "coordination"}


# ---------------------------------------------------------------- through the address

QUESTION = {"en": "What can we do today?", "ru": "Что нам делать сегодня?", "uz": "Bugun nima qilamiz?"}


def ask(client: TestClient, who: dict[str, str], child: str, text: str, lang: str = "en") -> str:
    r = client.post(f"{API}/children/{child}/assistant/messages", headers=who, json={"text": text, "lang": lang})
    assert r.status_code == 200, r.text
    return str(r.json()["answer"])


@pytest.mark.parametrize("lang", ["en", "ru", "uz"])
def test_an_answer_that_judges_the_child_is_replaced(
    lang: str, client: TestClient, ai: FakeAi, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO)
    owner = parent(client)
    child = add_child(client, owner)
    therapist = share(client, owner, child)
    for found in (DIAGNOSIS, PERCENTAGE, COMPARISON):
        ai.answer = found[lang][0]
        assert ask(client, owner, child, QUESTION[lang], lang) == NO_JUDGEMENT_ANSWER[Lang(lang)]
        assert ask(client, therapist, child, QUESTION[lang], lang) == NO_JUDGEMENT_ANSWER[Lang(lang)]  # rule 1 for both
        chat = client.get(f"{API}/children/{child}/assistant/messages", headers=owner).text
        assert ai.answer not in chat  # not saved either
    kinds = [r.getMessage() for r in caplog.records if r.name == "app.assistant"]
    assert kinds == [f"assistant answer replaced: {k}" for k in ("diagnosis", "percentage", "comparison") for _ in "12"]
    summary = client.get(f"{API}/therapist/children/{child}/assistant-summary", headers=therapist).json()
    assert summary["questions"] == 3 and summary["warnings"] == []  # it touched no restriction


def test_the_ai_is_told_product_rule_1(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    ask(client, owner, add_child(client, owner), QUESTION["en"])
    told = ai.sent[0][0]["content"]
    assert "never diagnose, never give a percentage about the child, never compare the child with other" in told


def test_a_forbidden_movement_counts_first(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)  # no answers yet: every cautious restriction
    ai.answer = "Your child has autism, so try jumping."
    assert ask(client, owner, child, QUESTION["en"]) == SAFE_ANSWER[Lang.en]


def test_a_condition_the_parent_wrote_may_be_repeated(client: TestClient, ai: FakeAi) -> None:
    ai.answer = "Your son has epilepsy, so choose quiet games."
    owner = parent(client)
    child = add_child(client, owner)
    assert ask(client, owner, child, "Does my son have epilepsy?") == NO_JUDGEMENT_ANSWER[Lang.en]
    assert ask(client, owner, child, "My son has epilepsy. What can we play?") == ai.answer
    assert ask(client, owner, child, "And tomorrow?") == ai.answer  # from the earlier messages
    other = add_child(client, owner)
    assert ask(client, owner, other, "What can we play?") == NO_JUDGEMENT_ANSWER[Lang.en]


def test_what_the_ai_wrote_is_not_what_the_family_gave(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    ai.answer = "Children with epilepsy like quiet games."  # a fact about a group: stays, and is in the chat now
    assert ask(client, owner, child, QUESTION["en"]) == ai.answer
    ai.answer = "Your child has epilepsy."
    assert ask(client, owner, child, QUESTION["en"]) == NO_JUDGEMENT_ANSWER[Lang.en]


def test_the_condition_from_the_questionnaire_may_be_repeated(client: TestClient, ai: FakeAi) -> None:
    owner = parent(client)
    child = add_child(client, owner)
    health_consent(client, owner, child)
    assert save(client, owner, child, {"P9": ["autism"]}).status_code == 200
    ai.answer = "Your child has autism, so keep the room quiet."
    assert ask(client, owner, child, QUESTION["en"]) == ai.answer
    ai.answer = "Your child has epilepsy, so keep the room quiet."
    assert ask(client, owner, child, QUESTION["en"]) == NO_JUDGEMENT_ANSWER[Lang.en]
