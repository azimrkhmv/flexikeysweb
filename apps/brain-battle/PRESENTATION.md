# Brain Battle: the presentation on Thursday, 3 December 2026

For Bekzod and Azim (team FlexiCoders, CAU Computer Programming, final project). This file has three parts:

1. **The plan for the 10 minutes**: the slides, the live demo, and who says what.
2. **How the code works**: the parts to explain to the professor, in plain words, with the file and function names.
3. **Questions the professor may ask**, with short answers.

The final code is on the `main` branch, in this folder:
`https://github.com/azimrkhmv/flexikeysweb/tree/main/apps/brain-battle`.

---

## 0. The professor's rules (from "Final Project Instructions", updated 2 Dec)

- **10 minutes, strict**, then 5 minutes of questions. About **4 minutes of slides** (8 slides at most, the CAU
  template), the rest is the **live demo**.
- **Both of you speak.** During questions, **either of you may be asked about any part of the code**, not only your
  part. So both of you should read part 2 of this file.
- In the demo, show **at least one invalid or unusual input** and how the program handles it (part 1.3 has three).
- Bring a **backup screen recording** of the program running.
- **Academic integrity (rule 8):** code from books, websites or AI tools must be acknowledged **in the report and in
  comments in the code**, and code the team cannot explain may lose marks. Brain Battle uses cpp-httplib (not ours,
  credited in `README.md` and `third_party/httplib-LICENSE.txt`) and an MIT word list (`data/words-LICENSE.txt`).
  If AI tools (for example Claude) helped write or check any of the code, say so the same way. It is the rule, and it
  is safer than being asked about it.
- Later, by **Wed 9 Dec 23:59** on LMS: slides (`FlexiCoders_Slides.pptx`), report (`FlexiCoders_Report.pdf`, 8–12
  pages) and the GitHub link. The repository must be public, have a README at the top, and **show commits from both
  of you**.

---

## 1. The plan for the 10 minutes

### 1.1 Timing

| Time | What | Who (a suggestion, change it as you like) |
|---|---|---|
| 0:00–4:00 | Slides 1–7 (about 30 seconds each) | Azim slides 1–3, Bekzod slides 4–7 |
| 4:00–4:30 | Slide 8 "Take out your phones" + the big screen with the PIN | Bekzod |
| 4:30–9:00 | Live demo: 2 short rounds with the class + one invalid input | Bekzod at the laptop, Azim plays on a phone and points at the leaderboard |
| 9:00–10:00 | Final podium, the results file, thank you | both |

**Do not play all of "Today's 6" in the graded demo**: 6 rounds take about 10 minutes, and you only have about 5.
**Turn "🎯 Practice try" off for the graded demo** (it adds 30 s to each round); keep it on when you play with the class.
Instead, on `host.html` press **✕ Clear**, then click two short games, for example **Tap the Star** (40 s) and
**Quick Calc** (60 s), then **Create game**. Each round has a 9-second rules card; press **Space** to skip it.

### 1.2 The 8 slides (what to put on each)

The professor asked for slides 1–7 in this order. Slide 8 is the jump into the demo.

1. **Title.** FlexiKeys Brain Battle. Team FlexiCoders: Xalilov Bekzod (student ID, role), Rahimov Azimbek
   (student ID, role).
2. **Problem and goals.** Class warm-ups are boring, and quiz apps only test facts. We wanted a live game where the
   whole class trains thinking skills (memory, reasoning, flexibility, speed, language, math) at the same time on
   their own phones, with a big screen like Kahoot. Expected outputs: a live leaderboard, a podium, and a CSV file
   with every match's results.
3. **Program design.** C++17, `g++` with `make`, one library: cpp-httplib (a single-header web server). A flowchart
   (copy the one in 2.1 below). Modules: `main.cpp` (web routes), `room.cpp` (a match), `games_*.cpp` (12 games,
   two per area), `helpers.hpp` (JSON text and small helpers). The web pages (HTML/JS) only draw the screens.
