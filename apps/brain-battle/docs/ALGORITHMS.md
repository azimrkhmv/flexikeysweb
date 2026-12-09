# How Azim's games work: the design and the algorithms

This document explains the part of Brain Battle that Azim designed: the `Game` class that every game is built on,
and the algorithms inside the Reasoning, Flexibility and Language games. Every section says where the idea lives in
the code (file → function), so you can open the file and follow along.

Grids in all these games are stored as one list, row by row: `cell = row * n + column`. So on a 3×3 board the
cells are numbered

```
0 1 2
3 4 5
6 7 8
```

and `row = cell / n`, `column = cell % n`.

---

## 1. Abstract class and polymorphism

**The problem.** The match engine (`Room`) has to run 12 very different games: puzzles, mazes, word games, quick
questions. If `Room` knew about each game, every new game would mean changes all over the server.

**The idea.** `Game` is an abstract class: it only lists the functions every game must have (`id`, `name`,
`rules`, `seconds`, `par`, `newRun`, `startJson`, `act`, `finalRaw`, `reveal`), and most of them are pure virtual
(`= 0`). Each game is a class that inherits from `Game` and fills them in. `Room` only ever holds `const Game*`
pointers and calls these functions, so at run time C++ picks the right game's version (polymorphism). Each game
keeps one player's progress in its own struct that inherits from `Run` (for example `SlideRun` adds the board), and
casts it back with `static_cast<SlideRun&>(run)`. This is safe because the same game created that `Run` in `newRun`.

```
Room keeps:  playlist = [Game*, Game*, ...]
start of round:  run = game()->newRun(seed, level)
each move:       answer = game()->act(run, params)
end of round:    raw = game()->finalRaw(run);  points = 1000 * raw / game()->par(level)
```

**Where in the code.** `src/games.hpp` → `class Game`, `struct Run`. `src/games_list.cpp` → `allGames()` (the list
of 12, built once) and `findGame(id)`. `src/room.cpp` → `Room::freshRun`, `Room::act`, `Room::endRound` call the
virtual functions.

**Adding a 13th game.** Write one new class that inherits from `Game`, one `makeX()` function that returns it, and
add one line in `allGames()`. `Room`, `main.cpp` and the scoring do not change at all. On the web side the page
needs a drawing function `GAMES.<id>` in `public/games.js` and an icon in `public/shared.js`.

**Cost.** A virtual call is one extra pointer lookup, O(1). `findGame` checks 12 games one by one, O(12).

---

## 2. Seeds: why everyone gets the same board

**The problem.** It is a race, so it is only fair if every player gets exactly the same mazes, boards and words.
But the server must not send the answers to the phones, and it must make new boards for each round.

**The idea.** A computer's "random" numbers come from a formula. `std::mt19937` (the Mersenne Twister) always gives
the same numbers for the same starting number, the *seed*. When a round starts, `Room` picks one random seed for the
whole round and gives it to every player's `Run`. The games build their content only from that seed, so every
player gets the same content. Games with many boards (Sliding Puzzle, Water Pipes, Mirror Maze) need a different
seed for board 0, board 1, board 2..., so they use `boardSeed`:

```
boardSeed(seed, n) = seed + 7919 × n
```

For example, with seed 1000: board 0 uses 1000, board 1 uses 8919, board 2 uses 16838. A fast player reaches
board 2 earlier, but when a slow player reaches board 2 they get the same board. 7919 is just a prime, so the seeds
are far apart. When a second, separate stream of random numbers is needed (practice boards, Mirror Maze flip times),
the seed is mixed with `seed ^ SEED_MIX` so it does not change the real boards.

```
round starts:  roundSeed = random number (one per round, same for all players)
board n:       rng = Rng(boardSeed(roundSeed, n))  ->  build the board only with rng
```

**Where in the code.** `src/games.hpp` → `struct Rng`, `boardSeed`, `SEED_MIX`. `src/room.cpp` →
`roundSeed = std::random_device{}()` and `Room::freshRun`.

