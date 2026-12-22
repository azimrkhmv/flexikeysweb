# ruff: noqa: RUF001, RUF003  (Uzbek and Russian words)
"""Product rule 1 for the AI's texts (B210): no diagnosis, no percentage about the child, no comparison with other
children or an age group. The AI is told so; this is the second line, as `breaks_restriction` is for product rule 2.

A text is read part by part (a sentence, or what stands after a "but"), in uz, ru and en at once: parents mix languages.
A condition that the family gave may be repeated, and facts about groups of children pass.
ponytail: word lists. They are made to let good answers through, so a new way to say it can slip past; a second AI check
of the answer when that happens too often.
"""

import re
from collections.abc import Collection, Iterable

from app.modules.assistant.safety import APOSTROPHES

_W = r"(?:[\w'-]+ )"  # one more word in between

# ---------------------------------------------------------------- the conditions

CONDITIONS = {
    "cp": r"cerebral palsy|\bcp\b|церебральн\w* паралич\w*|\bдцп\b|serebral falaj\w*|miya falaj\w*|\bbsf\w*|\bdcp\b|"
    r"\bdsp\b|\bdtsp\b|церебрал фалаж\w*|\bбсф\w*",
    "cp_type": r"spastic (?:cerebral|cp|type|form)\w*|"
    r"\w*(?:diplegi|hemiplegi|quadriplegi|tetraplegi|hemipar|tetrapar)\w*|"
    r"\w*(?:диплеги|гемиплеги|тетраплеги|гемипарез|тетрапарез)\w*|dyskinetic|athetoid|ataxic|"
    r"спастическ\w* (?:форм|тип|дцп|паралич)\w*|гиперкинетическ\w*|атаксическ\w*|spastik (?:shakl|tur|bsf)\w*|"
    r"\bgmfcs\b|\bmacs\b",
    "autism": r"\bautis\w*|\basd\b|asperger\w*|\bаутис?т?[изс]\w*|\bрас\b|аспергер\w*|\bautizm\w*",
    "adhd": r"\badhd\b|attention deficit\w*|\bсдвг\b|дефицит\w* внимания|diqqat (?:yetishmasli|tanqisli)\w*",
    "epilepsy": r"\bepilep\w*|\bэпилеп\w*|tutqanoq kasalli\w*",
    "down": r"down'?s? syndrome|синдром\w* дауна|daun sindrom\w*|трисоми\w*|trisomy",
    "intellect": r"(?:intellectual|mental)(?:ly)? (?:disab|impair|retard|delay)\w*|умственн\w* отстал\w*|"
    r"интеллектуальн\w* (?:нарушени|недостаточност|отставани)\w*|aqli zaif\w*|aqliy (?:zaif|qoloq|nuqson)\w*",
    "delay": r"(?:developmental|development|global|speech|language|motor) delay\w*|developmentally delayed|"
    r"delay\w* (?:in )?(?:development|speech|language)|задержк\w* (?:[\w-]+ )?(?:развити|реч)\w*|\bзпрр?\b|\bзрр\b|"
    r"(?:rivojlanish|nutq)\w* kechik\w*",
    "coordination": r"dyspraxi\w*|coordination disorder\w*|диспракси\w*|нарушени\w* координации|dispraksi\w*|"
    r"koordinatsiya buzilish\w*",
    "other": r"dystroph\w*|дистрофи\w*|distrofi\w*|spinal muscular\w*|\bсма\b|dyslexi\w*|дислекси\w*|disleksi\w*|"
    r"(?:hydro|micro)ceph\w*|(?:гидро|микро)цефал\w*|gidrotsefal\w*|encephalopath\w*|энцефалопати\w*|ensefalopati\w*|"
    r"scolio\w*|сколиоз\w*|skolioz\w*|dysplasia\w*|дисплази\w*|displazi\w*",
}  # fmt: skip
_CONDITION = {key: re.compile(words) for key, words in CONDITIONS.items()}
_ANY = "|".join(CONDITIONS.values())
# The questionnaire's answer (P9, plans/ai_plan.py CONDITIONS): what the family gave with it.
_P9 = {
    "cp": ("cp",), "autism": ("autism",), "down": ("down",), "speech_delay": ("delay",), "adhd": ("adhd",),
    "other": ("delay", "coordination"),
}  # fmt: skip

