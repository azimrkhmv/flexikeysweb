// games_flex.cpp — Flexibility: Ebb and Flow, Mirror Maze.
#include <algorithm>
#include <queue>
#include <sstream>

#include "games.hpp"
#include "json.hpp"

namespace {

// Directions used by both games: 0 = up, 1 = right, 2 = down, 3 = left.

// ============================================================== Ebb and Flow
// Leaves drift across a pond. YELLOW leaves: answer the way they MOVE.
// GREEN leaves: answer the way they POINT. The colour can change on any trial.
struct Trial {
    char colour;  // 'y' or 'g'
    int move;     // where the leaves move
    int point;    // where the leaves point
    int count;    // how many leaves
};

struct EbbRun : Run {
    std::vector<Trial> trials;
    size_t next = 0;
    int right = 0, wrong = 0, streak = 0;
};

class EbbAndFlow : public Game {
public:
    std::string id() const override { return "ebb"; }
    std::string name() const override { return "Ebb and Flow"; }
    std::string area() const override { return "Flexibility"; }
    std::string rules() const override {
        return "YELLOW leaves: swipe the way they MOVE. GREEN leaves: swipe the way their sharp TIPS point.";
    }
    int seconds() const override { return 45; }
    double par(int level) const override { return 26 + level * 0.8; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<EbbRun>();
        r->level = level;
        Rng rng(seed);
        char colour = 'y';
        for (int i = 0; i < 150; ++i) {
            if (rng.chance(50)) colour = colour == 'y' ? 'g' : 'y';  // a switch on about half the trials
            Trial t{colour, rng.range(0, 3), 0, rng.range(1, std::min(6, 2 + level / 2))};
            t.point = rng.chance(78) ? (t.move + rng.range(1, 3)) % 4 : t.move;  // usually they disagree
            r->trials.push_back(t);
        }
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<EbbRun&>(run);
        std::string s = "[";
        for (size_t i = 0; i < r.trials.size(); ++i) {
            const Trial& t = r.trials[i];
            s += (i ? "," : "") + std::string("{\"c\":\"") + t.colour + "\",\"m\":" + std::to_string(t.move) +
                 ",\"p\":" + std::to_string(t.point) + ",\"k\":" + std::to_string(t.count) + "}";
        }
        // Faster leaves at higher levels.
        int speed = 60 + r.level * 12;
        return "{\"trials\":" + s + "],\"speed\":" + std::to_string(speed) + ",\"next\":" +
               std::to_string(r.next) + ",\"raw\":" + std::to_string(r.raw) + "}";
    }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<EbbRun&>(run);
        if (get(p, "a") != "ans") return "{\"error\":\"bad_action\"}";
        auto v = parseInts(get(p, "v"));  // trial index, direction
        if (v.size() < 2 || v[0] != static_cast<int>(r.next) || r.next >= r.trials.size())
            return "{\"error\":\"out_of_order\"}";
        const Trial& t = r.trials[r.next++];
        int want = t.colour == 'y' ? t.move : t.point;
        bool ok = v[1] == want;
        if (ok) {
            r.right++;
            r.streak++;
            r.raw += r.streak >= 10 ? 1.5 : 1.0;  // a long streak is worth more
        } else {
            r.wrong++;
            r.streak = 0;
        }
        return "{\"ok\":" + jbool(ok) + ",\"want\":" + std::to_string(want) + ",\"raw\":" + std::to_string(r.raw) + "}";
    }
};

// ============================================================== Mirror Maze
// Lead Cloudy to the star. Every few seconds Cloudy turns pink: then every control is
// MIRRORED (up is down, left is right) until Cloudy turns blue again.
// The phone moves Cloudy itself (no lag), then sends the whole path; the server checks it.
struct MazeRun : Run {
    int n = 7;
    std::vector<int> open;      // per cell: bit 1 up, 2 right, 4 down, 8 left
    std::vector<int> flips;     // ms after the round start when the controls flip
    std::vector<int> dist;      // steps from each cell to the goal
    int mazes = 0;
    double progress = 0;        // 0..1 on the current maze
};

