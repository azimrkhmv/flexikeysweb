# billing
The family's plan: Free or Pro, the first 14 days of Pro for free, and the payments the team takes by hand.
- Addresses: /family/plan, /family/trial, /family/pay, /admin/users/{id}/pro, /admin/billing,
  /admin/families/{id}/payments.
- Used by: modules with a Free limit ask `service.require_pro` (clips, therapists, today), `service.is_pro` (plans, play,
  therapists) or `service.plan_of` (assistant); accounts and kits ask `service.family_of`.
- Pro means: the paid time or the 14 free days are not over yet. They start by themselves when sign-up is finished
  (accounts calls `service.begin_free_pro`); only an owner who signed up before that still has the button /family/trial.
- Families that signed up in the 30 days before B216 keep the 30 free days promised then (migration 0050): their
  `trial_started_at` is 16 days after the sign-up and can lie in the future. Read the end, never the start.
- /family/plan answers for the own family if it has a child, else for the family this person helps
  (`repository.plan_family`), because every helper also owns a family, usually an empty one.
- /family/pay is a simulated payment; the production server refuses it. Real payments are recorded by an admin.
- Whoever changes the dates takes the row with `repository.lock_family_plan` first, so two payments at the same moment both
  count (B183). It also makes the row of a family that has none; an empty row means Free.
- The same payment id sent twice counts once. A payment by hand never makes the paid time shorter.