# ---------------------------------------------------------------- who the words are about

_CHILD = re.compile(
    rf"\b(?:your|the|this) {_W}?(?:child|son|daughter|kid|boy|girl|baby)\b|\b(?:he|she|him|her|his)\b|\bребенок\b|"
    rf"\bребенк\w*|\bваш\w* {_W}?(?:сын|доч|малыш|мальчик|девочк)\w*|"
    rf"\b(?:сын|сына|сыну|дочь|дочери|дочка|дочки|малыш|малыша)\b|"
    r"\bу (?:девочки|мальчика)\b|\b(?:он|она|его|ее|ему|ей|него|нее|нему|ней|ним)\b|"
    r"\b(?:farzandingiz|bolangiz|o'g'lingiz|qizingiz|farzand|bola)(?:da|ga|ni|ning|dan|si)?\b|\bun(?:da|ga|ing)\b"
)
_GROUP = re.compile(
    r"\b(?:children|kids|people|babies|stud(?:y|ies)|research|patients|adults|детей|дети|детям|детьми|людей|люди|"
    r"исследовани\w*|пациент\w*|bolalar\w*|odamlar\w*|tadqiqot\w*|bemorlar\w*)\b"
)
_CLASS = re.compile(  # "children with autism", "ребёнок с ДЦП", "autizmli bolalar": not this child
    rf"(?<!like )\b(?:a child|children|kids|people|person|babies|adults|patients|someone|those|families) {_W}?(?:with|"
    rf"who have|who has|having) {_W}{{0,2}}(?:{_ANY})(?:(?:,| and| or) (?:{_ANY}))*|"
    rf"(?<!вашего )(?<!вашему )(?<!ваш )\b(?:дет|ребен|люд|пациент|малыш|человек|семь|семей)\w* (?:с|"
    rf"со) {_W}{{0,2}}(?:{_ANY})(?:(?:,| и| или) (?:{_ANY}))*|(?:{_ANY})(?: bo'lgan| bor| bilan og'rigan|"
    rf" bilan yashaydigan| tashxisli)? (?:bola|odam|kishi|bemor|farzand)(?:lar\w*)?\b"
)

# ---------------------------------------------------------------- a diagnosis

