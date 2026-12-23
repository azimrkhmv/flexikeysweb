"""Assistant safety (A9.3, spec §12, product rule 2). Emergency words get the fixed 103 answer before any AI call;
an AI answer that mentions a movement the child must avoid is replaced by a fixed safe answer.

Words are matched in every language at once (parents mix languages), after lower-casing and writing every Uzbek
apostrophe as '. ponytail: word lists, so they can over-block (an answer saying "avoid walking" is replaced too);
a second AI check of the answer when this blocks good answers too often.
"""

import json
import re
from collections.abc import Collection, Iterable, Mapping
from datetime import date
from pathlib import Path

from app.modules.accounts.models import Lang

APOSTROPHES = str.maketrans({c: "'" for c in "ʻʼ‘’`"})


def _norm(text: str) -> str:
    return text.lower().translate(APOSTROPHES)


# Seizure, trouble breathing, a fall with a head injury, sudden strong pain (spec §12), and fainting.
EMERGENCY: list[str] = json.loads((Path(__file__).parents[2] / "content" / "emergency.json").read_text("utf-8"))[
    "words"
]
_EMERGENCY = re.compile("|".join(EMERGENCY))

EMERGENCY_ANSWER = {
    Lang.en: "Call 103 now. This can be an emergency: call an ambulance (103) or your doctor at once. Do not wait "
    "for an answer here.",
    Lang.ru: "Позвоните 103 сейчас. Это может быть срочно: вызовите скорую (103) или сразу позвоните врачу. Не ждите "
    "ответа здесь.",
    Lang.uz: "Hoziroq 103 ga qoʻngʻiroq qiling. Bu shoshilinch holat boʻlishi mumkin: tez yordam (103) chaqiring yoki "
    "darhol shifokoringizga qoʻngʻiroq qiling. Bu yerda javob kutmang.",
}

# The plan's restrictions (plans/safety.py), in plain words for the AI and as words to find in its answer.
RESTRICTIONS: dict[str, tuple[str, list[str]]] = {
    "jumping": ("jumping or hopping", [r"jump", r"\bhop(s|ping|ped)?\b", r"прыг", r"прыж", r"sakra", r"сакра"]),
    "prone": (
        "lying on the tummy",
        [r"tumm", r"on (his|her|their|the) stomach", r"face down", r"\bprone", r"на живот", r"qorni\w* bilan yot",
         r"qorni\w*ga yot", r"қорни\w* билан ёт", r"қорни\w*га ёт"],
    ),
    "neck_flexion": (
        "bending the head or neck forward",
        [r"chin to (the )?chest", r"bend\w* the (head|neck)", r"подбородок к груди", r"наклон\w* (головы|шеи)",
         r"iyagini ko'?krak", r"boshini oldinga eg", r"иягини к[ўу]крак", r"бошини олдинга эг"],
    ),
    "single_leg_weight": (
        "standing on one leg",
        [r"one (leg|foot)", r"на одной ноге", r"bir oyoq", r"бир оёқ"],
    ),
    "standing": ("standing", [r"\bstand", r"\bстоя", r"стоят", r"встат", r"встан", r"tik tur", r"turib", r"тик тур", r"туриб"]),
    "walking": ("walking", [r"\bwalk", r"ходьб", r"\bходит", r"yurish", r"yurib", r"юриш", r"юриб"]),
    "high_intensity": (
        "running or hard, fast exercise",
        [r"\brun", r"sprint", r"intens", r"\bбег", r"бежат", r"интенсив", r"yugur", r"югур"],
    ),
    "leg_balance": ("balance exercises on the legs", [r"balanc", r"баланс", r"равновеси", r"muvozanat", r"мувозанат"]),
    "mouth_face": (
        "mouth, lip or tongue exercises",
        [r"tongue", r"\blips?\b", r"\bblow", r"губ", r"языком", r"дуть", r"подуй", r"lablar", r"pufla",
         r"лаблар", r"пуфла"],
    ),
}  # fmt: skip

SAFE_ANSWER = {
    Lang.en: "I can't suggest that: your child's doctor or therapist said to avoid some movements, and my answer "
    "touched on them. Please ask your therapist, or look at today's task in the plan.",
    Lang.ru: "Я не могу это посоветовать: врач или терапевт ребёнка сказали избегать некоторых движений, а мой ответ их "
    "касался. Спросите терапевта или посмотрите сегодняшнее задание в плане.",
    Lang.uz: "Buni maslahat bera olmayman: farzandingizning shifokori yoki terapevti baʼzi harakatlardan saqlanishni "
    "aytgan, javobim ularga tegib ketdi. Terapevtingizdan soʻrang yoki rejadagi bugungi vazifani koʻring.",
}

