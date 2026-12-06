// games_reasoning.cpp — Reasoning: Sliding Puzzle and Water Pipes.
// Both are puzzles that the server builds so that they can always be solved, and both check every move itself.
#include <algorithm>
#include <queue>

#include "games.hpp"

namespace {

// ============================================================== Sliding Puzzle
// The classic 8-puzzle. The server scrambles a solved board with random legal moves,
// so every board can be solved. More moves = harder.
struct SlideRun : Run {
    std::vector<int> board;  // 9 cells, 0 = the empty cell
    int solved = 0;          // boards solved so far
};

class SlidingPuzzle : public Game {
public:
    std::string id() const override { return "slide"; }
    std::string name() const override { return "Sliding Puzzle"; }
    std::string area() const override { return "Reasoning"; }
    std::string rules() const override {
        return "Tap a tile next to the gap to slide it. Put 1 to 8 in order. Solve as many boards as you can.";
    }
    int seconds() const override { return 75; }
    double par(int level) const override { return 30 - level; }  // 10 raw per board: about 2-3 boards

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<SlideRun>();
        r->seed = seed;
        r->level = level;
        scramble(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return boardJson(static_cast<SlideRun&>(run), false); }

    // Slides one tile into the gap. Only a tile right next to the gap (not diagonal) may move.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<SlideRun&>(run);
        if (get(p, "a") != "move") return errorJson("bad_action");
        int cell = firstInt(get(p, "v"));  // an empty "v" must not crash the server
        int gap = static_cast<int>(std::find(r.board.begin(), r.board.end(), 0) - r.board.begin());
        bool next = cell >= 0 && cell < 9 && std::abs(cell / 3 - gap / 3) + std::abs(cell % 3 - gap % 3) == 1;
        if (!next) return errorJson("not_next_to_gap");
        std::swap(r.board[cell], r.board[gap]);
        bool done = isSolved(r.board);
        if (done) {  // solved: 10 points and the next, harder board
            r.raw += 10;
            r.solved++;
            scramble(r);
        }
        return boardJson(r, done);
    }

    // Partial credit: tiles already in their place on the unfinished board (all 8 = 4 points).
    double finalRaw(const Run& run) const override {
        const auto& r = static_cast<const SlideRun&>(run);
        int inPlace = 0;
        for (int i = 0; i < 8; ++i) inPlace += r.board[i] == i + 1;
        return r.raw + 4.0 * inPlace / 8.0;
    }

private:
    // 1 2 3 / 4 5 6 / 7 8 gap.
    static bool isSolved(const std::vector<int>& b) {
        for (int i = 0; i < 8; ++i)
            if (b[i] != i + 1) return false;
        return true;
    }
    // Scrambles a solved board with legal moves only, because half of all random 8-puzzle boards cannot be solved.
    // A move never undoes the one before, and the loop goes on until the board is really mixed up.
    void scramble(SlideRun& r) const {
        Rng rng(boardSeed(r.seed, r.solved));
        r.board = {1, 2, 3, 4, 5, 6, 7, 8, 0};
        int gap = 8, last = -1;
        int steps = 10 + 3 * r.level + 4 * r.solved;  // later boards are harder
        for (int s = 0; s < steps || isSolved(r.board); ++s) {
            std::vector<int> options;  // the tiles next to the gap
            for (int d = 0; d < 4; ++d)
                if (neighbour(gap, d, 3) >= 0) options.push_back(neighbour(gap, d, 3));
            options.erase(std::remove(options.begin(), options.end(), last), options.end());  // no undo
            int c = rng.pick(options);
            std::swap(r.board[c], r.board[gap]);
            last = gap;
            gap = c;
        }
    }
    std::string boardJson(SlideRun& r, bool solvedNow) const {
        return Json().raw("board", intList(r.board)).add("solved", r.solved).add("solvedNow", solvedNow)
                     .add("raw", r.raw).str();
    }
};