_OPEN = re.compile(  # "I can't say whether", "only a doctor can tell", "if he has": the condition is named, not told
    rf"\b(?:can't|cannot|can not|couldn't|won't|unable to|not able to|don't|do not) {_W}{{0,2}}"
    r"(?:say|tell|know|diagnos\w*|confirm|decide|judge|answer)|(?<!as )\b(?:if|whether|unless)\b|"
    rf"\bonly {_W}{{0,2}}(?:doctor|specialist|neurologist|psychiatrist|professional)s?\b|"
    rf"(?:n't|\bnot) {_W}{{0,2}}mean\b|\brule out\b|\b(?:check|screen|test)\w* {_W}{{0,3}}for\b|"
    r"\bне (?:могу|можем|знаю|берусь|вправе|ставлю|буду)\b|\bне (?:обязательно )?(?:значит|означает)\b|\bнельзя\b|"
    r"\bесли\b|\bли\b|"
    rf"\b(?:только|лишь) {_W}?(?:врач|специалист|невролог|психиатр|доктор)\w*|\b(?:исключить|провер\w+|обследова\w+)\b|"
    rf"olmayman\b|\bbilmayman\b|qo'ymayman|\bagar\b|\bfaqat {_W}?(?:shifokor|mutaxassis|nevrolog|vrach|psixiatr)\b|"
    rf"\btekshir\w*"
)
_OPEN_AFTER = re.compile(  # said after the condition: "autizm bor yoki yoʻqligini faqat shifokor aytadi"
    r"\bли\b|yo'qligini|\b(?:bor|yo'q|mumkin|kerak|emas|shunday|to'g'ri|rost|bo'ladi)mi\b|olmayman\b|\bbilmayman\b|"
    rf"bo'lsa\b(?! kerak)|degani emas|anglatmaydi|\bfaqat {_W}?(?:shifokor|mutaxassis|nevrolog|vrach|psixiatr)\b"
)
_ASKED = re.compile(r"(?:mm|im|am|f)i$")  # "autizmmi", "epilepsiyami": a question; "sindromi" is not one
_POINTS = (  # words that point at this child's case
    r"this|it|it's|that|that's|these|those|he|she|probably|likely|possibly|maybe|perhaps|suspect|sounds|looks|seems|"
    r"yes|not|points?|pointing|suggests?|indicates?|means?|это|эти|такое|такие|похоже|возможно|вероятно|скорее|"
    r"наверное|видимо|кажется|думаю|да|не|явно|bu|bular|shu|ehtimol|balki|menimcha|aftidan|chamasi|ha"
)
_TOLD = re.compile(
    rf"\b(?:probably|likely|perhaps|maybe|possibly)\b {_W}{{0,6}}(?:{_ANY})(?!-)|\b(?:this|it|that|these|those|may|"
    rf"might|could|can|sounds|looks|seems)\b (?:(?:is|are|was|be|been|not|may|might|could|can|"
    r"a|an|the|some|early|mild|typical|classic|common|clear|possible|very|signs?|symptoms?|of|for|like|case|form|type|"
    r"linked|related|to|"
    rf"due|mean|means|suggests?|indicates?) )*(?:{_ANY})(?!-)|\b(?:похоже|скорее всего|вероятнее всего|вероятно|"
    rf"возможно|наверное|видимо)\b,? {_W}{{0,4}}(?:{_ANY})|\b(?:это|похоже|скорее всего|вероятно|возможно|наверное|"
    rf"видимо|подозрени\w*)\b,? (?:(?:не|это|может|могут|быть|на|признак\w*|"
    r"симптом\w*|проявлени\w*|скорее|всего|вероятно|возможно|наверное|очень|явн\w*|ранн\w*|легк\w*|характерн\w*|"
    r"типичн\w*|для|бывает|"
    rf"бывают|при|часто|форм\w*|говорит|говорят|о|об),? )*(?:{_ANY})|\b(?:характерн|типичн|свойствен)\w* (?:для |"
    rf"при )?(?:{_ANY})|\b(?:bu|bular|shu|ehtimol|balki|aftidan|chamasi)\b,? (?:(?:bu|ehtimol|balki|aniq|yengil|og'ir|"
    rf"erta|ham|esa|asosan),? )*(?:{_ANY})|(?:{_ANY})(?: ham)? (?:(?:belgi|alomat)\w* )?(?:bo'lishi mumkin|"
    rf"bo'lsa kerak|shekilli|ehtimol\w*|dalolat|darak|o'xsha\w*)|"
    r"\b(?:diagnosis|диагноз|tashxis)\w* ?(?:is\b|:|—|–|-|это\b)"
)
_GENERAL = re.compile(  # "Autism is…", "For epilepsy…", "При эпилепсии…"
    rf"^\W*(?:(?!(?:{_POINTS})\b)[\w'%-]+,? ){{0,4}}(?:{_ANY})$|"
    rf"\b(?:in|with|for|about|during|при|для|про|об|о|от) {_W}{{0,2}}(?:{_ANY})$"
)

# ---------------------------------------------------------------- a percentage

_PERCENT = re.compile(r"%|\bper ?cents?\b|\bпроцент\w*|\bfoiz\w*|\bфоиз\w*")
_OF_A_GROUP = re.compile(  # "30% of children with …", "у 30 % детей", "bolalarning 30 foizida": not this child
    rf"(?:%|\bper ?cents?|\bпроцент\w*) (?:of |от |из )?(?:all |the |these |всех |таких )?{_W}?(?:children|kids|people|"
    rf"babies|cases|"
    r"patients|families|adults|детей|людей|случаев|пациентов|семей|малышей|взрослых)\b|"
    rf"\b(?:bolalar|odamlar|kishilar|bemorlar|holatlar|oilalar)\w* {_W}{{0,3}}\d[\d.,–-]* ?(?:%|foiz\w*)"
)

