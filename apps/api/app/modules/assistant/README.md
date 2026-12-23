# assistant
The AI chat about one child, and two short AI texts: the week in two sentences, and why the plan is what it is.
- Addresses: /children/{id}/assistant/messages, /children/{id}/chats, /therapist/children/{id}/assistant-summary,
  /children/{id}/weekly-summary, /children/{id}/plan-explanation.
- service.py: the chat. summaries.py: the two texts. ai.py: the AI (OpenRouter, or a pretend one for tests) and the month's
  budget. safety.py: emergency words, forbidden movements, names, contacts and the birth date. judgement.py: a diagnosis, a
  percentage or a comparison in the AI's answer. research.py: the research library.
- plans, therapists and the worker take the AI from ai.py.
- In the chat our instructions tell the AI the child's age in years, the condition, the plan and what to avoid, not the name
  or the birth date. In a typed text `service.without_people` replaces (B201): phone numbers, emails and names in Telegram or Instagram (B221); the birth date in
  every usual form (B188), but not a day without its year; the names of the child ("the child"), of the family's adults ("a
  family member") and of its other children ("a sibling"), as they are saved and each word of them (B200), in Latin or
  Cyrillic letters, also with an ending. A name that the child's own name explains means the child: a shared surname,
  "Мама Тимура".
- What it cannot find goes to the AI as it was typed: people who are not in the family's account (a grandmother, a teacher,
  the therapist), an adult who never entered a name, a pet name ("Тимурчик"), a name written with a mistake, an address. A
  relative's name that is also a usual word is found only inside a longer name ("Kim Elena"), so a brother saved just as
  "Юра" is not found at all ("yura" is "he walks"): `safety.USUAL_WORDS`, `safety.ALSO_WORDS` and every name of one or two
  letters. The child's own name is always taken out, also where it is a usual word.
- The other way round, a usual word that is also a form of a name is lost when it is not in USUAL_WORDS: "левой" (left) for
  a child called Лёва, "qizim" (my daughter) straight after the name of "Dilnoza Anvar qizi".
- Emergency words get the fixed 103 answer first, without any limit and without the AI, also with the chat switched off.
- An admin's switch counts here too (B193, module console): `ai_assistant` off gives 503 `ai_unavailable` for a new question
  of anybody, while reading and deleting a chat still work; `ai_weekly_reports` off (the default) gives it for the weekly
  summary. The plan explanation has no switch.
- One commit per question: when the AI does not answer (503), nothing of the question is saved, only the cost of a call
  that did work. A chat deleted while the AI is thinking stays deleted: the person gets the answer, nothing is saved
  (B208). A therapist's questions do not count against the family's daily limit.
- Product rule 2: in the chat the AI is told what to avoid, and an answer that names a forbidden movement (word lists
  in safety.py) or the title of a forbidden exercise is replaced by a fixed safe one. The two short texts get only the
  facts, and the same check: the fixed sentence takes the place of a text that fails, also of one that was kept in Redis
  before a therapist forbade the movement (B203). An old answer of the chat is checked again each time the chat is read,
  against what is forbidden that day (B224); the saved words do not change.
- Product rule 1: the AI is told not to diagnose, give a percentage or compare, and a chat answer that does it is replaced
  by another fixed one (`judgement.judges_child`, B210). A condition the family gave itself (question P9, or typed in this
  chat) may be repeated, and facts about groups of children pass. These are word lists too: a new way to compare can slip
  past. The log gets the kind of a replaced answer, never its words; the therapist sees no warning for it.
- Also product rule 1: a short text with a % sign, a number in digits that is not one of the facts, or more than three
  sentences is thrown away for a fixed sentence (`summaries.only_given`), and so is one that `judges_child` finds.
- Product rule 6: `service.asking_about` for the chat; the other addresses ask children, plans or therapists. A therapist
  sees topics and warnings of the family's chat, never the words.
