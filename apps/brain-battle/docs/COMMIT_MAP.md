# Commit map: flexikeysweb → brain-battle

Brain Battle was first built in [azimrkhmv/flexikeysweb](https://github.com/azimrkhmv/flexikeysweb), folder
`apps/brain-battle`. On 9 Dec 2026 its history was split out with `git filter-repo --subdirectory-filter
apps/brain-battle`. Messages, authors and dates are unchanged; only the commit ids changed. This table matches each
old id to its new id (same message and same author date).

| # | Old (flexikeysweb) | New (brain-battle) | Date | Message |
|---|---|---|---|---|
| 1 | `0a1eb67` | `310b8e0` | 2026-12-02 | feat: Brain Battle at battle.flexikeys.org for the CAU class, switched on and off with deploy/battle.sh |
| 2 | `4ce4b5e` | `a94a356` | 2026-12-02 | docs: Brain Battle presentation guide for 3 Dec (10-minute plan, how the code works, likely questions) |
| 3 | `072dd5b` | `f44b480` | 2026-12-03 | Brain Battle: today's match is 6 games, one per skill area |
| 4 | `7b3d788` | `9429957` | 2026-12-03 | feat: Brain Battle Cloudy colours Green, Red, Yellow, Orange, Black with effects; Boy/Girl style no longer random |
| 5 | `16d745a` | `ed86715` | 2026-12-03 | feat: Brain Battle class feedback (3 Dec): easier Tap the Star and Quick Calc, campus Cloudle with clues, leaf tips fixed, big timer, new Cloudy colours |
| 6 | `7f8f6b5` | `9c0cb73` | 2026-12-03 | feat: Brain Battle practice try before each round (20 s, easy level, not scored) + 10 s get-ready; Cloudle physics |
| 7 | `767210b` | `cae6d8b` | 2026-12-03 | feat: Brain Battle link preview card for Telegram and other apps (Open Graph tags + 1200x630 og.png) |
| 8 | `b7b612c` | `b671e05` | 2026-12-03 | feat: Brain Battle Card Pairs boards 3x4 then 4x4 only; results show the difficulty change, not a 'class level' |
| 9 | `a2a566d` | `c1dce25` | 2026-12-03 | feat: Brain Battle Cloudle uses the phone's own keyboard (text box) instead of small on-screen keys |
| 10 | `7d4552c` | `13ccde5` | 2026-12-03 | feat: Brain Battle Cloudle shows the missed word (after 6 tries, and on the results screen when time runs out) |
| 11 | `df29e9a` | `d3ecc71` | 2026-12-03 | fix: Brain Battle no longer crashes on an empty move; Tap the Star checks tap times with the server clock |
| 12 | `0d87105` | `f828b86` | 2026-12-03 | fix: Brain Battle has no 1500 cap on round points any more |
| 13 | `4352988` | `560c57c` | 2026-12-06 | refactor: B162 firstInt() for the four one-number moves (Card Pairs, Sliding Puzzle, Water Pipes, SAT Sprint) |
| 14 | `3f1ece4` | `7f9fe16` | 2026-12-06 | refactor: B162 one helpers header (src/helpers.hpp) with a small Json builder; json.hpp removed |
| 15 | `1730b02` | `0f695f6` | 2026-12-06 | refactor: B162 shared grid and seed helpers in games.hpp (Dir, opposite, neighbour, boardSeed, SEED_MIX) |
| 16 | `ec22658` | `c06c80b` | 2026-12-06 | refactor: B162 room.cpp says each idea once: advance(), freshRun(), roundPoints(), byScore(), gameInfo() |
| 17 | `899d1b2` | `4cf187e` | 2026-12-06 | refactor: B162 main.cpp reads the playlist with splitCommas; named limits (24 rounds, 3-hour room cleanup) |
| 18 | `7ec8791` | `207a2d3` | 2026-12-06 | refactor: B162 remove fields that were written but never read; Water Pipes finalRaw no longer copies the board |
| 19 | `ee196b3` | `022955e` | 2026-12-06 | refactor: B162 split the three long functions: Water Pipes findPath, Word Grid search, SAT Sprint *Question |
| 20 | `93ab1aa` | `e033c6b` | 2026-12-06 | refactor: B162 comments say why: a short header per file, one line per function, every rule number explained |
| 21 | `86e94ae` | `3bdaaef` | 2026-12-06 | refactor: B162 README lists src/helpers.hpp; AI help acknowledged in the README and in main.cpp (course rule 8) |
| 22 | `64c8b41` | `aa3fd92` | 2026-12-06 | refactor: B162 the Json builder writes straight into one string, so it is not slower than the old code |
| 23 | `7ba3253` | `94a693b` | 2026-12-06 | fix: B163 Brain Battle asks "Remove &lt;name&gt;?" before removing a player; kick works in the lobby only |
| 24 | `a4279f8` | `12e3398` | 2026-12-06 | feat: B164 Brain Battle: SAT Sprint is now called Math Sprint |
| 25 | `9e87683` | `6b576ae` | 2026-12-07 | docs: Brain Battle README marks the final project version; fix stale file names in the docs |
| 26 | `78fd734` | `af4862b` | 2026-12-07 | feat: Brain Battle: Cloudle has a Skip this word button (0 points, shows the answer, next word); host page fits phones |
| 27 | `7a1b060` | `b37055d` | 2026-12-07 | feat: Brain Battle: join and host pages link to each other; host page called Host a game instead of big screen |

The three changes named in the report:

| Old (flexikeysweb) | New (brain-battle) | What |
|---|---|---|
| `7a1b060` | `b37055d` | host↔join links + better Telegram preview title and description (both from Nurislom's feedback) |
| `767210b` | `cae6d8b` | the Telegram link preview card itself (picture + first wording) |
| `16d745a` | `ed86715` | class feedback, 3 Dec |

Commits after the split (made in this repository) are not in flexikeysweb and are not listed here.