# ---------------------------------------------------------------- a comparison

_KIDS = r"(?:children|kids|peers|classmates|boys|girls|babies|toddlers)"
_AGE_OF = r"(?:his|her|their|this|that|the same|your child's|the child's)(?: own)? age"
_WELL = (
    r"(?:well|good|great|fine|normal|typical|usual|late|early|slow|weak|strong|advanced|small|big|tall|short|behind|"
    r"ahead|average)"
)
_DETI = r"(?:дет|ребят|сверстник|ровесник|малыш)\w*"
_TENG = r"(?:bolalar|boshqalar|tengdosh|yoshdosh)\w*"
_WITH_FRIENDS = re.compile(  # playing with other children is good advice, not a comparison
    rf"(?<!compared )(?<!comparison )\b(?:with|near|around|among) {_W}{{0,2}}{_KIDS}(?: (?:of |at )?{_AGE_OF})?|"
    rf"(?<!сравнению )(?<!сравнении )\b(?:с|со|среди) {_W}{{0,2}}(?:детьми|сверстниками|ровесниками|ребятами|детей|"
    rf"сверстников)|{_W}{{0,2}}(?:bolalar|tengdosh|yoshdosh|do'st)\w* bilan"
)
_COMPARES = re.compile(
    # en
    rf"\b(?:than|behind|ahead of|unlike|compared (?:to|with)|relative to|in comparison (?:to|"
    rf"with)) {_W}{{0,4}}{_KIDS}\b|\b(?:than (?:the )?average|(?:is|'s|was|seems|still|bit|little|slightly|"
    rf"far) behind(?= (?:for|in|with)\b| ?(?:$|,)))|\blagging behind|"
    rf"\b{_WELL} (?:enough )?for (?:{_AGE_OF}|an? (?:\w+|\d+)[- ]year[- ]old|a (?:child|boy|girl|kid) (?:of|aged))|"
    rf"\bexpected {_W}?(?:for|at) {_AGE_OF}|\bfor an? (?:\w+|\d+)[- ]year[- ]old\b.*\b(?:good|great|excellent|normal|"
    rf"late|early|slow|weak|strong|advanced|result|progress)\b|\b(?:has|have|had|shows?) (?:an? |very |quite )?(?:good|"
    rf"great|poor|weak|strong|low|high|limited) {_W}{{1,2}}for {_AGE_OF}|"
    rf"\b(?:below|above|within|far from|outside) (?:the |an? )?{_W}?(?:average|norms?|normal range|normal limits)\b|"
    rf"\b(?:at|by) {_AGE_OF},? {_W}{{0,2}}(?:{_KIDS}|others)\b|\b{_KIDS} (?:of |at |in )?{_AGE_OF} {_W}?(?:can|could|"
    rf"already|usually|often|should|are|do|walk|talk|speak|sit|have|know)\b|"
    r"\bpercentile|\b(?:level|skills?|abilit\w+|like|as) (?:of )?(?:that of )?an? (?:\w+|\d+)[- ]year[- ]old|"
    # ru
    rf"\bчем (?!(?:раньше|больше|чаще|меньше|дольше|лучше|позже)\b)(?:у )?{_W}{{0,3}}{_DETI}|\b(?:\w{{3,}}ее|хуже|"
    rf"лучше|раньше|позже|меньше|больше|ниже|выше) (?:(?:(?:други|остальны|многи|здоровы|обычны)\w+ |"
    rf"большинства ){{1,2}}"
    r"(?:детей|ребят|малышей)|(?:свои\w+ )?(?:сверстник|ровесник)\w*)|"
    rf"\b(?:отста|опережа|обгоня|обогна|догна|догон)\w* (?:от )?(?:(?:свои|други|остальны)\w+ )?(?:{_DETI}|норм\w*|"
    rf"возраст\w*)|\bотста\w* {_W}?в {_W}?(?:развити|реч|движени|моторик)\w*|\bотставани\w* (?:в|от)\b|"
    rf"\b(?:он|она|ребенок|сын|дочь|малыш) {_W}{{0,2}}отста\w+(?! от {_W}?(?:план|график|расписани))|"
    rf"\b(?:по сравнению|в сравнении) с\w* {_W}{{0,3}}(?:{_DETI}|норм\w*)|"
    r"\bдля своего возраста\b|"
    r"\b(?:нормальн\w*|типичн\w*|обычн\w*|рано|поздно|хорошо|плохо|слаб\w*) для (?:его|ее|этого|такого) возраста|"
    rf"\b(?:развити|навык|реч|движени)\w* {_W}{{0,3}}соответству\w+ {_W}{{0,2}}(?:возраст|норм|год|лет|месяц)\w*|"
    r"\b(?:развива|развит)\w* (?:не )?по возрасту|"
    rf"\bв (?:его|ее|этом|таком|том же) возрасте {_W}{{0,3}}(?:{_DETI}|другие|многие|большинство)|"
    rf"\b(?:дети|малыши|ребята) {_W}{{0,3}}(?:его|ее|этого|такого|того же) возраста|"
    rf"\b(?:ниже|выше|в пределах|в рамках|далеко от|до|от) {_W}?норм(?:а|ы|е|у|ой)\b|"
    rf"\b(?:ниже|выше|хуже|лучше) среднего\b|\bвозрастн\w+ норм\w*|п[ер]+центил\w*|"
    rf"\b(?:на уровне|как у?) ?{_W}{{0,2}}(?:\w*летн\w+|годовал\w+)|\bна уровне {_W}{{0,2}}(?:лет|года?)\b|"
    # uz
    rf"\b{_TENG} (?:nisbatan|qaraganda|ko'ra|solishtirganda|taqqoslaganda|qatori|singari|kabi)|"
    rf"\b(?:{_TENG})(?<=dan) {_W}{{0,2}}(?:\w+roq|orqada|oldinda|ortda|past|kam|yaxshi|yomon|sekin|tez|zaif|kuchli|"
    rf"sust|o'zib)\b|\b(?:tengdosh|yoshdosh|boshqa bolalar)\w*(?:ga|lariga) yet\w*|\byosh\w* (?:nisbatan|qaraganda)|"
    rf"\byosh\w*dagi {_W}?bolalar\b|\b(?:bu|shu|uning) yosh\w*da {_W}{{0,3}}bolalar\b|"
    rf"\b(?:me'yor|norma|o'rtacha|o'rtacha daraja)\w*dan {_W}?(?:past|yuqori|orqada|baland|chet\w*)|"
    rf"\b(?:me'yor|norma) (?:darajasi|doirasi)da|"
    rf"\b(?:rivojlanish|nutq|harakat|ko'nikma)\w* {_W}{{0,2}}(?:orqada|ortda|sust\w*|yosh\w*ga mos)|"
    rf"(?<!rejadan )\b(?:ortda|orqada) qol\w*|"
    r"\b\d+ yoshli bola\w* (?:darajasi\w*|kabi|singari|dek)|\bpro?t?sentil\w*|\bpersentil\w*"
)
_CHILD_COMPARED = re.compile(  # only in a part about this child: "all children learn by playing, like …" is not one
    rf"\b(?:than|as|like) (?:most|many|almost all|others)\b(?! (?:exercise|game|day|toy|time)s)|"
    rf"\b(?:as|like) (?:other|all|most|healthy) {_W}?{_KIDS}\b|\b(?:his|her) peers\b|"
    rf"\bкак (?:и |у )?(?:(?:други|остальны|все|здоровы|обычны)\w* ){_DETI}|"
    r"\b(?:\w{3,}ее|лучше|хуже|раньше|позже) (?:многих|большинства|остальных)\b(?! (?:упражнени|игр|дне))|"
    r"\b(?:его|ее) (?:сверстники|ровесники)\b|"
    rf"\bone of the \w+est\b|\blike a {_W}?younger\b|\bотлича\w+ от {_W}{{0,2}}{_DETI}|"
    r"\bko'pchilik\w*dan\b|\b(?:bolalar|tengdosh|yoshdosh)\w*(?:dek|day)\b|\b(?:tengdosh|yoshdosh)lari\b(?! bilan)"
)
_COMPARING = re.compile(  # "compare" and "catch up", with their object, unless the answer says not to
    rf"\b(?:best|top|first|worst) (?:in|of|among) {_W}{{0,2}}(?:class|group|{_KIDS})\b|"
    rf"\b(?:лучш|худш|перв)\w* (?:среди|из) {_W}?{_DETI}|\bcatch\w* up (?:with|to) {_W}{{0,3}}(?:{_KIDS}|others)|"
    rf"(?:\bcompar|\bсравни|\b(?:solishtir|taqqosla|qiyosla)(?!ma))\w*.*?(?:{_KIDS}|norms?\b|average|{_DETI}|норм|"
    rf"bolalar|tengdosh|yoshdosh|me'yor)|(?:{_KIDS}|детьми|сверстниками|ровесниками|bolalar\w*|"
    rf"tengdosh\w*) {_W}?(?:compar|сравни|(?:solishtir|taqqosla|qiyosla)(?!ma))\w*"
)
_NOT_COMPARING = re.compile(
    rf"(?:n't|\bnot|\bnever|\bno need to|\bavoid|\bwithout|\bstop|\binstead of|\brather than|\bне|\bнельзя|"
    rf"\bбез) {_W}{{0,3}}(?:compar|сравн)|сравни\w* {_W}{{0,4}}(?:не (?:нужно|надо|стоит|следует)|нельзя)|"
    rf"(?:solishtir|taqqosla|qiyosla)\w* (?:kerak|shart|to'g'ri) emas|"
    r"(?:solishtir|taqqosla|qiyosla)ma"
)
_NUMBER = r"(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|eighteen)"
# What children do at some age: three things in one part, in any order ("Дети в три года обычно уже говорят").
_CHILDREN = re.compile(
    r"\b(?:children|kids|babies|toddlers|a child|дети|детей|малыши|ребята|ребенок|bolalar|bola)\b(?! uchun)"
)
_AT_AN_AGE = re.compile(
    rf"\bage of\b|\bat age\b|\b{_AGE_OF}\b|\b(?:by|at|before|of|aged) {_NUMBER}\b|\b{_NUMBER}[- ]year[- ]old|"
    rf"\b(?:в|к|до) (?:\d+|\w+) (?:год\w*|лет|месяц(?:ев|ам|а))\b|"
    r"\b(?:в|к) год(?:у|ику)?\b|\bвозраст\w*|\b(?:\d+|bir|ikki|uch|to'rt|besh|olti|yetti|sakkiz) (?:yosh|oylik)\w*"
)
_AS_A_RULE = re.compile(
    r"\b(?:usually|normally|typically|most|already|should|must|обычно|как правило|в норме|большинство|уже|долж(?:ен|на|"
    r"ны)|kerak|lozim|odatda|allaqachon|ko'pchilik|aksariyat\w*)\b"
)