// ============================================================== Water Pipes
// Rotate pipe tiles so water flows from the tap on the left to the flower on the right.
// Each tile is a 4-bit mask of its openings: 1 = up, 2 = right, 4 = down, 8 = left.
// The server builds a real path first, fills the rest with random pipes, then turns every tile.
struct PipesRun : Run {
    int n = 5;
    int src = 0, dst = 0;        // rows of the tap (left side) and the flower (right side)
    std::vector<int> base;       // shape of each tile before turning
    std::vector<int> turns;      // how many quarter turns each tile has now
    int boards = 0;              // boards solved so far
};

// A tile's openings after `turns` quarter turns clockwise: each turn moves every bit one place (up -> right ...).
int rotate(int mask, int turns) {
    for (int t = 0; t < turns % 4; ++t) mask = ((mask << 1) | (mask >> 3)) & 15;
    return mask;
}

class WaterPipes : public Game {
public:
    std::string id() const override { return "pipes"; }
    std::string name() const override { return "Water Pipes"; }
    std::string area() const override { return "Reasoning"; }
    std::string rules() const override {
        return "Tap a pipe to turn it. Connect the tap on the left to the flower on the right.";
    }
    int seconds() const override { return 75; }
    double par(int level) const override { return 32 - level * 1.2; }  // 10 raw per board; bigger grids at high levels

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<PipesRun>();
        r->seed = seed;
        r->level = level;
        build(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return boardJson(static_cast<PipesRun&>(run)); }

    // Turns one tile a quarter turn. If the water now reaches the flower, the board is done and a new one comes.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<PipesRun&>(run);
        if (get(p, "a") != "rot") return errorJson("bad_action");
        int i = firstInt(get(p, "v"));  // an empty "v" must not crash the server
        if (i < 0 || i >= r.n * r.n) return errorJson("bad_tile");
        r.turns[i] = (r.turns[i] + 1) % 4;
        std::vector<int> filled;
        if (flow(r, filled)) {
            r.raw += 10;
            r.boards++;
            build(r);
            return Json().add("solvedNow", true).raw("finished", intList(filled)).raw("next", boardJson(r))
                         .add("raw", r.raw).str();
        }
        return boardJson(r);
    }

    // Partial credit: 0.4 for every tile the water reaches on the unfinished board, at most 4.
    double finalRaw(const Run& run) const override {
        const auto& r = static_cast<const PipesRun&>(run);
        std::vector<int> filled;
        flow(r, filled);
        return r.raw + std::min(4.0, filled.size() * 0.4);
    }