4. **C++ concepts and main algorithms.** Classes and inheritance (`Game` → 12 games), virtual functions,
   `std::unique_ptr`, `enum class`, structs, `std::map` / `std::vector` / `std::set` / `std::unordered_set`, strings,
   file I/O (word list in, CSV out), threads and `std::mutex`, exceptions (`try/catch`). Algorithms: BFS (water
   pipes), DFS with pruning (word grid), binary search (word prefixes), random legal moves (sliding puzzle), the Elo
   rating formula (difficulty).
5. **Development timeline.** Your real milestones and who did what. Only write what really happened: the commit
   history on GitHub is the evidence.
6. **Challenges and solutions.** (2.9 below has three true ones: cheating, a class of 30 phones stalling, a
   difficulty that fits the class.)
7. **Future improvements and conclusion.** WebSockets instead of polling, saving matches in a database, more
   languages (Uzbek, Russian), teacher accounts and question packs, one room per lock (2.10 below).
8. **Take out your phones!** In big letters: `battle.flexikeys.org`, and "build your Cloudy, type the PIN from the
   big screen". Then switch to the host tab.

### 1.3 The live demo, step by step

**Before class (by 8:30):** `./battle.sh up` has run on the server (Bekzod, part 1.5). Open
`https://battle.flexikeys.org/host.html` on the presentation laptop and pick your 2 games, but **do not press
Create yet** (a game left alone for 3 hours is removed). Keep the tab open. Volume up for the music.

1. **Create game.** The big screen shows the 6-digit PIN, the address and a QR code.
2. **The class joins.** Phones open `battle.flexikeys.org` (or scan the QR), build a Cloudy, type the PIN and a
   nickname. The Cloudies appear on the big screen. Say: *"Every phone is talking to our C++ server in Tashkent."*
3. **Show an invalid input (required).** Pick one or two, on Azim's phone:
   - A **wrong PIN** (for example `000000`) → "No game with this PIN." The server answers `wrong_pin`
     (`main.cpp`, route `/api/join`).
   - A **5-digit PIN** → "The PIN has 6 digits." (checked on the phone before it is even sent).
   - **The same nickname twice** → the second one becomes "Azim 2" (`Room::join` in `room.cpp`).
   - In **Cloudle**, a word that is not a word (for a 5-letter answer, `qwxyz`) → it is refused, and it costs no try
     (`isWord`). A guess of the wrong length is refused too.
   - On the big screen, **click a Cloudy** and confirm **Remove** to remove a player with a rude name (`Room::kick`, lobby only).
4. **Start** (Space). Rules card, 3-2-1, then everyone plays. Point at the **live leaderboard**: the points are
   computed in C++ while people play.
5. **End of a round:** the podium, "biggest climber", the leaderboard. Say one sentence about the points formula and
   the Elo level (2.5 below).
6. **Next** → round 2 → **final podium** with confetti. Say: *"The results were just written to a CSV file on the
   server"* (`Room::saveResults`). If there is time, show it: `./battle.sh down` copies it out.

**If the server cannot be reached:** play the backup screen recording. A second backup: a laptop with Linux, macOS or
WSL runs `make` and `./battle 8080` in this folder, everyone joins the laptop's phone hotspot and opens
`http://<laptop-IP>:8080`. (The Windows/MinGW command at the end of `DEPLOY.md` names old file names; don't rely on
it.)

### 1.4 Tonight

- [ ] Both of you read part 2 and answer part 3 out loud to each other. Each of you should be able to explain the
      whole flow (2.1) and one algorithm in detail.
- [ ] Fill in slides 1, 5 and 6 with the true facts (student IDs, who did what, your real challenges).
- [ ] Test with two phones **on mobile data** (not Wi-Fi), two rounds.
- [ ] **Record the backup video** (phone screen recording of the big screen and a phone playing, 1–2 minutes).
- [ ] Charge the laptop and both phones. The QR code is loaded from `api.qrserver.com`, so the laptop needs internet
      for it. The PIN and address are always shown as text anyway.