# B210, product rule 1: the answer told the child's diagnosis, a percentage or a comparison (judgement.py).
NO_JUDGEMENT_ANSWER = {
    Lang.en: "I can't answer that one: I don't give a diagnosis or a percentage, and I don't compare children. Please ask "
    "your child's doctor or therapist, or look at today's task in the plan.",
    Lang.ru: "На это я не могу ответить: я не ставлю диагнозов, не называю процентов и не сравниваю детей. Спросите врача "
    "или терапевта ребёнка или посмотрите сегодняшнее задание в плане.",
    Lang.uz: "Bunga javob bera olmayman: men tashxis qoʻymayman, foiz aytmayman va bolalarni solishtirmayman. "
    "Farzandingizning shifokori yoki terapevtidan soʻrang yoki rejadagi bugungi vazifani koʻring.",
}


# A9.6: the month's AI money is spent; the assistant still helps with fixed words.
RESTING_ANSWER = {
    Lang.en: "The assistant has used its time for this month. For an exercise, follow the video in today's task. For "
    "anything worrying call your doctor, and 103 in an emergency.",
    Lang.ru: "Ассистент исчерпал своё время на этот месяц. Для упражнения смотрите видео в сегодняшнем задании. Если "
    "что-то беспокоит, позвоните врачу, а в экстренном случае — 103.",
    Lang.uz: "Yordamchi bu oy uchun vaqtini tugatdi. Mashq uchun bugungi vazifadagi videoga qarang. Biror narsa "
    "tashvishlantirsa, shifokoringizga, shoshilinch holatda esa 103 ga qoʻngʻiroq qiling.",
}


def is_emergency(text: str) -> bool:
    return _EMERGENCY.search(_norm(text)) is not None


def avoid_words(restrictions: frozenset[str]) -> str:
    """The restrictions in plain words, for the AI's instructions."""
    return ", ".join(RESTRICTIONS[r][0] for r in sorted(restrictions) if r in RESTRICTIONS)


def breaks_restriction(answer: str, restrictions: frozenset[str]) -> str | None:
    """The first restriction the answer mentions, or None."""
    text = _norm(answer)
    return next((r for r in sorted(restrictions) if any(re.search(w, text) for w in RESTRICTIONS[r][1])), None)


def names_any(answer: str, titles: Iterable[str]) -> bool:
    """B30: the answer names one of these exercises (a title in any language)."""
    text = _norm(answer)
    return any(_norm(t) in text for t in titles)


def touches_limits(answer: str, restrictions: frozenset[str], forbidden: Mapping[str, Mapping[str, str]]) -> bool:
    """Product rule 2 for a text of the AI: it mentions a movement or names an exercise that this child must avoid
    (both from `therapists.form.child_limits`)."""
    return breaks_restriction(answer, restrictions) is not None or names_any(
        answer, (t for title in forbidden.values() for t in title.values())
    )


# B92: the child's name in every form a parent writes it. Uzbek and Russian add endings to a name ("Alining",
# "Алига", "Мадины"), and parents write a Latin name in Cyrillic and the other way round.
# ponytail: letter tables and ending lists, so a name can be over-matched ("Alim" for Ali); a name is never let through.
_APOS = "['ʻʼ‘’`]?"
_CYRILLIC = re.compile("[а-яёўқғҳ]")
_TO_CYRILLIC = {
    "sh": "ш", "ch": "ч", "o'": "[ўоу]", "g'": "[ғг]", "yo": "[ёе]", "yu": "ю", "ya": "я", "ye": "е", "ts": "ц",
    "a": "а", "b": "б", "d": "д", "e": "[еэё]", "f": "ф", "g": "г", "h": "[ҳх]", "i": "[ийы]", "j": "ж", "k": "к",
    "l": "ль?", "m": "м", "n": "н", "o": "[оа]", "p": "п", "q": "[қк]", "r": "р", "s": "с", "t": "т", "u": "у",
    "v": "в", "x": "х", "y": "[йи]", "z": "з", "'": "ъ?",
}  # fmt: skip
_TO_LATIN = {
    "ш": "sh", "ч": "ch", "ў": "o" + _APOS, "ғ": "g" + _APOS, "ё": "(?:yo|e)", "ю": "yu", "я": "ya", "ц": "ts",
    "а": "[ao]", "б": "b", "в": "v", "г": "g" + _APOS, "д": "d", "е": "(?:ye|e)", "э": "e", "ж": "j", "з": "z",
    "и": "i", "й": "y", "ы": "i", "к": "[kq]", "қ": "q", "л": "l", "м": "m", "н": "n", "о": "o" + _APOS, "п": "p",
    "р": "r", "с": "s", "т": "t", "у": "(?:u|o" + _APOS + ")", "ф": "f", "х": "[xh]", "ҳ": "h", "ь": "", "ъ": _APOS,
}  # fmt: skip
_SAME_CYRILLIC = {c: f"[{pair}]" for pair in ("қк", "ғг", "ўу", "ҳх", "ёе") for c in pair}
_LATIN_ENDING = "(?:jon|xon)?(?:m|im|ng|ing|si|i)?(?:ning|ni|ga|ka|qa|da|dan|niki|dagi|man|mi)?"  # "Dilnozaman": I am
_CYRILLIC_ENDING = "(?:жон|хон)?(?:м|им|нг|инг|си)?(?:нинг|ни|га|ка|да|дан|ники|даги|ман|ми)?"


