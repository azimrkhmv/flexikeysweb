// games_flex.cpp — Flexibility: Ebb and Flow and Mirror Maze.
// Both test "cognitive flexibility": switching rules quickly (move vs point; normal vs mirrored controls).
// Directions in both games are Dir from games.hpp: 0 = up, 1 = right, 2 = down, 3 = left.
#include <algorithm>
#include <queue>

#include "games.hpp"

namespace {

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
    std::vector<Trial> trials;  // all trials are made at the start and sent at once, so the phone never waits
    size_t next = 0;            // the trial the player must answer next
    int streak = 0;             // right answers in a row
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
    double par(int level) const override { return 26 + level * 0.8; }  // raw = right answers (+ streak bonus)

    // 150 trials, more than anyone can answer in 45 seconds. More leaves at higher levels.
    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<EbbRun>();
        r->level = level;
        Rng rng(seed);
        char colour = 'y';
        for (int i = 0; i < 150; ++i) {
            if (rng.chance(50)) colour = colour == 'y' ? 'g' : 'y';  // a switch on about half the trials
            Trial t{colour, rng.range(0, 3), 0, rng.range(1, std::min(6, 2 + level / 2))};
            t.point = rng.chance(78) ? (t.move + rng.range(1, 3)) % 4 : t.move;  // 78%: point and move disagree
            r->trials.push_back(t);
        }
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<EbbRun&>(run);
        std::vector<std::string> trials;
        for (const Trial& t : r.trials)
            trials.push_back(Json().add("c", t.colour).add("m", t.move).add("p", t.point).add("k", t.count).str());
        int speed = 60 + r.level * 12;  // faster leaves at higher levels
        return Json().raw("trials", jarr(trials)).add("speed", speed).add("next", r.next).add("raw", r.raw).str();
    }

    // One swipe: "trial number, direction". Trials must be answered in order, so a script can't skip the hard ones.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<EbbRun&>(run);
        if (get(p, "a") != "ans") return errorJson("bad_action");
        auto v = parseInts(get(p, "v"));  // trial index, direction
        if (v.size() < 2 || v[0] != static_cast<int>(r.next) || r.next >= r.trials.size())
            return errorJson("out_of_order");
        const Trial& t = r.trials[r.next++];
        int want = t.colour == 'y' ? t.move : t.point;
        bool ok = v[1] == want;
        if (ok) {
            r.streak++;
            r.raw += r.streak >= 10 ? 1.5 : 1.0;  // streak bonus: from the 10th right answer in a row, each is worth 1.5
        } else {
            r.streak = 0;
        }
        return Json().add("ok", ok).add("want", want).add("raw", r.raw).str();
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
    int mazes = 0;              // mazes solved so far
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
    double par(int level) const override { return 30 - level; }  // 10 raw per maze: about 2-3 mazes

    // The flip times for the whole round, then the first maze.
    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<MazeRun>();
        r->seed = seed;
        r->level = level;
        Rng rng(seed ^ SEED_MIX);  // flip times use their own seed, so they do not change the mazes
        int t = 0, gap = std::max(3500, 8000 - level * 450);  // a flip about every 7.5 s at level 1, never more often than every 3.5 s
        while (t < seconds() * 1000) {
            t += gap + rng.range(-1200, 1200);
            r->flips.push_back(t);
        }
        build(*r);
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<MazeRun&>(run);
        return Json().raw("flips", intList(r.flips)).raw("maze", mazeJson(r)).str();
    }

    // "prog": the path so far, for the progress bar. "done": the whole path; if it ends at the star, a new maze.
    // Either way the server walks the path itself, so nobody can walk through walls.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<MazeRun&>(run);
        std::string a = get(p, "a");
        if (a != "done" && a != "prog") return errorJson("bad_action");
        int cell = walk(r, get(p, "v"));
        if (cell < 0) return errorJson("walked_through_a_wall");
        int goal = r.n * r.n - 1;
        if (a == "prog" || cell != goal) {
            r.progress = 1.0 - static_cast<double>(r.dist[cell]) / std::max(1, r.dist[0]);
            return Json().add("ok", true).add("progress", r.progress).str();
        }
        r.raw += 10;
        r.mazes++;
        r.progress = 0;
        build(r);
        return Json().add("ok", true).add("solvedNow", true).add("raw", r.raw).raw("maze", mazeJson(r)).str();
    }

    // Partial credit: up to 8 for how close Cloudy got on the unfinished maze.
    double finalRaw(const Run& run) const override {
        const auto& r = static_cast<const MazeRun&>(run);
        return r.raw + 8.0 * r.progress;
    }

private:
    // Follows a path like "RRDDLU" from the start cell. Returns the last cell, or -1 if it went through a wall.
    static int walk(const MazeRun& r, const std::string& path) {
        int c = 0;
        for (char m : path) {
            size_t d = std::string("URDL").find(m);  // the letters in Dir order: Up, Right, Down, Left
            if (d == std::string::npos || !(r.open[c] & (1 << d))) return -1;
            c = neighbour(c, static_cast<int>(d), r.n);  // an opening never leads off the board
        }
        return c;
    }

    // A "perfect" maze: depth-first search that knocks down walls (exactly one route between any two cells).
    // Start at the top-left corner, the star is in the bottom-right corner.
    void build(MazeRun& r) const {
        Rng rng(boardSeed(r.seed, r.mazes));
        r.n = std::min(13, (r.level <= 3 ? 7 : r.level <= 7 ? 9 : 11) + 2 * (r.mazes / 2));  // bigger every 2 mazes
        int n = r.n;
        r.open.assign(n * n, 0);
        std::vector<bool> seen(n * n, false);
        std::vector<int> stack = {0};
        seen[0] = true;
        while (!stack.empty()) {
            int c = stack.back();
            std::vector<int> dirs;  // the ways to a cell we have not visited yet
            for (int d = 0; d < 4; ++d) {
                int nb = neighbour(c, d, n);
                if (nb >= 0 && !seen[nb]) dirs.push_back(d);
            }
            if (dirs.empty()) {  // a dead end: step back
                stack.pop_back();
                continue;
            }
            int d = rng.pick(dirs);
            int nb = neighbour(c, d, n);
            r.open[c] |= 1 << d;  // knock down the wall on both sides
            r.open[nb] |= 1 << opposite(d);
            seen[nb] = true;
            stack.push_back(nb);
        }
        // Distance from every cell to the goal (breadth-first search from the goal), for the progress bar and partial credit.
        r.dist.assign(n * n, -1);
        std::queue<int> q;
        q.push(n * n - 1);
        r.dist[n * n - 1] = 0;
        while (!q.empty()) {
            int c = q.front();
            q.pop();
            for (int d = 0; d < 4; ++d) {
                int nb = neighbour(c, d, n);
                if ((r.open[c] & (1 << d)) && r.dist[nb] < 0) {
                    r.dist[nb] = r.dist[c] + 1;
                    q.push(nb);
                }
            }
        }
    }
    // The maze as the phone draws it: its size and the openings of every cell.
    std::string mazeJson(MazeRun& r) const {
        return Json().add("n", r.n).raw("open", intList(r.open)).add("mazes", r.mazes).str();
    }
};

}  // namespace

std::unique_ptr<Game> makeEbbAndFlow() { return std::make_unique<EbbAndFlow>(); }
std::unique_ptr<Game> makeMirrorMaze() { return std::make_unique<MirrorMaze>(); }
