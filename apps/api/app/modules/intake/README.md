# intake
The questions about the child: saving answers a few at a time, finishing a round (which makes the plan), and a new round
every 3 months.
- Addresses: /children/{id}/intake (the rounds, a new round), /children/{id}/intake/{number} (its answers, saving), and under
  it /finish and /voice; /children/{id}/intake/voice-link and /file-link (uploads); /intake/questionnaire.
- Every member of the family may answer, also the helper.
- A round keeps its question set for good: P1-P41 (rules.py) or the CEO's questionnaire of 16 Oct 2026 (questionnaire.py).
  bridge.py reads the new answers as P answers for the plan, the games and the assistant.
- Finishing a round and making the plan are one commit: no round is finished without a plan. The quick start
  (`?quick=true`) makes a first plan and leaves the round open. `?skip=true` (B260: the parent skipped the questions)
   needs step A's answers only and makes a quick plan of games, never an exercise. With AI_PLAN on, the worker looks at the plan afterwards
  (plans/refine.py).
- An answer's `updated_at` is the moment it was written, not the start of its request, and a plan locks the round before it
  reads the answers. So "no answer since this plan" (service.py `_has_this_quick_plan`) is true also for two things at
  once (B220).
- Health answers are saved only with the child's health consent, and encrypted. They are deleted
  when the consent is taken back, with the files uploaded for them (B186, health.py; used by children and therapists).
  Given again, the last round is open again. Until its health answers are there, the plan has games only.
- Product rule 2: warning signs in the new answers mean no exercises (bridge.py `_hold`) or fewer (`_restrictions`). Most
  of what bridge.py leaves open, plans/safety.py reads as the cautious answer; "Not sure" to C12, DS2 and E3 is not (B198).
- Product rule 4: a therapist's answer wins over the parent's (therapists/form.py `answers_in_use`).
- Product rule 6: an answer can only name an uploaded file of this child (service.py `_checked`).
- The same logic runs in the website; tests compare both with the same example children.
