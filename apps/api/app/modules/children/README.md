# children
The children of a family, and each child's consents.
- Addresses: /children, /children/{id}, /children/{id}/consents.
- Every member of the family sees its children. Only the owner adds, changes or deletes a child, or gives a consent.
- service.py: the children. consents.py: asking for one of the four consents (health answers, movement videos, sharing
  with a therapist, recorded voice). consent_settings.py: the page where the owner gives them or takes them back.
- Used by: every address of the family about a child starts with `service.get_visible_child` (a therapist's with
  `therapists/service.get_shared_child`). A feature that needs a consent asks
  `consents.require_consent` or `has_consent` at the moment of use.
- Two changes of one child that must not happen at the same moment take `service.lock_child` first (B191). The order of the
  locks is the same everywhere: family, child, round of questions, plan.
- Taking back the sharing stops every share. Taking back the voice deletes the recordings; the cards stay.
- Taking back the health consent deletes the stored health answers for good and makes a new plan with games only at once
  (B186). Given again, the last round of questions is open again; exercises come back when the parent has finished it.
- Taking back the videos deletes nothing: the server refuses new ones, and a therapist no longer sees the clips.
- Product rule 6: for another family the child does not exist (404).
- Deleting a child deletes its data at once and its files overnight (`service.forget_files`, module privacy). Its Home Kit
  orders stay, without the child (module kits), and so do the entries of the audit log.
