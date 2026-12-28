# play
The child's games: access settings, the play check, the tries, the skill levels, today's games, the My Voice cards and
the progress panel.
- Addresses under /children/{id}: /access, /play-check, /tries, /skills, /game-sessions, /games, /voice-cards, /progress,
  /levels/{area}; and /therapist/children/{id}/progress and /levels/{area}.
- service.py: settings, play check, sittings, choosing games. scoring.py: storing tries and what they change. cards.py: My
  Voice. progress.py: the panel. levels.py: how hard an area's games are, 1 to 10, moved by hand (B239). skill.py: the
  arithmetic of levels and tiers, no database.
- tries.py: every night the worker deletes the tries older than 90 days. The table `tries` has one part per month, so a
  whole old month goes at once. The levels, week by week, and the list of games played stay.
- A batch of tries that is sent twice is stored once. 20 minutes of games a day, then the games sleep until tomorrow.
- Product rule 5: a missed tap (access event) is stored, but never moves a level (`scoring.save_tries`).
- Product rule 1: adults see a level from 1 to 100, never a percentage (`skill.shown_level`); the child sees no number.
- A recorded voice needs the consent "voice_recording"; taking it back deletes the recordings.