**Cost.** O(1) to make a seed. The same seed always gives the same board, so the server never has to store or
send the boards in advance.

---

## 3. Sliding Puzzle: always solvable boards

**The problem.** The 8-puzzle has tiles 1–8 and one gap on a 3×3 board. If you place the tiles randomly, half of
all boards can never be solved. Here is why: write the tiles in reading order (skip the gap) and count the pairs
where a bigger number comes before a smaller one (an *inversion*). Sliding a tile left or right does not change the
reading order. Sliding a tile up or down moves it past exactly 2 other tiles, so the count changes by −2, 0 or +2.
So the count always stays even or always stays odd. The solved board has 0 inversions (even), so a board with an
odd count can never become the solved board.

**The idea.** Do not place tiles randomly. Start from the solved board and make random *legal* moves. Every legal
move can be undone, so the board can always be solved by doing the moves backwards. The scramble never undoes the
move it just made, and it keeps going while the board is still solved. Later boards get more moves, so they are
harder.

```
board = 1 2 3 / 4 5 6 / 7 8 _ ;  gap = 8;  last = none
steps = 10 + 3 × level + 4 × boards solved
repeat steps times (and more while the board is still solved):
    options = cells next to the gap, without `last`
    c = random choice from options
    swap board[c] and board[gap]
    last = gap;  gap = c
```

**A legal tap.** A tap is allowed only if the tile is right next to the gap, not diagonal. The server checks this
with the Manhattan distance (steps along rows plus steps along columns):

```
|row(cell) − row(gap)| + |column(cell) − column(gap)| == 1
```

A tile next to the gap gives 1. A diagonal tile gives 2. The gap itself gives 0.

**Where in the code.** `src/games_reasoning.cpp` → `SlidingPuzzle::scramble`, `SlidingPuzzle::act` (the Manhattan
check), `isSolved`, and `finalRaw` (partial credit for tiles already in place).

**Cost.** Scrambling is O(steps), a few dozen moves. Each tap is O(9): find the gap and check if the board is solved.

---

## 4. Water Pipes: openings as bitmasks

**The problem.** Each pipe tile has openings on some of its 4 sides, and the player turns tiles. We need a small,
fast way to store the openings and to turn a tile.

**The idea.** Store the openings of a tile as 4 bits in one `int`, one bit per side:
up = 1, right = 2, down = 4, left = 8 (these are `1 << Up`, `1 << Right`, ... from `enum Dir`). A straight pipe
up–down is 1 + 4 = 5, a corner up–right is 1 + 2 = 3. Turning a tile a quarter turn clockwise moves every opening
one side further: up → right → down → left → up. In bits that is "shift left by 1, and the bit that falls off the
top (left = 8) comes back as the bottom bit (up = 1)":

```
rotate once:  m = ((m << 1) | (m >> 3)) & 15
```

**Worked example: 3 → 6.** Tile 3 = `0011` = up + right (a corner └).
`3 << 1` = `0110` = 6. `3 >> 3` = 0 (the left bit was not set, nothing wraps around). `6 | 0` = 6, and `& 15` keeps
only 4 bits: 6. And 6 = `0110` = right + down (a corner ┌). Up became right and right became down: a quarter turn.

A case where a bit wraps: 9 = `1001` = up + left. `9 << 1` = `10010`, `9 >> 3` = `0001`, together `10011`, and
`& 15` = `0011` = 3 = up + right. The left opening went round to up.

To check if a tile opens in direction `d`, test one bit: `mask & (1 << d)`. Two neighbours are connected when the
first opens towards the second and the second opens back: `mask(a) & (1 << d)` and `mask(b) & (1 << opposite(d))`.

**Where in the code.** `src/games_reasoning.cpp` → `rotate`. `src/games.hpp` → `enum Dir`, `opposite`. The server
keeps the shape before turning (`base`) and the number of turns (`turns`), and works out the real openings with
`rotate(base[i], turns[i])`.

