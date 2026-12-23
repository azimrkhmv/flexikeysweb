# pilot
The numbers of the pilot for our team, and the links that tell which centre sent a family.
- Addresses (admins only): /admin/center-links, /admin/pilot.
- Used by: accounts asks `service.link_for` at sign-up; the first known code stays on the account.
- rules.py: when a family counts as retained, and when it is "quiet" (we should call it).
- A day counts when an exercise or a game was marked done on it, or when a child of the family made at least one try in a
  game (Tashkent time).
- The money is the sum of the payments taken by hand (module billing). The payments of a deleted family are deleted too, so
  the sum can fall.
