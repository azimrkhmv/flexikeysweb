# console
What the team sees in the admin console: people, the overview numbers, the audit log, feature flags, feedback.
- Addresses: /admin/users, /admin/overview, /admin/audit-logs, /admin/feature-flags, /admin/feedback (admins with the second
  step only); /flags and POST /feedback for everyone signed in.
- It only reads the other modules' tables, through its own repository.py. It changes only flags and feedback; a changed
  flag also gets its entry in the audit log.
- The flags and their defaults are in models.py (`FLAGS`); the table keeps only what an admin changed. The website
  hides what is off, and the module assistant answers 503 for it (B193): it reads them with `service.flags`.
- Whether the database and Redis answer comes from the module health.