### 1.5 Turning the server on (Bekzod)

1. GitHub: merge pull request #8 (`brain-battle`).
2. ahost.uz → DNS for flexikeys.org → add an **A** record named `battle` with the server's IP. No AAAA.
3. On the server: `cd ~/flexikeysweb/deploy && git pull && ./battle.sh up`. If it says the DNS is not ready, wait
   5–30 minutes and run it again. At the end it prints the two addresses.
4. After class: `./battle.sh down` (it saves the results to `deploy/battle-results-<date>/`), then delete the
   `battle` DNS record.

---

## 2. How the code works

### 2.1 The whole thing in one picture

The projector and the phones are web pages. Every half second they ask the C++ server "what is happening now?". Each
move (a tap, a word, an answer) is sent to the server, and **the server decides** if it was right and how many points
it earns.

```mermaid
flowchart LR
  H["Big screen<br/>host.html"] -- "create, start, next<br/>state every 0.5 s" --> S
  P["Phones<br/>index.html + games.js"] -- "join, moves<br/>state every 0.7 s" --> S
  subgraph S["C++ server (battle)"]
    M["main.cpp<br/>web routes + one mutex"] --> R["Room<br/>room.cpp: phases, timer,<br/>points, Elo level"]
    R --> G["Game (abstract class)<br/>12 games in games_*.cpp"]
    R --> F[("results/*.csv")]
    W[("data/words.txt")] --> G
  end
```

One match moves through **phases** (`enum class Phase` in `room.hpp`):

```mermaid
stateDiagram-v2
  [*] --> Lobby: host presses Create (6-digit PIN)
  Lobby --> Intro: Start (needs 1+ player)
  Intro --> Practice: after 9 s, or Space (practice tries on)
  Intro --> Play: after 9 s, or Space (practice tries off)
  Practice --> Ready: after 20 s, or Space (easy level 3, other boards, never scored)
  Ready --> Play: after 10 s, or Space
  Play --> Results: time is up (+1.5 s grace), or End round
  Results --> Intro: Next (more rounds)
  Results --> Finished: Next (last round) — the CSV is written
  Finished --> [*]
```

### 2.2 The files