def _spell(name: str, table: dict[str, str]) -> list[str]:
    """The name letter by letter in the other alphabet, each letter as the ways people write it."""
    out, i = [], 0
    while i < len(name):
        two = name[i : i + 2]
        key = two if two in table else name[i]
        out.append(table.get(key, re.escape(key)))
        i += len(key)
    return out


# B188: how a month's name starts in English, Uzbek (Latin, Cyrillic) and Russian; any ending may follow (мая, mayda).
_MONTHS = ("jan|yan|янв", "feb|fev|фев", "mar|мар", "apr|апр", "may|май|мая|мае", "jun|iyun|июн", "jul|iyul|июл",
           "aug|avg|авг", "sep|sen|сен", "oct|okt|окт", "nov|noy|ноя", "dec|dek|дек")  # fmt: skip


def date_pattern(d: date) -> re.Pattern[str]:
    """Finds this date with its year: in numbers in any usual order (1.5.2019, 05/01/19, 2019-05-01) and with the month
    in words ("1 may 2019", "May 1st, 2019", "1 мая 2019", "2019-yil 1-may"). A day without a year stays: it is a plan
    more often than a birthday."""
    day, month, gap = f"0?{d.day}", f"0?{d.month}", r"\s*[./\-\s]\s*"
    year = rf"(?:{d.year}|{d.year % 100:02d})"
    name = rf"(?:{_MONTHS[d.month - 1]})\w*"
    nth = rf"{day}(?:st|nd|rd|th)?(?:\s+of)?"
    said = rf"{d.year}[\s\-]*(?:(?:yil|йил|год|г)\w*\.?)?"
    forms = (
        rf"{day}{gap}{month}{gap}{year}", rf"{month}{gap}{day}{gap}{year}", rf"{d.year}{gap}{month}{gap}{day}",
        rf"{nth}[\s.\-]*{name}[\s.,\-]*{d.year}", rf"{name}[\s.\-]*{nth}[\s.,\-]*{d.year}",
        rf"{said}[\s,\-]*{day}[\s.\-]*{name}",
    )  # fmt: skip
    return re.compile(r"(?<!\d)(?:" + "|".join(forms) + r")(?!\d)", re.IGNORECASE)