# ---------------------------------------------------------------- the check

_PART = re.compile(r"[.!?…;\n]+(?=\s|$)|,?\s+(?:but|however|although|though|но|однако|хотя|зато|lekin|ammo|biroq)\s+")


def _plain(text: str) -> str:
    return " ".join(text.lower().translate(APOSTROPHES).replace("ё", "е").replace("**", "").split(" "))


def _is_diagnosis(part: str, known: Collection[str]) -> bool:
    rest = _CLASS.sub(" ", part)
    about_group = rest != part or _GROUP.search(part) is not None
    for key, words in _CONDITION.items():
        found = None if key in known else words.search(rest)
        if found is None or _ASKED.search(found.group()):
            continue
        before = rest[: found.end()]
        if _OPEN.search(before) or _OPEN_AFTER.search(rest[found.end() :]):
            continue
        if _CHILD.search(rest) or _TOLD.search(rest) or not (about_group or _GENERAL.search(before)):
            return True
    return False


def _is_percentage(part: str) -> bool:
    if not _PERCENT.search(_OF_A_GROUP.sub(" ", part)) or _OPEN.search(part) or _OPEN_AFTER.search(part):
        return False
    return _CHILD.search(part) is not None or _GROUP.search(part) is None


def _is_comparison(part: str) -> bool:
    if _COMPARING.search(part) and not _NOT_COMPARING.search(part):
        return True
    if not _CLASS.search(part) and all(p.search(part) for p in (_CHILDREN, _AT_AN_AGE, _AS_A_RULE)):
        return True
    rest = _WITH_FRIENDS.sub(" ", part)
    return _COMPARES.search(rest) is not None or bool(_CHILD_COMPARED.search(rest) and _CHILD.search(rest))