**Cost.** O(1) per turn: at most 3 shifts. A whole board is a few dozen `int`s.

---

## 5. Water Pipes: breadth-first search for the water (`flow`)

**The problem.** After every tap, the server must find which tiles the water reaches from the tap on the left, and
whether it reaches the flower on the right.

**The idea.** Breadth-first search (BFS). Put the first tile in a queue if it opens towards the tap. Then, again and
again: take the tile at the front of the queue, mark it wet, and add every neighbour that is connected to it and not
seen yet. A queue means the water spreads in "rings": all tiles 1 step from the tap, then all tiles 2 steps away, and
so on. At the end, the board is solved when the last tile on the flower's row is wet and opens to the right.

```
if first tile opens left:  queue = [first tile];  seen[first] = true
while queue is not empty:
    c = take from the front of queue;  filled.add(c)
    for each direction d (up, right, down, left):
        nb = neighbour(c, d)
        if c opens to d, nb exists, nb not seen, and nb opens back:
            seen[nb] = true;  add nb to the back of queue
solved = seen[end] and end opens right
```

**Worked example (3×3).** Tap on the left of row 0, flower on the right of row 2. Numbers are the masks:

```
         col 0   col 1   col 2
row 0:   10 ═    12 ╗    5  ║
row 1:   3  ╚    7  ╠    12 ╗
row 2:   10 ═    3  ╚    11 ╩═ -> flower
```

The order the tiles fill, and how many steps from the tap:

```
filled order:  0 -> 1 -> 4 -> 5 -> 7 -> 8

  step 0   step 1   .          (. = never wet: cells 2, 3 and 6 are not connected)
  .        step 2   step 3
  .        step 3   step 4     -> cell 8 is wet and opens right: solved
```

From cell 4 the search looks up (cell 1, already seen), then right (cell 5) and down (cell 7), so 5 and 7 both get
step 3. Cells 2, 3 and 6 are decoys: they never get wet.

**Where in the code.** `src/games_reasoning.cpp` → `WaterPipes::flow`. It is called after every tap in `act`, in
`finalRaw` (0.4 points per wet tile, at most 4), and in `boardJson` (so the phone can draw the wet tiles blue).

**Cost.** O(n²) per tap: each of the n × n tiles goes into the queue at most once, and each looks at 4 neighbours.
On the biggest board (7×7) that is 49 tiles.

---

## 6. Water Pipes: building a solvable board with DFS and backtracking (`findPath`)

**The problem.** A board of random pipes usually cannot be solved. We need boards that always can, but do not look
easy.

**The idea.** First find a random route of touching cells from the left edge to the right edge, then give those
cells exactly the openings the route needs, then fill every other cell with random decoy pipes, and at the end turn
every tile randomly. Because the route tiles only got turned, the player can always turn them back.

The route is found with depth-first search (DFS) with backtracking: from the last cell of the path, try the
neighbours in random order; go forward into a free one; if every way from a cell is blocked, step back (remove the
cell from the path) and try the next choice one level up. A *step budget* of 4000 moves (forward and back) makes
sure building a board can never take long: if the budget runs out, this try gives up and returns an empty path.

```
extendPath(path):
    cell = last cell of path
    if cell == goal: return true
    for nb in neighbours of cell, in random order:
        if nb is used: skip
        budget -= 1;  if budget < 0: return false
        mark nb used;  path.add(nb)
        if extendPath(path): return true
    budget -= 1;  if budget < 0: return false
    unmark cell;  path.remove_last()      # dead end: step back
    return false

build board:
    do 12 tries with random start and end rows, keep the longest path that uses at most 2/3 of the cells
    route cells get the openings towards the cell before and the cell after
    (the first opens left to the tap, the last opens right to the flower)
    every other cell gets a random pipe (straight, corner, or a few T-pieces)
    turn every tile randomly, again and again until the board is NOT already solved
```

