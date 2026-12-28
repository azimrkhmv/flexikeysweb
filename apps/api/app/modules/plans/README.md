# plans
The 4-week plan: making it from a round of questions, reading it, and today's tasks.
- Addresses: /children/{id}/plan, /children/{id}/today.
- service.py: making and reading a plan. engine.py: builds it by rules. safety.py: which exercises are allowed.
  mix.py: which game comes on which day, once the child's levels are known (B239): half from the areas that need
  practice, half from the strongest ones.
  ai_plan.py: the AI may choose, only inside these rules, and only with AI_PLAN on. refine.py: the worker asks the AI after
  the parent finished the questions or a therapist changed the form (B176), and saves its choice as a new plan, unless the
  family already started or has a newer plan. No request waits for the AI.
- `service.mix_coming_days`: the levels moved, so the games of the days after today are chosen again, in the same rows
  (a done mark points at its row). Today and the days before it never change. The caller commits.
- Used by: play (`mix_coming_days`, after a batch of tries that moved a level or a level set by hand), intake (finishing a round makes the plan, the quick start makes a first one), therapists (a new plan after a
  change in the form that matters for it, or of the health consent), today, assistant, and the worker (`refine.refine`).
- `service.create_plan` never commits: the caller saves the plan together with its own change. The caller locks the child
  (`children/service.lock_child`) and then the round (`service.lock_round`) before it reads the answers, so that two new
  plans are made one after the other, and an answer that is being saved is in the plan or later than it (B220).
- Old plans stay as history; the newest is the current one. A new plan's `created_at` is always later than the one before,
  also when its transaction started earlier and had to wait (`repository.next_created_at`). A paused day moves the rest one day later.
- On Free a family sees the first days only (`service.free_days`).
- Product rule 2: safety.py; without an answer the cautious choice. Rule 3: no exercise without an approved video
  (`service.library` collects the approved languages, safety.py `exclusion_reason` leaves the others out).
- Product rule 4: what a therapist set wins (safety.py `plan_facts`, `service.exercise_levels`; `goals_by_therapist`: the
  daily mix then keeps to the games of these goals). No code fixes a level yet.
