# FlexiKeys Brain Battle v2 (C++)

> [!IMPORTANT]
> **Final project: CAU Computer Programming, team FlexiCoders (Xalilov Bekzod, Rahimov Azimbek), December 2026.**
>
> - **This folder holds the final version.** It is the same code that runs live at
>   [battle.flexikeys.org](https://battle.flexikeys.org).
> - The C++ server is in [`src/`](src/), and the web pages are in [`public/`](public/).
> - How the code works, in plain words with file and function names: [PRESENTATION.md](PRESENTATION.md).
> - The main repository is now [Beka1802/brain-battle](https://github.com/Beka1802/brain-battle); this folder is a
>   copy of it, and the live site at battle.flexikeys.org is deployed from this folder.

A live class game, like Kahoot and Wayground combined. The projector runs the match, and every
classmate plays the same mini-game at the same time on a phone or laptop. Every player is a Cloudy with their own colours and accessories.

**Team:** Xalilov Bekzod, Rahimov Azimbek (team FlexiCoders). CAU Computer Programming, final project.

## Build and run

```bash
make                 # needs g++ with C++17
./battle 8080        # run from this folder, so it finds public/ and data/
```

- Big screen: `http://<server>:8080/host.html`. The first time, **Sign up** with an email and a password, then **Log in**
  (accounts are saved in `results/users.txt`). Today's 6 games are already picked (↺ Today's 6 resets them), then **Create game**.
- Phones and laptops: `http://<server>:8080`. Build your Cloudy, type the PIN and a nickname. The QR code on the big screen fills in the PIN.
- **Space** on the big screen = Start / Start now / End round / Next.
- Click a Cloudy in the lobby to remove it (rude nicknames).
- Results go to `results/battle_<PIN>_<time>.csv` when the podium shows.

## Screenshots

**Host: choose the rounds.**
![Host page: choose the rounds](docs/screenshots/01_host_picker.png)

**Host: the lobby with the PIN and QR code.**
![Host lobby with the PIN](docs/screenshots/04_host_lobby.png)

**Phone: build a Cloudy and join** · **Phone: playing Tap the Star** · **Phone: a wrong PIN is refused**

<img src="docs/screenshots/02_join_page.png" width="260" alt="Phone: build a Cloudy and join"> <img src="docs/screenshots/07_phone_play.png" width="260" alt="Phone: Tap the Star"> <img src="docs/screenshots/03_wrong_pin.png" width="260" alt="Phone: a wrong PIN is refused">

**Host: live points during a round.**
![Host: live points](docs/screenshots/08_host_play.png)

**Host: the round podium.**
![Round podium](docs/screenshots/09_round_results.png)

## How it works

The parts of the program: the host and player pages talk to the C++17 server over HTTP, and the server keeps each match in a `Room` that uses the 12 `Game` classes.

![Program structure](docs/flow_structure.png)

One match: the lobby, then for each game a rules card, an optional practice try, the timed round and its podium, until the final podium writes the CSV.

![Match flow](docs/flow_match.png)

One move from a phone: the server locks the rooms, checks the PIN, the player, the phase and the move itself, and refuses anything wrong with a clear error.

![A move](docs/flow_move.png)

## Sample inputs

Each line was checked on 9 Dec 2026 against the real server. Wrong inputs get a clear answer, and the server keeps
running.

| Input | Result |
|---|---|
| Join with PIN `000000` | "No game with this PIN." (`wrong_pin`) |
| Two players named `Azim` | the second becomes `Azim 2` |
| Empty nickname | joins as `Cloudy` |
| Cloudle guess `qwxzq` | refused, no try lost (`invalid`) |
| A move before the round starts | `not_playing` |
| `id=abc` in a request | `not_in_room`, the server keeps running |
| Host removes a player during a round | `not_now` (lobby only) |
| Sign up with an email that already has an account | "This email already has an account." (`email_taken`) |
| Log in with a wrong password | "Wrong email or password." (`wrong_login`) |

## Feedback and changes

| Who | Feedback | What we changed |
|---|---|---|
| Nurislom | Links between the host and join pages | Join page has "Host a game →", host page has "← Join as a player"; the Telegram preview title and description say "Host a game" ([b37055d](https://github.com/Beka1802/brain-battle/commit/b37055d)) |
| Nurislom | A preview when the link is shared in Telegram | Link preview card: picture and first wording ([cae6d8b](https://github.com/Beka1802/brain-battle/commit/cae6d8b)) |
| Classmates, 3 Dec | Some games were too hard | Easier Tap the Star and Quick Calc, campus words with clues in Cloudle, a big timer ([ed86715](https://github.com/Beka1802/brain-battle/commit/ed86715)) |

## Match flow (from Kahoot and Wayground)
Lobby (avatars, music, PIN, QR) → for each round: rules card + 3-2-1 → **practice try** (20 s at an easy level, points
don't count; host button "🎯 Practice try: on/off") → 10 s "get ready" → everyone plays the same game
(live leaderboard on the projector) → round podium + "biggest climber" + leaderboard → … → final podium with confetti.

## Today's match (6 games)

The host page starts with these 6 selected, in this order (one per skill area, about 10 minutes):

| # | Game | Area | Why it is in |
|---|---|---|---|
| 1 | Tap the Star | Speed & Attention | Rules in one sentence, 40 s: a fun warm-up while people settle in |
| 2 | Water Pipes | Reasoning | Very visual, and the water flowing is satisfying |
| 3 | Ebb and Flow | Flexibility | The cleverest rule switch of all 12 |
| 4 | Card Pairs | Memory | Everyone knows "find the pair", and the look-alike faces make it a real memory test |
| 5 | Cloudle | Language | Wordle with campus words and a fun clue: easy to follow, a calm break before the end |
| 6 | Quick Calc | Math | The finale: everyone understands it at once, and it is a pure speed race |

All 12 games stay in the code; the other 6 are under "Show 6 more games".

## The 12 games (2 per area)

| Area | Game | The trick |
|---|---|---|
| Memory | In Order | Tap tiles in the order they lit up. Red banner = **backwards**. Each success = one tile longer. |
| Memory | Card Pairs | All faces on a board come from one family (all fruit…), so they look alike. Small, fast boards: 3×4 first, then 4×4. |
| Reasoning | Sliding Puzzle | The 8-puzzle. The server scrambles with legal moves, so every board can be solved. |
| Reasoning | Water Pipes | Turn pipes to join the tap and the flower. The server builds a real path first, then adds decoys and turns every tile. |
| Flexibility | Ebb and Flow | Yellow leaves: answer the way they **move**. Green: the way their sharp **tips point**. (Lumosity task switching) |
| Flexibility | Mirror Maze | When Cloudy turns pink, the controls are **mirrored**. |
| Speed & Attention | Tap the Star | Tap gold stars before they hide. Red stars cost a point. It speeds up. |
| Speed & Attention | Cloudy Flock | Which way does the **middle** Cloudy face? The others try to fool you. (flanker task, like Lumosity's Lost in Migration) |
| Language | Cloudle | Wordle, with the whole class racing. Solve one and the next word appears. |
| Language | Word Grid | Drag across touching letters (Boggle / Wordly). The server finds every hidden word first. |
| Math | Quick Calc | 60-second sprint. Harder every 5 questions: one-digit + − → times tables → two-digit + − → two steps and % → squares and equations. |
| Math | Math Sprint | Exam-style math (linear, systems, slope, %, quadratics, functions, exponents, mean), plus easy derivatives as questions 3 and 6. |

## Code

How Azim's games work: [docs/ALGORITHMS.md](docs/ALGORITHMS.md)

Parts of this code were written and simplified with help from Claude (Anthropic). The team reviewed it and can explain most parts of it.

| File | What it does |
|---|---|
| `src/helpers.hpp` | Small shared helpers: the `Json` builder, number parsing, random strings. |
| `src/games.hpp` | `class Game` (abstract base class) and `struct Run` (one player's progress). Every game overrides `newRun`, `startJson`, `act` and `finalRaw`. |
| `src/games_*.cpp` | The 12 games, two per file, one per skill area. Each game makes its own content from a seed, so everyone gets the same boards. |
| `src/games_list.cpp` | The menu of 12 games (`std::vector<std::unique_ptr<Game>>`). |
| `src/room.hpp/.cpp` | A match: `enum class Phase`, players, timer, points (par = 1000), Elo class rating, CSV results. |
| `src/main.cpp` | Web routes (cpp-httplib). One `std::mutex` guards all rooms. |
| `src/auth.cpp` | Sign up and log in for the host page. Accounts go in `results/users.txt`, one line each: the email and a fingerprint (`std::hash`) of the password, never the password itself. |
| `public/` | `host.html` (projector), `login.html` (host sign up / log in), `index.html` (players), `games.js` (the 12 game screens), `theme.css` (the poster look: graph paper, dark edges, yellow), `cloudy.js` (avatars), sound made with WebAudio. |
| `data/words.txt` | 115,855 English words, 3–8 letters, from *an-array-of-english-words* (MIT). `cloudle_campus.txt` = Cloudle's secret words, one per line as `word|Category|clue` (happy campus-life words, 3–10 letters). |
| `third_party/httplib.h` | cpp-httplib 0.18.3 (MIT). The only C++ we didn't write. |

## Points and difficulty
- Each game has a **par** (a very good score). Points per round = 1000 × your score ÷ par, with no maximum (beating par keeps earning points).
- **Elo class rating θ:** after each round, E = 1 / (1 + 10^((level − θ)/4)) and S = the class's average share of par. Then θ ← θ + 2.5 (S − E).
  The next level = ½(θ + 1) + ½(a ramp from 3 to 8).
- **No cheating:** the server makes and checks everything. Card faces and Cloudle words stay on the server, and maze paths, pipe boards, words and answers are all checked in C++.

## Tests
```bash
./battle 8090 &
python3 tests/bots.py 8090     # 6 smart bots solve every game type through the real web API
```