private:
    // Water spreads from the tap through every pair of tiles whose openings face each other (a breadth-first search).
    // `filled` gets every wet tile; returns true when the water reaches the flower.
    static bool flow(const PipesRun& r, std::vector<int>& filled) {
        int n = r.n;
        auto mask = [&](int i) { return rotate(r.base[i], r.turns[i]); };
        std::vector<bool> seen(n * n, false);
        std::queue<int> q;
        int start = r.src * n;
        if (mask(start) & (1 << Left)) {  // the first tile must open towards the tap
            q.push(start);
            seen[start] = true;
        }
        while (!q.empty()) {
            int c = q.front();
            q.pop();
            filled.push_back(c);
            for (int d = 0; d < 4; ++d) {
                int nb = neighbour(c, d, n);
                if (!(mask(c) & (1 << d)) || nb < 0) continue;
                if (!seen[nb] && (mask(nb) & (1 << opposite(d)))) {
                    seen[nb] = true;
                    q.push(nb);
                }
            }
        }
        int end = r.dst * n + n - 1;
        return seen[end] && (mask(end) & (1 << Right));  // ...and the last one towards the flower
    }

    // A random path of touching cells from the left edge (row startRow) to the right edge (row endRow),
    // or an empty list if none was found within the step budget.
    static std::vector<int> findPath(Rng& rng, int n, int startRow, int endRow) {
        std::vector<int> path = {startRow * n};
        std::vector<bool> used(n * n, false);
        used[path[0]] = true;
        int budget = 4000;  // steps forward and back, so building a board can never take long
        return extendPath(rng, n, endRow * n + n - 1, path, used, budget) ? path : std::vector<int>{};
    }

    // Depth-first search with backtracking: try the neighbours of the path's last cell in random order and go on
    // from each one; if every way is blocked, step back. Returns true when the path reaches `goal`.
    static bool extendPath(Rng& rng, int n, int goal, std::vector<int>& path, std::vector<bool>& used, int& budget) {
        int cell = path.back();
        std::vector<int> next;
        for (int d = 0; d < 4; ++d)
            if (neighbour(cell, d, n) >= 0) next.push_back(neighbour(cell, d, n));
        std::shuffle(next.begin(), next.end(), rng.g);
        if (cell == goal) return true;
        for (auto it = next.rbegin(); it != next.rend(); ++it) {
            if (used[*it]) continue;
            if (budget-- <= 0) return false;  // out of steps: give up on this try
            used[*it] = true;
            path.push_back(*it);
            if (extendPath(rng, n, goal, path, used, budget)) return true;
        }
        if (budget-- <= 0) return false;
        used[cell] = false;  // a dead end: step back
        path.pop_back();
        return false;
    }

    // A new board: find a path -> give the path's tiles their openings -> fill the rest with random pipes
    // -> turn every tile until the board is not already solved.
    void build(PipesRun& r) const {
        Rng rng(boardSeed(r.seed, r.boards));
        r.n = r.level <= 3 ? 5 : r.level <= 7 ? 6 : 7;
        int n = r.n;
        // The longest path of 12 random tries, but at most 2/3 of the cells, so there is room for decoy pipes.
        std::vector<int> best;
        for (int attempt = 0; attempt < 12; ++attempt) {
            int s = rng.range(0, n - 1);
            int e = rng.range(0, n - 1);
            std::vector<int> path = findPath(rng, n, s, e);
            if (path.size() > best.size() && static_cast<int>(path.size()) <= n * n * 2 / 3) {
                best = path;
                r.src = s;
                r.dst = e;
            }
        }
        if (best.empty()) {  // a straight line; only if all 12 tries failed, which never happens in practice
            r.src = r.dst = n / 2;
            for (int c = 0; c < n; ++c) best.push_back(r.src * n + c);
        }
        r.base.assign(n * n, 0);
        auto dirTo = [&](int a, int b) {  // the opening bit in cell a that faces its neighbour b
            for (int d = 0; d < 4; ++d)
                if (neighbour(a, d, n) == b) return 1 << d;
            return 0;
        };
        for (size_t k = 0; k < best.size(); ++k) {
            int c = best[k];
            int m = 0;
            m |= k == 0 ? 1 << Left : dirTo(c, best[k - 1]);                 // the first tile opens to the tap
            m |= k + 1 == best.size() ? 1 << Right : dirTo(c, best[k + 1]);  // the last tile opens to the flower
            r.base[c] = m;
        }
        // Straight pipes (5, 10) and corners (3, 6, 12, 9) are the most common; a few T-pieces (7, 14, 13, 11).
        const std::vector<int> fillers = {5, 10, 3, 6, 12, 9, 3, 6, 7, 14, 13, 11};
        for (int c = 0; c < n * n; ++c)
            if (r.base[c] == 0) r.base[c] = rng.pick(fillers);
        r.turns.assign(n * n, 0);
        std::vector<int> filled;
        do {
            for (int c = 0; c < n * n; ++c) r.turns[c] = rng.range(0, 3);
            filled.clear();
        } while (flow(r, filled));
    }

    // The board as the phone draws it: each tile's openings after turning, and which tiles are wet.
    std::string boardJson(PipesRun& r) const {
        std::vector<int> masks(r.n * r.n), filled;
        for (int i = 0; i < r.n * r.n; ++i) masks[i] = rotate(r.base[i], r.turns[i]);
        flow(r, filled);
        return Json().add("n", r.n).add("src", r.src).add("dst", r.dst).raw("masks", intList(masks))
                     .raw("filled", intList(filled)).add("boards", r.boards).add("raw", r.raw).str();
    }
};

}  // namespace

std::unique_ptr<Game> makeSlidingPuzzle() { return std::make_unique<SlidingPuzzle>(); }
std::unique_ptr<Game> makeWaterPipes() { return std::make_unique<WaterPipes>(); }
