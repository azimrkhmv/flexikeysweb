# billing
The family's plan: Free or Pro, the 7-day trial, and the payments the team takes by hand.
- Addresses: /family/plan, /family/trial, /family/pay, /admin/users/{id}/pro, /admin/billing,
  /admin/families/{id}/payments.
- Used by: modules with a Free limit ask `service.require_pro` (clips, therapists, today), `service.is_pro` (plans, play,
  therapists) or `service.plan_of` (assistant); accounts and kits ask `service.family_of`.
- Pro means: the paid time or the 7-day trial is not over yet. Only the family's owner starts the trial or pays.
- /family/pay is a simulated payment; the production server refuses it. Real payments are recorded by an admin.
- The same payment id sent twice counts once. A payment by hand never makes the paid time shorter.
