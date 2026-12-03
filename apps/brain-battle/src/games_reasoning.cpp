// games_reasoning.cpp — Reasoning: Sliding Puzzle, Water Pipes.
#include <algorithm>
#include <queue>

#include "games.hpp"
#include "json.hpp"

namespace {

// ============================================================== Sliding Puzzle
// The classic 8-puzzle. The server scrambles a solved board with random legal moves,
// so every board can be solved. More moves = harder.
struct SlideRun : Run {
    std::vector<int> board;  // 9 cells, 0 = the empty cell
    int solved = 0;
    int moves = 0;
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
    double par(int level) const override { return 30 - level; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<SlideRun>();
        r->seed = seed;
        r->level = level;
        scramble(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return boardJson(static_cast<SlideRun&>(run), false); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<SlideRun&>(run);
        if (get(p, "a") != "move") return "{\"error\":\"bad_action\"}";
        auto v = parseInts(get(p, "v"));
        if (v.empty()) return "{\"error\":\"not_next_to_gap\"}";  // an empty move used to crash the server
        int cell = v[0];
        int gap = static_cast<int>(std::find(r.board.begin(), r.board.end(), 0) - r.board.begin());
        bool next = cell >= 0 && cell < 9 && std::abs(cell / 3 - gap / 3) + std::abs(cell % 3 - gap % 3) == 1;
        if (!next) return "{\"error\":\"not_next_to_gap\"}";
        std::swap(r.board[cell], r.board[gap]);
        r.moves++;
        bool done = isSolved(r.board);
        if (done) {
            r.raw += 10;
            r.solved++;
            scramble(r);
        }
        return boardJson(r, done);
    }

    // Partial credit: tiles already in their place on the unfinished board.
    double finalRaw(const Run& run) const override {
        const auto& r = static_cast<const SlideRun&>(run);
        int inPlace = 0;
        for (int i = 0; i < 8; ++i) inPlace += r.board[i] == i + 1;
        return r.raw + 4.0 * inPlace / 8.0;
    }

private:
    static bool isSolved(const std::vector<int>& b) {
        for (int i = 0; i < 8; ++i)
            if (b[i] != i + 1) return false;
        return true;
    }
    void scramble(SlideRun& r) const {
        Rng rng(r.seed + 7919u * static_cast<uint32_t>(r.solved));
        r.board = {1, 2, 3, 4, 5, 6, 7, 8, 0};
        int gap = 8, last = -1;
        int steps = 10 + 3 * r.level + 4 * r.solved;  // later boards are harder
        for (int s = 0; s < steps || isSolved(r.board); ++s) {
            std::vector<int> options;
            int row = gap / 3, col = gap % 3;
            if (row > 0) options.push_back(gap - 3);
            if (row < 2) options.push_back(gap + 3);
            if (col > 0) options.push_back(gap - 1);
            if (col < 2) options.push_back(gap + 1);
            options.erase(std::remove(options.begin(), options.end(), last), options.end());  // no undo
            int c = rng.pick(options);
            std::swap(r.board[c], r.board[gap]);
            last = gap;
            gap = c;
        }
    }
    std::string boardJson(SlideRun& r, bool solvedNow) const {
        return "{\"board\":" + intList(r.board) + ",\"solved\":" + std::to_string(r.solved) +
               ",\"solvedNow\":" + jbool(solvedNow) + ",\"raw\":" + std::to_string(r.raw) + "}";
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
    int boards = 0;
};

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
    double par(int level) const override { return 32 - level * 1.2; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<PipesRun>();
        r->seed = seed;
        r->level = level;
        build(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return boardJson(static_cast<PipesRun&>(run), false); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<PipesRun&>(run);
        if (get(p, "a") != "rot") return "{\"error\":\"bad_action\"}";
        auto v = parseInts(get(p, "v"));
        if (v.empty()) return "{\"error\":\"bad_tile\"}";  // an empty move used to crash the server
        int i = v[0];
        if (i < 0 || i >= r.n * r.n) return "{\"error\":\"bad_tile\"}";
        r.turns[i] = (r.turns[i] + 1) % 4;
        std::vector<int> filled;
        bool done = flow(r, filled);
        std::string solvedPath;
        if (done) {
            r.raw += 10;
            r.boards++;
            std::string finished = intList(filled);
            build(r);
            return "{\"solvedNow\":true,\"finished\":" + finished + ",\"next\":" + boardJson(r, false) +
                   ",\"raw\":" + std::to_string(r.raw) + "}";
        }
        return boardJson(r, false);
    }

    double finalRaw(const Run& run) const override {
        auto r = static_cast<const PipesRun&>(run);
        std::vector<int> filled;
        flow(r, filled);
        return r.raw + std::min(4.0, filled.size() * 0.4);
    }

private:
    // Water spreads from the tap through every pair of tiles whose openings face each other.
    static bool flow(const PipesRun& r, std::vector<int>& filled) {
        int n = r.n;
        auto mask = [&](int i) { return rotate(r.base[i], r.turns[i]); };
        std::vector<bool> seen(n * n, false);
        std::queue<int> q;
        int start = r.src * n;
        if (mask(start) & 8) {
            q.push(start);
            seen[start] = true;
        }
        const int dr[4] = {-1, 0, 1, 0}, dc[4] = {0, 1, 0, -1};
        while (!q.empty()) {
            int c = q.front();
            q.pop();
            filled.push_back(c);
            for (int d = 0; d < 4; ++d) {
                if (!(mask(c) & (1 << d))) continue;
                int nr = c / n + dr[d], nc = c % n + dc[d];
                if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
                int nb = nr * n + nc;
                if (!seen[nb] && (mask(nb) & (1 << ((d + 2) % 4)))) {
                    seen[nb] = true;
                    q.push(nb);
                }
            }
        }
        int end = r.dst * n + n - 1;
        return seen[end] && (mask(end) & 2);
    }

    void build(PipesRun& r) const {
        Rng rng(r.seed + 104729u * static_cast<uint32_t>(r.boards));
        r.n = r.level <= 3 ? 5 : r.level <= 7 ? 6 : 7;
        int n = r.n;
        std::vector<int> best;
        // Random walk with backtracking from the left side to the right side; keep the longest of a few tries.
        for (int attempt = 0; attempt < 12; ++attempt) {
            int s = rng.range(0, n - 1), e = rng.range(0, n - 1);
            std::vector<int> path = {s * n};
            std::vector<bool> used(n * n, false);
            used[s * n] = true;
            std::vector<std::vector<int>> choices(1);
            auto options = [&](int c) {
                std::vector<int> o;
                int row = c / n, col = c % n;
                if (row > 0) o.push_back(c - n);
                if (row < n - 1) o.push_back(c + n);
                if (col > 0) o.push_back(c - 1);
                if (col < n - 1) o.push_back(c + 1);
                std::shuffle(o.begin(), o.end(), rng.g);
                return o;
            };
            choices[0] = options(path[0]);
            int guard = 0;
            while (!path.empty() && path.back() != e * n + n - 1 && guard++ < 4000) {
                auto& opts = choices.back();
                int nextCell = -1;
                while (!opts.empty()) {
                    int c = opts.back();
                    opts.pop_back();
                    if (!used[c]) { nextCell = c; break; }
                }
                if (nextCell < 0) {
                    used[path.back()] = false;
                    path.pop_back();
                    choices.pop_back();
                    continue;
                }
                used[nextCell] = true;
                path.push_back(nextCell);
                choices.push_back(options(nextCell));
            }
            if (path.empty() || path.back() != e * n + n - 1) continue;
            if (path.size() > best.size() && static_cast<int>(path.size()) <= n * n * 2 / 3) {
                best = path;
                r.src = s;
                r.dst = e;
            }
        }
        if (best.empty()) {  // straight line, never really used
            r.src = r.dst = n / 2;
            for (int c = 0; c < n; ++c) best.push_back(r.src * n + c);
        }
        r.base.assign(n * n, 0);
        auto dirTo = [&](int a, int b) { return b == a - n ? 1 : b == a + 1 ? 2 : b == a + n ? 4 : 8; };
        for (size_t k = 0; k < best.size(); ++k) {
            int c = best[k];
            int m = 0;
            m |= k == 0 ? 8 : dirTo(c, best[k - 1]);
            m |= k + 1 == best.size() ? 2 : dirTo(c, best[k + 1]);
            r.base[c] = m;
        }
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

    std::string boardJson(PipesRun& r, bool) const {
        std::vector<int> masks(r.n * r.n), filled;
        for (int i = 0; i < r.n * r.n; ++i) masks[i] = rotate(r.base[i], r.turns[i]);
        flow(r, filled);
        return "{\"n\":" + std::to_string(r.n) + ",\"src\":" + std::to_string(r.src) + ",\"dst\":" +
               std::to_string(r.dst) + ",\"masks\":" + intList(masks) + ",\"filled\":" + intList(filled) +
               ",\"boards\":" + std::to_string(r.boards) + ",\"raw\":" + std::to_string(r.raw) + "}";
    }
};

}  // namespace

std::unique_ptr<Game> makeSlidingPuzzle() { return std::make_unique<SlidingPuzzle>(); }
std::unique_ptr<Game> makeWaterPipes() { return std::make_unique<WaterPipes>(); }