| File | What it does | Say it like this |
|---|---|---|
| `src/main.cpp` | Starts the web server, defines the routes (`/api/join`, `/api/act`, …), keeps all rooms in a `std::map`, guards them with one `std::mutex`. | "The front door." |
| `src/room.hpp/.cpp` | `class Room`: one match. Players, the phase, the timer, points, ranking, the Elo level, the CSV file. | "The referee." |
| `src/games.hpp` | `class Game` (abstract) and `struct Run` (one player's progress in a round). | "The contract every game signs." |
| `src/games_*.cpp` | The 12 games, two per file, one file per skill area. | "The players' boards and rules." |
| `src/games_list.cpp` | The menu: a `std::vector<std::unique_ptr<Game>>` of all 12. | "The game shelf." |
| `src/helpers.hpp` | The `Json` builder and `jstr`, `jarr`: turn C++ strings and lists into JSON text; `parseInts`, `firstInt` read numbers. | "We write JSON by hand, no library." |
| `public/*.html, *.js, *.css` | The screens: drawing, sound, the Cloudy avatars. They only show what the server says. | "The TV, not the brain." |
| `data/words.txt` | 115,855 English words (3–8 letters) for Cloudle and Word Grid. | |
| `third_party/httplib.h` | cpp-httplib 0.18.3 (MIT). The only C++ we didn't write. | |
| `tests/bots.py` | 6 bots play all 12 games through the real web API. | "Our test: all 12 print `ok`." |

### 2.3 Classes, inheritance and virtual functions (the core design)

`games.hpp` defines an **abstract base class**. Every game must override these **pure virtual** functions:

```cpp
class Game {
public:
    virtual std::string id() const = 0;      // "calc"
    virtual std::string name() const = 0;    // "Quick Calc"
    virtual int seconds() const = 0;         // length of a round
    virtual double par(int level) const = 0; // a very good score at this level
    virtual std::unique_ptr<Run> newRun(uint32_t seed, int level) const = 0;  // a fresh board
    virtual std::string startJson(Run& run) const = 0;                       // the first screen
    virtual std::string act(Run& run, const Params& p) const = 0;            // one move
    virtual double finalRaw(const Run& run) const { return run.raw; }        // partial credit at the end
};
```

- `Room` only knows `Game*`. It calls `game()->act(...)` and C++ runs the right game's code (**polymorphism**). Adding
  a 13th game = one new class + one line in `games_list.cpp`; `Room` does not change.
- Each game keeps its own player state in a struct that **inherits** `Run`, for example
  `struct SlideRun : Run { std::vector<int> board; int solved; int moves; };`. Inside the game it is turned back with
  `static_cast<SlideRun&>(run)`.
- Memory: `std::unique_ptr` owns each game and each player's run, so nothing has to be deleted by hand.

### 2.4 Same boards for everyone (fair race)

At the start of each round, `Room::beginIntro` picks one random `roundSeed`. Every player's board is made from **the
same seed** with `std::mt19937` (`struct Rng` in `games.hpp`). So the whole class gets the same puzzle, the same
words, the same sums. When a player solves a board, the next one uses `seed + a big constant × boards solved`, so the
next boards are also the same for everyone.

### 2.5 Points and the adaptive difficulty (good for the "special logic" question)

**Points** (`Room::livePoints`): every game has a **par**, a very good score for that level.

```
points = 1000 × (your score ÷ par), never below 0 and with no maximum
```

Example: Quick Calc at level 5 has par 18 + 0.3 × 5 = 19.5 (each right answer is worth 1, plus 0.25 for every
difficulty step, so about 15 right answers). A bot that answered 48 right gets 1000 × 48 ÷ 19.5 ≈ **2462 points**:
there is no cap, so playing on past par always earns more. A score of 10 gives 1000 × 10 ÷ 19.5 ≈ 513 points.
(Until 3 Dec a round was capped at 1500; it was removed because players who reached it kept playing for nothing.
The class difficulty still counts each player only up to par, so one very fast player can't push the level up alone.)
(The CSV line below was recorded before 3 Dec, when the par was still 18 + 0.4 × level; the Elo maths is the same.)

**Elo class rating θ** (`Room::endRound`), the same idea as chess ratings. θ starts at 5.

```
E = 1 / (1 + 10^((level − θ) / 4))     what we expected the class to get (share of par)
S = the class's real average share of par (each player counted up to 1.0)
θ ← θ + 2.5 × (S − E)
next level = round( ½ × (θ + 1) + ½ × ramp )   ramp goes from 3 (first round) to 8 (last), level kept in 1..10
```

Real example from the test results file: level 5, θ = 5 → E = 1 / (1 + 10⁰) = 0.5. The class got 100 % of par, so
S = 1.0 and θ = 5 + 2.5 × (1.0 − 0.5) = **6.25**. A strong class gets harder games, a struggling class easier ones.
The file says exactly that: `1,Math,Quick Calc,5,100%,5,6.25`.

### 2.6 Four algorithms to explain (each of you should know two well)

**a) Sliding Puzzle: always solvable** (`games_reasoning.cpp`, `scramble`). Half of all random 8-puzzle boards
cannot be solved. So the server starts from the **solved** board and makes random **legal** moves (slides the gap
up, down, left or right, never straight back). Any board made this way can be solved by doing the moves backwards.
More moves = harder: `10 + 3 × level + 4 × boards solved`. A tap is legal only if the tile is next to the gap:
`|row − gapRow| + |col − gapCol| == 1`.

**b) Water Pipes: bitmasks + BFS** (`games_reasoning.cpp`). Each tile is a number from 0 to 15; each bit is an
opening: 1 = up, 2 = right, 4 = down, 8 = left. Turning a tile clockwise is a bit rotation:
`((mask << 1) | (mask >> 3)) & 15`. Example: 3 (up + right) turned once → 6 (right + down). To check the board,
`flow()` does a **breadth-first search** with a `std::queue` from the tap: water moves from one tile to the next only
if both openings face each other. To build a board, the server first makes a real path from left to right
(a random walk that **backtracks** when it gets stuck), fills the other cells with random pipes, then turns every
tile randomly, again and again until the board is not already solved.

