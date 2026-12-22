# today
Daily use: marking an exercise or a game done, how it went, pausing a day, the daily question, videos for offline use.
- Addresses under /children/{id}: /done, /done-games, /pause, /daily, /videos. Today's tasks come from plans (/today).
- One tap is enough to mark something done, and a second tap changes nothing (200 instead of 201).
- A tap (done or pause) locks the child before it looks for the current plan, so that it never lands in a plan that the
  worker is replacing at that moment (B194).
- Two "hard" in a row lower an exercise's level, two "easy" raise it, unless a therapist fixed it (module plans).
- A paused day is not a missed day: the rest of the plan moves one day later.
- The daily questions come from app/content/daily.json; after each change: `uv run python -m app.cli load-daily-questions`.
- intake asks `service.daily_updates` for their answers when the child's next round of questions starts. They change it only
  with the questionnaire "p41": the one in use since October 2026 has none of the questions they update.
- Product rule 3: only approved videos get a link (`repository.upcoming_videos`). The links work for 7 days. Pro only, unless
  the setting `free_offline_videos` is on.
- Every day is a Tashkent day.
