# privacy
Your data: everything stored about a child as one file, deleting an account, and deleting files.
- Addresses: GET /children/{id}/export (the family's owner), DELETE /me (a parent deletes their own account).
- The export is made from the database's own description: every table with a `child_id`, and every table under one of
  them. A new table is in the file without changing this code. Encrypted answers are written out readable. Two
  things stay out (B185): the therapist's scores (section L, product rule 1) and other people's own chats about the child.
- Used by: accounts (an admin deletes a person with `service.erase_user`), children and clips (`StorageCleanup`: files to
  delete), the worker (`service.purge_files`, every night).
- Deleting an account also deletes the family this person owns and its children: in the database at once, the files with
  the next nightly job (03:30 in Tashkent).
- Some rows stay and only lose their link to the person: Home Kit orders (without the phone, the address and the allergy
  answer once the order is finished, see module kits), the audit log, feedback, reports about a place, what the AI cost; what a helper or a therapist added for a child
  of another family (answers, done and paused days, clips and replies, voice cards, bookings); and, from staff, video
  approvals and reviews, recorded payments, a clinic's places.
- Their recorded voice does not stay (B189): the recordings on the My Voice cards they made and their voice notes in the
  questionnaire are deleted. The cards stay, without the recording.
- Staff and therapist accounts are closed by an admin.