**c) Word Grid: DFS with pruning + binary search** (`games_language.cpp`, `solve`). Before the round, the server finds
**every** word hidden in the grid: a **depth-first search** from each letter to its 8 neighbours. It stops a path as
soon as no dictionary word starts with those letters (`isPrefix`, a **binary search** with `std::lower_bound` on the
sorted word list). Without that early stop, the search would try millions of paths. The board is re-dealt (up to 40
times) until it hides at least 45 words (4×4) or 90 words (5×5). A word is checked with `std::unordered_set`
(fast lookup).

**d) Cloudle colours (Wordle) with repeated letters** (`games_language.cpp`, `score`). First pass: mark greens and
count the target's other letters in `int left[26]`. Second pass: a letter is yellow only if one is still left.
Example: target `cloud`, guess `color` → `g y y x x`: the first `o` is yellow, the second `o` is grey because the
target has only one `o`. Since 3 Dec the secret words are campus-life words of 3–10 letters (`data/cloudle_campus.txt`,
one `word|Category|clue` per line, read with `std::getline` and split at `|`), and the clue is shown from the start.

Others, in one sentence each: **Mirror Maze** makes a "perfect" maze (exactly one route between any two cells) with a
DFS that knocks down walls; the phone sends its path and the server replays it and checks every wall. **Card Pairs**
keeps the card faces on the server; the phone only learns a face when it flips that card. **In Order** grows one
tile longer after each success and one shorter after a mistake.

### 2.7 Threads and the mutex (why a class of 30 does not freeze)

cpp-httplib answers each request on a worker thread. `main.cpp` gives it **96 threads** (the default is 8) and closes
idle connections after 2 seconds: each phone keeps its connection open between polls, so with 8 threads the 9th phone
would wait. Because many threads can touch the same room at once, every route starts with
`std::lock_guard<std::mutex> guard(lock);`, so only one request changes the rooms at a time. Each request is tiny
(microseconds), so one lock is enough: a load test with 60 phones passed.

### 2.8 Files and strings

- **Reading:** `loadWords` reads `data/words.txt` with `std::ifstream` into an `unordered_set` and a sorted
  `vector`. If the file is missing, the program prints "Can't read the word list" and stops.
- **Writing:** at the final podium, `Room::saveResults` makes the `results/` folder (`std::filesystem`) and writes
  `results/battle_<PIN>_<date>_<time>.csv` with `std::ofstream`: the ranking, then one line per round (level, share
  of par, θ before and after).