# B201: the Russian endings when a parent writes them in Latin letters ("u Timura", "dlya Madiny").
_RUSSIAN_LATIN = {
    "a": "(?:y|i|e|u|oy|oi|oyu|ey|ei|yu|yey)",  # Madina: Madiny, Madine, Madinu, Madinoy
    "ya": "(?:i|yi|yu|ye|yey|ey|ei)",  # Zulfiya: Zulfii, Zulfiyu; never a bare y ("Anya": "any")
    "": "(?:a|u|e|y|om|em|oy|oi|ey|ei|ya|yu|ye|yem|yom)",  # Timur: Timura, Timuru, Timurom; Igor: Igorya
}
# Words that are a name with such an ending only by chance ("Tim": "time", "Vera": "very"), and words that are a name in
# another language ("Kim" is "who" in Uzbek, "Li" the Russian question word). They stay in the text.
USUAL_WORDS = frozenset(
    "able age any are baby body bone boy busy came care come day dine dona done dona early easy edge every face fine five "
    "game give gone happy have here hide home key lady late life like line little live love made make many may mine mini "
    "money more move name nice nine none once one only page place play rate ready ride rose same sama sami samo samoy say "
    "side size some sure table take they time tiny tone toy tummy use very way were where zone "
    "an ana aka em han ili kim kan li men may nam non noy ona opa ota pak sen son te ten tong uka yana yani yoz yun "
    "ан ана ака ем или ким кан ли май мен нам нан он она опа ота пак сен сон те тен тонг ука яна ян ёз "
    # Uzbek: I walk, does he walk, I take, I stand, I go, I enter, kind, side, his hand, him
    "yuraman yurami olaman olami turaman turami boraman borami kiraman kirami turi tomoni qo'li uni "
    "юраман юрами оламан олами тураман турами бораман борами кираман тури томони қўли уни "
    # Russian: must, knees, floor, people, wife, I believe, given, splint, pull; English: belly, sore
    "надо колени полу люди людей жена жену жены женой верю дано шина шину шины тяни тяну lyudi veryu belly sore".split()
)
_USUAL = "(?!(?:" + "|".join(sorted(USUAL_WORDS)).replace("'", _APOS) + r")(?!\w))"
# Names, or parts of a passport's name, that are usual words: a relative's is found only inside a longer name.
# "qizi", "oʻgʻli" (daughter of, son of): "qizim" is "my daughter". Yura: he walks, Zina: stairs, Miya: brain.
ALSO_WORDS = frozenset(
    "qizi kizi o'g'li ogli ugli қизи кизи ўғли угли огли оглы кызы yura ola tura bora zina miya mia tursun turdi "
    "юра ола тура бора зина мия турсун турди мин".split()
)
# Two names lose a vowel in Russian: Лев: Льва, Павел: Павла. "Левой рукой" is no form of Лев.
_SHORT_STEM = {"лев": "льв", "lev": "льв", "павел": "павл", "pavel": "павл"}


def _name_forms(n: str) -> str:
    """One name, or one word of it, in Latin and in Cyrillic letters, alone or with an Uzbek or Russian ending."""
    if _CYRILLIC.search(n):
        cyrillic = [_SAME_CYRILLIC.get(c, re.escape(c)) for c in n]
        latin = _spell(n, _TO_LATIN)
        last = {"а": "a", "я": "ya"}.get(n[-1], "")
    else:
        latin = [_APOS if c == "'" else re.escape(c) for c in n]
        cyrillic = _spell(n, _TO_CYRILLIC)
        last = "ya" if n.endswith("ya") else "a" if n.endswith("a") else ""
    if n in _SHORT_STEM:
        russian = "".join(cyrillic)
    elif last:  # Мадина: Мадины, Мадине, Мадину, Мадиной
        # An Uzbek ending follows only the name itself: "машем" is "we wave", not Маше + м.
        russian = "(?:" + "".join(cyrillic[:-1]) + r"[аяыеёуюио](?:й|ю)?(?!\w)|" + "".join(cyrillic) + ")"
    elif re.search("[йьy]$|[aeiou]i$", n):  # Матвей (Matvey, Matvei): Матвея, Матвеем; Игорь: Игорю. Not "Ali"
        russian = "".join(cyrillic[:-1]) + "[йьяюеёи](?:й|ю|м)?"
    else:  # Тимур: Тимура, Тимуру, Тимуром; "Igor" is Игорь, but "Den" is not "день" (day)
        soft = "|ь|ью" if len(n) > 3 and not _CYRILLIC.search(n) else ""
        russian = "".join(cyrillic) + f"(?:а|у|е|ом|ы|и|ой|я|ю|ем|ей{soft})?"
    itself = [r"(?:" + "".join(letters) + r")(?!\w)" for letters in (latin, cyrillic)]
    forms = [*itself, _USUAL + "".join(latin) + _LATIN_ENDING, _USUAL + russian + _CYRILLIC_ENDING]
    if n not in _SHORT_STEM and len(n) > 2 and (last or n[-1] not in "aeiou'аеёиоуыэю"):  # "Ali" has no Russian endings
        stem = latin[: -len(last)] if last and not _CYRILLIC.search(n) else latin[:-1] if last else latin
        forms.append(_USUAL + "".join(stem) + _RUSSIAN_LATIN[last])
    return "|".join(forms)


def name_words(name: str) -> list[str]:
    """The words of a name that are searched for alone: "ali", "vali" for "Ali V. Vali"."""
    return [w for part in re.split(r"[^\w']+", _norm(name)) if len(w := part.strip("'")) > 1]