The "at most 2/3 of the cells" rule leaves room for decoys, and the "longest of 12" rule makes the route wind around
the board instead of going straight across.

**Where in the code.** `src/games_reasoning.cpp` → `WaterPipes::findPath`, `extendPath`, `build`. The fallback
straight line in `build` is only used if all 12 tries fail.

**Cost.** Each try is at most 4000 steps, so building a board is at most 12 × 4000 steps, plus O(n²) to fill and to
check with `flow`. This is fast and, most importantly, it has a fixed maximum.

---

## 7. Mirror Maze: perfect maze, distances and path replay

**The problem.** We need a new maze for every board that always has a way to the star, a progress bar that says how
close Cloudy is, and a way to stop anybody from walking through walls, while Cloudy still moves without lag.

**Building the maze: DFS ("recursive backtracker").** Start with every wall up. Start in the top-left cell and keep a
stack of the cells on the current way. Look at the top cell: if it has a neighbour we have not visited, knock down
the wall between them (on both sides) and move there. If not, it is a dead end: pop it and go back. When the stack
is empty, every cell has been visited. Each wall we knock down joins one new cell, so the maze is a tree: a
*perfect* maze with exactly one route between any two cells.

```
stack = [0];  seen[0] = true
while stack is not empty:
    c = top of stack
    dirs = directions from c to a cell not seen yet
    if dirs is empty:  pop stack;  continue        # dead end: step back
    d = random choice from dirs;  nb = neighbour(c, d)
    open[c] |= 1 << d;  open[nb] |= 1 << opposite(d)   # knock down the wall on both sides
    seen[nb] = true;  push nb
```

**Distances for the progress bar: BFS from the star.** Run a breadth-first search that starts at the star (the
bottom-right cell) and only goes through openings. `dist[cell]` = the number of steps from that cell to the star.
Then `progress = 1 − dist[cell] / dist[start]`: 0 at the start, 1 at the star. Partial credit at the end of the
round is `8 × progress`.

**Replaying the path: `walk()`.** The phone moves Cloudy by itself, so there is no lag, and it applies the mirrored
controls itself. It sends the moves it made as letters, for example `"RRDDLU"`. The server does not trust it: it
starts at cell 0 and replays every letter, and before each step it checks that the cell really has an opening that
way. A step through a wall makes the whole path invalid.

```
walk(path):
    c = 0
    for letter in path:
        d = position of letter in "URDL"
        if letter is unknown or open[c] has no bit d:  return -1    # through a wall
        c = neighbour(c, d)
    return c
```

**Where in the code.** `src/games_flex.cpp` → `MirrorMaze::build` (the DFS and the BFS), `MirrorMaze::walk`,
`MirrorMaze::act` (`"prog"` updates the progress bar, `"done"` checks that the path ends at the star), and
`newRun` (the flip times, made from `seed ^ SEED_MIX` so they do not change the mazes).

**Cost.** Building is O(n²): each cell is pushed once and each wall looked at a few times; the BFS is O(n²) too.
The largest maze is 13×13 = 169 cells. Replaying a path is O(length of the path).

---

## 8. Word Grid: DFS over the letters, with pruning and binary search

**The problem.** The server must know every word hidden in the grid: to show "x words hidden", and to roll the
letter dice again if a grid hides too few words. Letters connect in 8 directions (diagonals too), each tile is used
once per word, and words can be up to 8 letters long. Trying every path is millions of paths on a 5×5 grid.

**The idea.** Depth-first search from every cell: add the cell's letter to the word, then try every touching cell
that is not used yet, then take the letter back off (backtracking). *Pruning:* as soon as no dictionary word starts
with the letters so far, stop going deeper. Most paths stop after 2 or 3 letters (no English word starts with
"xq"), which cuts millions of paths down to a few thousand.