class MirrorMaze : public Game {
public:
    std::string id() const override { return "maze"; }
    std::string name() const override { return "Mirror Maze"; }
    std::string area() const override { return "Flexibility"; }
    std::string rules() const override {
        return "Guide Cloudy to the star. When Cloudy turns PINK, your controls are MIRRORED.";
    }
    int seconds() const override { return 60; }
    double par(int level) const override { return 30 - level; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<MazeRun>();
        r->seed = seed;
        r->level = level;
        Rng rng(seed ^ 0x9E3779B9u);
        int t = 0, gap = std::max(3500, 8000 - level * 450);
        while (t < seconds() * 1000) {
            t += gap + rng.range(-1200, 1200);
            r->flips.push_back(t);
        }
        build(*r);
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<MazeRun&>(run);
        return "{\"flips\":" + intList(r.flips) + ",\"maze\":" + mazeJson(r) + "}";
    }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<MazeRun&>(run);
        std::string a = get(p, "a");
        if (a != "done" && a != "prog") return "{\"error\":\"bad_action\"}";
        int cell = walk(r, get(p, "v"));
        if (cell < 0) return "{\"error\":\"walked_through_a_wall\"}";
        int goal = r.n * r.n - 1;
        if (a == "prog" || cell != goal) {
            r.progress = 1.0 - static_cast<double>(r.dist[cell]) / std::max(1, r.dist[0]);
            return "{\"ok\":true,\"progress\":" + std::to_string(r.progress) + "}";
        }
        r.raw += 10;
        r.mazes++;
        r.progress = 0;
        build(r);
        return "{\"ok\":true,\"solvedNow\":true,\"raw\":" + std::to_string(r.raw) + ",\"maze\":" + mazeJson(r) + "}";
    }

    double finalRaw(const Run& run) const override {
        const auto& r = static_cast<const MazeRun&>(run);
        return r.raw + 8.0 * r.progress;
    }

private:
    // Follows a path like "RRDDLU" from the start cell. Returns the last cell, or -1 if it went through a wall.
    static int walk(const MazeRun& r, const std::string& path) {
        int c = 0;
        for (char m : path) {
            int bit = m == 'U' ? 1 : m == 'R' ? 2 : m == 'D' ? 4 : m == 'L' ? 8 : 0;
            if (!bit || !(r.open[c] & bit)) return -1;
            c += m == 'U' ? -r.n : m == 'R' ? 1 : m == 'D' ? r.n : -1;
        }
        return c;
    }

    // A "perfect" maze: depth-first search that knocks down walls (exactly one route between any two cells).
    void build(MazeRun& r) const {
        Rng rng(r.seed + 15485863u * static_cast<uint32_t>(r.mazes));
        r.n = std::min(13, (r.level <= 3 ? 7 : r.level <= 7 ? 9 : 11) + 2 * (r.mazes / 2));
        int n = r.n;
        r.open.assign(n * n, 0);
        std::vector<bool> seen(n * n, false);
        std::vector<int> stack = {0};
        seen[0] = true;
        while (!stack.empty()) {
            int c = stack.back();
            std::vector<int> dirs;
            if (c / n > 0 && !seen[c - n]) dirs.push_back(0);
            if (c % n < n - 1 && !seen[c + 1]) dirs.push_back(1);
            if (c / n < n - 1 && !seen[c + n]) dirs.push_back(2);
            if (c % n > 0 && !seen[c - 1]) dirs.push_back(3);
            if (dirs.empty()) {
                stack.pop_back();
                continue;
            }
            int d = rng.pick(dirs);
            int nb = d == 0 ? c - n : d == 1 ? c + 1 : d == 2 ? c + n : c - 1;
            r.open[c] |= 1 << d;
            r.open[nb] |= 1 << ((d + 2) % 4);
            seen[nb] = true;
            stack.push_back(nb);
        }
        // Distance from every cell to the goal, for the progress bar and partial credit.
        r.dist.assign(n * n, -1);
        std::queue<int> q;
        q.push(n * n - 1);
        r.dist[n * n - 1] = 0;
        while (!q.empty()) {
            int c = q.front();
            q.pop();
            const int step[4] = {-n, 1, n, -1};
            for (int d = 0; d < 4; ++d)
                if ((r.open[c] & (1 << d)) && r.dist[c + step[d]] < 0) {
                    r.dist[c + step[d]] = r.dist[c] + 1;
                    q.push(c + step[d]);
                }
        }
    }
    std::string mazeJson(MazeRun& r) const {
        return "{\"n\":" + std::to_string(r.n) + ",\"open\":" + intList(r.open) + ",\"mazes\":" +
               std::to_string(r.mazes) + "}";
    }
};

}  // namespace

std::unique_ptr<Game> makeEbbAndFlow() { return std::make_unique<EbbAndFlow>(); }
std::unique_ptr<Game> makeMirrorMaze() { return std::make_unique<MirrorMaze>(); }