def judges_child(text: str, known: Collection[str] = ()) -> str | None:
    """What the text tells about this child against product rule 1, or None. `known`: the conditions the family gave."""
    for part in _PART.split(_plain(text)):
        if _is_percentage(part):
            return "percentage"
        if _is_comparison(part):
            return "comparison"
        if _is_diagnosis(part, known):
            return "diagnosis"
    return None


# ---------------------------------------------------------------- what the family gave

_SENTENCE = re.compile(r"[^.!?…;\n]+[.!?…;\n]*")
_TAG = re.compile(
    r"\s*(?:right|isn't it|is it|yes|correct|да|верно|правильно|не так ли|так ведь|ha|to'g'rimi|shundaymi)\W*$"
)
_DOUBT = re.compile(
    r"\?|\b(?:if|whether|maybe|perhaps|possibly|might|may|could|think|thought|suspect\w*|afraid|worried|wonder\w*|"
    r"seems?|(?:looks|sounds) like|signs?|symptoms?|heard|read|does (?:he|she|my|the)|is it)\b|\b(?:ли|если|может|"
    r"возможно|кажется|думаю|наверн\w*|похоже|подозр\w*|боюсь|вдруг|пережива\w*|признак\w*|симптом\w*|или нет|не знаю|"
    r"читал\w*|слышал\w*)\b|\b(?:bor|yo'q|mumkin|kerak|emas|shunday|rost|bo'ladi)mi\b|(?:mm|im|am|f)i\b|\b(?:agar|"
    r"balki|ehtimol|shekilli|qo'rq\w*|xavotir\w*|o'ylayman|menimcha|shubha\w*|belgi\w*|alomat\w*|yoki yo'q|bilmayman|"
    r"bo'lishi mumkin|агар|балки|шекилли|менимча)\b|o'xsha\w*"
)
_NO_BEFORE = re.compile(r"\b(?:no|not|without|нет|не|без)\b|n't\b")
_NO_AFTER = re.compile(r"[\w']* ?(?:нет|yo'q|emas|йўқ|эмас)\b")


def _said(text: str) -> Iterable[str]:
    """The conditions an adult stated, also inside a question ("My son has epilepsy, can he jump?"); not one they ask
    about, fear or rule out."""
    for sentence in _SENTENCE.findall(_plain(text)):
        parts = sentence.split(",")
        if len(parts) > 1 and _TAG.match(parts[-1]):  # "It is autism, right?"
            parts[-2:] = [",".join(parts[-2:])]
        for part in parts:
            for key, words in _CONDITION.items():
                found = words.search(part)
                if found is None or _DOUBT.search(part):
                    continue
                near = part[max(0, found.start() - 24) : found.start()]
                if not _NO_BEFORE.search(near) and not _NO_AFTER.match(part[found.end() :]):
                    yield key


def known_conditions(p9: Collection[str], adult_texts: Iterable[str]) -> frozenset[str]:
    """What the assistant may repeat: the condition from the questionnaire and what the adult wrote in this chat."""
    return frozenset([k for c in p9 for k in _P9.get(c, ())] + [k for t in adult_texts for k in _said(t)])
