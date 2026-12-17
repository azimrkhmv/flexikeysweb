# billing
The family's plan: Free or Pro, the 7-day trial, and the payments the team takes by hand.
- Addresses: /family/plan, /family/trial, /family/pay, /admin/users/{id}/pro, /admin/billing,
  /admin/families/{id}/payments.
- Used by: every module with a Free limit asks `service.require_pro`; accounts and kits ask `service.family_of`.
- Pro means: paid until a later day, or inside the trial. Only the family's owner starts the trial or pays.
- /family/pay is a simulated payment; the production server refuses it. Real payments are recorded by an admin.
- The same payment id sent twice counts once. A payment by hand never makes the paid time shorter.