- **Strings:** `jstr` (helpers.hpp) escapes `"` and `\` so a nickname like `He said "hi"` cannot break the JSON.
  `cutUtf8` shortens a nickname to 24 bytes without cutting an emoji in half. `csvSafe` doubles quotes for the CSV.

### 2.9 Errors and unusual input (the professor will ask about this)

The server never trusts the phone.

| Unusual input | What happens | Where |
|---|---|---|
| Wrong PIN | `{"error":"wrong_pin"}` → "No game with this PIN." | `main.cpp` `/api/join` |
| Not a number where a number is expected | `std::stoi` inside `try/catch` → a safe default, or `not_a_number` | `toInt` (main.cpp), `parseInts`, Quick Calc `act` |
| A move for a tile that does not exist / not next to the gap | `bad_tile`, `bad_card`, `not_next_to_gap` | the games' `act` |
| A fake player id or token | `not_in_room` | `Room::act`, `Room::playerJson` |
| Someone who is not the host presses Start | refused: the host has a secret 24-character key | `findRoom(req, true)` |
| A move after the round ended | `not_playing` (moves still on their way get 1.5 s of grace) | `Room::act`, `GRACE_MS` |
| Empty or very long nickname, the same nickname twice | "Cloudy"; cut to 24 bytes; "Name 2" | `Room::join` |
| Strange avatar code | only a–z, 0–9 and `-` are kept, 40 characters at most | `cleanAvatar` |
| More than 80 players | `room_full` | `Room::join` |
| A word that is not in the dictionary | Cloudle: `invalid` (no try lost); Word Grid: "not a word" | `isWord` |
| A phone reloads the page | it rejoins with the id and token in `sessionStorage`, and the server sends the board again | `index.html`, `startJson` |
| A room nobody uses | removed after 3 hours | `cleanUp` in main.cpp |

**Challenges we solved** (for slide 6):
1. **Cheating** (a phone could send "I scored 1000"): the server makes every board and checks every move. Card faces
   and Cloudle words never leave the server before they are needed.
2. **A class of 30 phones stalled** with the library's 8 default threads: 96 threads + a 2-second keep-alive; tested
   with 60 phones.
3. **One difficulty does not fit every class:** the Elo rating moves the level after each round.

### 2.10 Future improvements (for slide 7)

- WebSockets instead of asking every 0.5 s (less traffic, instant updates).
- One lock per room instead of one for all, and a database instead of memory, to run many classes at once.
- Uzbek and Russian versions, teacher accounts, the teacher's own question packs.
- Phones on campus Wi-Fi can be blocked on unusual ports: that is why it now runs on HTTPS port 443 at
  `battle.flexikeys.org`, behind the same web server (Caddy) as our FlexiKeys website.

---

## 3. Questions the professor may ask

**Why C++ for a web game?** It is the course language, and the hard part (making boards, checking moves, scoring,
ranking) is ordinary C++ logic: classes, containers, algorithms. The web pages only draw.

**Why does the server check everything instead of the phone?** Anything on the phone can be changed by the player,
so a fair race needs one referee. The phone only sends what it did; the server decides.

**Why `std::map<int, Player>` for players?** Each player has a number (`id`), and the map finds a player by id
quickly and keeps them in order. Rooms are a `std::map<std::string, std::unique_ptr<Room>>` keyed by the PIN.

**Why `unordered_set` and a sorted `vector` for the same words?** The set answers "is this a word?" in constant time.
The sorted vector answers "does any word start with these letters?" with a binary search, which a hash set cannot do.

**Why an abstract class for the games?** So `Room` handles all 12 games the same way, and a new game needs no change
to `Room`.

**What is a seed?** The starting number of the random generator. The same seed gives the same "random" numbers, so
everyone gets the same board.

**What happens if two phones send a move at the same time?** Two threads, one mutex: one waits a few microseconds,
then goes.

**What happens if the time runs out during a move?** Moves that arrive up to 1.5 seconds late still count
(`GRACE_MS`), so a slow network does not steal a point.

**How did you test it?** `tests/bots.py` (Python): 6 bots solve all 12 games through the real web API. All 12 print
`ok`. We also played rounds with real phones.

**How could it scale up?** WebSockets, one lock per room, a database, and several servers with each room kept on one
of them.

**What is not your own code?** cpp-httplib (`third_party/`, MIT), the word list (MIT), the QR image service
(`api.qrserver.com`). The game ideas come from known games: Wordle, Boggle, Lumosity's tasks, Kahoot's match flow.
(And any AI help, as the integrity rule says, see part 0.)

**Real-life use?** A 5–10 minute warm-up in any class: every student plays at once on their own phone, no app to
install, and the teacher gets a CSV of the results.
