# therapists
A child shared with a therapist: the invite, the share, and the therapist's form, whose answers win over the parent's.
- Addresses: /children/{id}/therapists (the owner invites and stops), /children/{id}/answers-in-use, /therapist/invites,
  /therapist/children, /therapist/profile, /therapist/children/{id}/form and .../plan-reasons.
- service.py: invites and shares. form.py: the form and what it changes. questions.py: which values a question takes.
- Used by: every address of a therapist about a shared child starts with `service.get_shared_child`, also in clips, play
  and assistant. Intake, plans, assistant and children use form.py (`answers_in_use`, `therapist_input`, `child_limits`,
  `latest_parent_answers`, `plan_inputs`, `rebuild_plan`).
- The share and the consent are checked on every request, so stopping one works at once. Opening a child
  (/therapist/children/{id}) is in the audit log. Sharing needs Pro, unless the setting `free_therapist_sharing` is on.
- An invite runs out after 7 days (B205). Then it leaves the owner's list, does not count in the limit of 5, and the same
  person can be invited again. An accepted share has no end, only the owner stops it.
- Product rule 4: a therapist's answer replaces the parent's. Two therapists: the newer answer, but every restriction (T6)
  and every excluded exercise (T8) counts.
- Product rule 2: the answers stay after the share ends or the therapist's account is deleted, so that no restriction quietly
  disappears. Saving T2 or T5-T8 makes a new plan in the same commit, if the child has a finished round or a quick plan.
  The rules make it at once; with AI_PLAN on, the worker asks the AI afterwards (plans/refine.py, B176).
- Only answers that changed are saved and named in the audit log. The same form sent again makes no second plan, and its
  answer says `planRebuilt: false`.
- Without the child's health consent the health answers of the parent and of the therapists are not used for the plan
  (B186). The parent's are deleted when the consent is taken back; the therapists' stay stored.
- Product rule 1: the therapist's scores (section L) are never in the parent's answers (`in_use`) and not in
  the file that the owner can download (module privacy).
