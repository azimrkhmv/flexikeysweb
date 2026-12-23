# accounts
People and families: your own account, the sign-up step with the basic consent, the one helper a family may invite, and
the staff accounts an admin makes.
- Addresses: /consents/basic, /me, /me/signup, /family/helpers, /family/helper-invites, /me/helper-invites, /admin/users.
- service.py: your own account. helpers.py: helpers and invites. admin.py: staff accounts. consent.py: the consent texts.
- access.py: who may see what. `require_child_access` for a child, `_: Admin` and `_: Therapist` for an address.
- Other modules use access.py, models.py (User, Family, FamilyMember) and `service.check_place` (region and district);
  app/cli.py uses `admin.create_staff`.
- Product rule 6 is decided here: for a stranger the child does not exist (404).
- Disabling an account signs the person out everywhere in the same step.