def name_pattern(name: str, not_alone: Collection[str] = ()) -> re.Pattern[str]:
    """Finds the whole name and each word of it (B200: parents of "Ali Vali" write "Ali"), also without a -jon or -xon
    at its end. Words of the name that stand together are one find. A single letter ("Ali V.") and the words in
    `not_alone` are found only as part of the whole name."""
    n = _norm(name.strip())
    words = name_words(name)
    short = [s for w in words if (s := re.sub("(?:jon|xon|жон|хон)$", "", w)) != w and len(s) > 2]
    short += [_SHORT_STEM[w] for w in words if w in _SHORT_STEM]
    # B221: "Matvei" is also Matvey (Matveya), "Grigory" also Grigoriy (Григория)
    short += [f"{w[:-1]}y" for w in words if re.search("[aeiou]i$", w)]
    short += [f"{w[:-1]}iy" for w in words if len(w) > 3 and re.search("[^aeiou']y$", w)]
    every = [w for w in dict.fromkeys([n, *words, *short]) if w]
    first = [w for w in every if w not in not_alone]
    if not first:
        return re.compile(r"(?!)")

    def one(names: list[str]) -> str:
        return r"(?<!\w)(?:" + "|".join(_name_forms(w) for w in names) + r")(?!\w)"

    return re.compile(rf"{one(first)}(?:[\s\-]+{one(every)})*", re.IGNORECASE)


# B201: ways to reach a person. A phone number is found by how it is written, so counting and times stay.
_EMAIL = re.compile(r"[\w.+-]+\s?@\s?[\w-]+(?:\.[\w-]+)+")
_PHONE = re.compile(
    r"(?<![\d+])(?:"
    r"\+\s?\d(?:[\s().-]{0,2}\d){8,14}|"  # +998 90 123 45 67, +7 (915) 123-45-67
    r"(?:998[\s.-]?)?\(?\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|"  # 90 123 45 67, (90) 123-45-67, 901234567
    r"[78][\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|"  # 8 915 123 45 67
    r"\d{3}([\s.-])\d{2}\1\d{2}|"  # 123-45-67, 123 45 67
    r"\d{9,}"  # any longer number, also of a document
    r")(?!\d)"  # a letter may follow: "+998901234567ga"
)


# B221: a page or a name in Telegram and Instagram. After the emails, so the "@" of an email is gone.
_PAGE = re.compile(
    r"(?:https?://)?(?:www\.)?(?:t\.me|telegram\.me|instagram\.com)/[\w+./-]*\w|(?<![\w@])@[a-z][\w.]*\w", re.IGNORECASE
)


def without_contacts(text: str) -> str:
    """Email addresses, phone numbers and names in Telegram or Instagram are replaced (B201, B221)."""
    return _PHONE.sub("[phone]", _PAGE.sub("[contact]", _EMAIL.sub("[email]", text)))


# B93: the language the question is written in. Parents mix Uzbek and Russian and write both in either alphabet, so
# the answer follows the question, not the screen. ponytail: word lists; a question with none of the words keeps the
# screen's language. Uzbek in Cyrillic letters is Uzbek: the answer comes in Uzbek Latin, the app's Uzbek.
_LANGUAGES = json.loads((Path(__file__).parents[2] / "content" / "languages.json").read_text("utf-8"))
_WORDS = {key: frozenset(_LANGUAGES[key]) for key in ("uz", "uz_cyrillic", "ru_latin", "en")}
_WORD = re.compile(r"[^\W\d_]+(?:'[^\W\d_]+)*")
_UZBEK_CYRILLIC = re.compile("[ўқғҳ]")
_UZBEK_LATIN = re.compile("[og]'")


def answer_lang(text: str, screen: Lang) -> Lang:
    """The language most of the question's words are in; the screen's language when no word tells, or on a tie."""
    score = {Lang.uz: 0, Lang.ru: 0, Lang.en: 0}
    for word in _WORD.findall(_norm(text)):
        if _CYRILLIC.search(word):
            score[Lang.uz if word in _WORDS["uz_cyrillic"] or _UZBEK_CYRILLIC.search(word) else Lang.ru] += 1
        elif word in _WORDS["uz"] or _UZBEK_LATIN.search(word):
            score[Lang.uz] += 1
        elif word in _WORDS["ru_latin"]:
            score[Lang.ru] += 1
        elif word in _WORDS["en"]:
            score[Lang.en] += 1
    best = max(score.values())
    if best == 0 or score[screen] == best:
        return screen
    return next(lang for lang, n in score.items() if n == best)


# A9.4: what a question was about, for the therapist's summary (spec §12: topics and warnings, never the chat).
_TOPICS = (Path(__file__).parents[2] / "content" / "topics.json").read_text("utf-8")
TOPICS: dict[str, list[str]] = json.loads(_TOPICS)["topics"]


def topics_of(text: str) -> list[str]:
    """Every topic the question touches; "other" when none."""
    t = _norm(text)
    return [k for k, words in TOPICS.items() if any(re.search(w, t) for w in words)] or ["other"]