```
search(cell, word):
    mark cell used;  word += letter[cell]
    if isPrefix(word):                              # some word starts like this
        if length >= 3 and isWord(word):  found.add(word)
        if length < 8:
            for each of the 8 touching cells that is on the board and not used:
                search(that cell, word)
    remove last letter;  unmark cell
```

**Two copies of the dictionary, for two different questions.**

- "Is this a word?" → `std::unordered_set<std::string> dictionary`. A hash set answers in O(1) on average. It is
  used by `isWord`.
- "Does any word *start with* these letters?" → a hash set cannot answer this, because it stores the words in no
  useful order. So we also keep `std::vector<std::string> sortedWords`, sorted alphabetically. In sorted order, all
  words that start with the same letters stand next to each other. `std::lower_bound` (binary search) finds the
  first word that is not smaller than the prefix; if any word starts with the prefix, it is exactly that one.

```
isPrefix(prefix):
    it = lower_bound(sortedWords, prefix)        # binary search
    return it exists and it starts with prefix
```

For example, for the prefix `"tre"`, `lower_bound` lands on `"treacher"`, which starts with "tre": go on. For
`"xq"` it lands on `"xray"`, which does not start with "xq", so no word does: stop.

**Where in the code.** `src/games_language.cpp` → `isWord`, `isPrefix`, `WordGrid::solve`, `WordGrid::search`,
`WordGrid::newRun` (rolls the dice up to 40 times until a 4×4 grid hides 45+ words, a 5×5 grid 90+), and
`loadWords` (fills both copies and sorts the vector once at start-up). When a player plays, `WordGrid::act` gets the
path of cells (not the word), and checks that the cells touch, are used once, and spell a real word.

**Cost.** `isWord` is O(1) on average. `isPrefix` is a binary search over W = 115,855 words: about log₂(W) ≈ 17
comparisons. Sorting is O(W log W), but only once when the server starts. Keeping two copies costs extra memory
(every word is stored twice, a few megabytes), which is a fair price for fast answers to both questions.

---

## 9. Cloudle colouring: why two passes

**The problem.** Like Wordle: for each letter of a guess, green = right letter in the right place, yellow = the
letter is in the word but in another place, grey = not in the word. The hard part is repeated letters.

**Why one pass is wrong.** A simple rule "green if it matches here, otherwise yellow if the letter is anywhere in
the word" gives wrong colours. Example: the secret word is `cloud` and the guess is `color`.

```
secret:  c l o u d
guess:   c o l o r
one pass (wrong):    g y y y x   -> two yellow o's, but "cloud" has only one o
two passes (right):  g y y x x
```

The one-pass rule tells the player there are two o's, which is false.

**The idea: two passes.** First pass: mark every exact match green, and count the secret's letters that were *not*
matched. Second pass: for each guess letter that is not green, if that letter still has a count left, mark it yellow
and use up one count; otherwise it stays grey. Greens go first, so a green always "takes" its letter before any
yellow can.

```
colours = all grey;  left[26] = all 0
pass 1: for i:  if guess[i] == secret[i]:  colours[i] = green
                else:  left[secret[i]] += 1
pass 2: for i:  if colours[i] is not green and left[guess[i]] > 0:
                    colours[i] = yellow;  left[guess[i]] -= 1
```

In the example, after pass 1 the counts left are l, o, u, d (one each). In pass 2 the first `o` takes the only `o`
count and turns yellow, so the second `o` finds 0 left and stays grey.

**Where in the code.** `src/games_language.cpp` → `Cloudle::score`. It is used in `act` (the colours of each guess),
`stateJson` (the board again after a page reload) and `finalRaw` (0.4 points per green letter in the best guess).
The secret word never leaves the server during the round: the phone only gets the colours.

**Cost.** O(L) for a word of L letters (two loops over the word, a table of 26 counts).

---

Written by Rahimov Azimbek with help from Claude (Anthropic); reviewed by the author.
