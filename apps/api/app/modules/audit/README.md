# audit
The log of who did what: staff accounts, consents, shares, approved videos, deleted chats, views by a therapist.
- `service.record(db, actor_id, action, target_id, ...)` adds one entry. It is saved together with the change itself, in the
  caller's commit, so there is no change without an entry and no entry without a change.
- Entries are never changed. Health answers and the words of a chat never go into them.
- No addresses: the admin reads the log in the console module, GET /admin/audit-logs.
- Used by almost every module that changes something.
