// games_speed.cpp — Speed & Attention: Tap the Star, Cloudy Flock.
#include <algorithm>
#include <chrono>
#include <cstdlib>
#include <set>

#include "games.hpp"
#include "json.hpp"

namespace {

// ============================================================== Tap the Star
// Stars pop up in holes and vanish fast. Tap GOLD stars (+1). Never tap RED stars (−1).
// Later in the round they appear faster, live shorter, and sometimes two at once.
struct Spawn {
    int id, t, cell, life;
    char kind;  // 'g' gold, 'r' red
};

struct StarsRun : Run {
    int grid = 3;
    std::vector<Spawn> spawns;
    std::set<int> tapped;
    int gold = 0;
};

class TapTheStar : public Game {
public:
    std::string id() const override { return "stars"; }
    std::string name() const override { return "Tap the Star"; }
    std::string area() const override { return "Speed & Attention"; }
    std::string rules() const override { return "Tap every GOLD star before it hides. Never tap a RED star!"; }
    int seconds() const override { return 40; }
    double par(int) const override { return 30; }  // finalRaw() scales each run to its own gold stars

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<StarsRun>();
        r->level = level;
        r->grid = level >= 5 ? 4 : 3;
        Rng rng(seed);
        int t = 900, id = 0;
        int end = seconds() * 1000 - 600;
        std::vector<int> busyUntil(r->grid * r->grid, 0);
        while (t < end) {
            double progress = static_cast<double>(t) / end;  // 0 at the start, 1 at the end
            // A gentle speed-up (3 Dec class feedback: the old one was too fast at the end for most players).
            int gap = static_cast<int>(900 - 260 * progress) - level * 15;
            int life = static_cast<int>(1500 - 330 * progress) - level * 25;
            int burst = (level >= 6 && rng.chance(static_cast<int>(8 + 17 * progress))) ? 2 : 1;
            for (int b = 0; b < burst; ++b) {
                int cell = -1;
                for (int tries = 0; tries < 20 && cell < 0; ++tries) {
                    int c = rng.range(0, r->grid * r->grid - 1);
                    if (busyUntil[c] <= t) cell = c;
                }
                if (cell < 0) continue;
                char kind = (level >= 2 && rng.chance(22)) ? 'r' : 'g';
                busyUntil[cell] = t + life + 150;
                r->spawns.push_back({id++, t, cell, life, kind});
                if (kind == 'g') r->gold++;
            }
            t += std::max(450, gap);
        }
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<StarsRun&>(run);
        std::string s = "[";
        for (size_t i = 0; i < r.spawns.size(); ++i) {
            const Spawn& x = r.spawns[i];
            s += (i ? "," : "") + std::string("{\"id\":") + std::to_string(x.id) + ",\"t\":" + std::to_string(x.t) +
                 ",\"cell\":" + std::to_string(x.cell) + ",\"life\":" + std::to_string(x.life) + ",\"k\":\"" +
                 x.kind + "\"}";
        }
        return "{\"grid\":" + std::to_string(r.grid) + ",\"spawns\":" + s + "],\"raw\":" + std::to_string(r.raw) + "}";
    }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<StarsRun&>(run);
        if (get(p, "a") != "tap") return "{\"error\":\"bad_action\"}";
        auto v = parseInts(get(p, "v"));  // spawn id, ms since the phone started the round
        if (v.size() < 2 || v[0] < 0 || v[0] >= static_cast<int>(r.spawns.size()) || r.tapped.count(v[0]))
            return "{\"error\":\"bad_tap\"}";
        // The phone says when it tapped (v[1]); the server's own clock must agree to within 2 s.
        // Without this, a script could "tap" every gold star at once with made-up times.
        long long serverMs = std::chrono::duration_cast<std::chrono::milliseconds>(
                                 std::chrono::steady_clock::now() - r.started).count();
        if (std::llabs(v[1] - serverMs) > 2000) return "{\"error\":\"bad_time\"}";
        const Spawn& x = r.spawns[v[0]];
        if (v[1] < x.t - 150 || v[1] > x.t + x.life + 400) return "{\"error\":\"too_late\"}";
        r.tapped.insert(x.id);
        bool good = x.kind == 'g';
        r.raw += good ? 1 : -1;
        return "{\"ok\":true,\"good\":" + jbool(good) + ",\"raw\":" + std::to_string(r.raw) + "}";
    }

    double finalRaw(const Run& run) const override {
        // Scored against this run's own number of gold stars: catching 85% of them = par.
        const auto& r = static_cast<const StarsRun&>(run);
        return std::max(0.0, r.raw) * 30.0 / std::max(1.0, r.gold * 0.85);
    }
};

// ============================================================== Cloudy Flock
// A flock of Cloudies flies past. Which way is the MIDDLE Cloudy facing?
// The others often face another way to fool you (the "flanker" task, like Lumosity's Lost in Migration).
struct FlockTrial {
    int centre, flank, shape, drift, count;
};

struct FlockRun : Run {
    std::vector<FlockTrial> trials;
    size_t next = 0;
    int streak = 0;
};

class CloudyFlock : public Game {
public:
    std::string id() const override { return "flock"; }
    std::string name() const override { return "Cloudy Flock"; }
    std::string area() const override { return "Speed & Attention"; }
    std::string rules() const override {
        return "Swipe the way the MIDDLE Cloudy is facing. Ignore all the others!";
    }
    int seconds() const override { return 40; }
    double par(int level) const override { return 28 + level * 0.8; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<FlockRun>();
        r->level = level;
        Rng rng(seed);
        for (int i = 0; i < 150; ++i) {
            FlockTrial t;
            t.centre = rng.range(0, 3);
            int roll = rng.range(1, 100);
            t.flank = roll <= 35 ? t.centre : roll <= 75 ? (t.centre + 2) % 4 : (t.centre + 1 + 2 * rng.range(0, 1)) % 4;
            t.shape = rng.range(0, level >= 5 ? 3 : 1);  // 0 line, 1 plus, 2 V, 3 X
            t.drift = rng.range(0, 3);                   // where the flock floats (does not matter!)
            t.count = level >= 6 ? 9 : 5;
            r->trials.push_back(t);
        }
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<FlockRun&>(run);
        std::string s = "[";
        for (size_t i = 0; i < r.trials.size(); ++i) {
            const auto& t = r.trials[i];
            s += (i ? "," : "") + std::string("{\"c\":") + std::to_string(t.centre) + ",\"f\":" +
                 std::to_string(t.flank) + ",\"s\":" + std::to_string(t.shape) + ",\"d\":" + std::to_string(t.drift) +
                 ",\"k\":" + std::to_string(t.count) + "}";
        }
        return "{\"trials\":" + s + "],\"next\":" + std::to_string(r.next) + ",\"raw\":" + std::to_string(r.raw) + "}";
    }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<FlockRun&>(run);
        if (get(p, "a") != "ans") return "{\"error\":\"bad_action\"}";
        auto v = parseInts(get(p, "v"));
        if (v.size() < 2 || v[0] != static_cast<int>(r.next) || r.next >= r.trials.size())
            return "{\"error\":\"out_of_order\"}";
        const auto& t = r.trials[r.next++];
        bool ok = v[1] == t.centre;
        if (ok) {
            r.streak++;
            r.raw += r.streak >= 10 ? 1.5 : 1.0;
        } else {
            r.streak = 0;
        }
        return "{\"ok\":" + jbool(ok) + ",\"want\":" + std::to_string(t.centre) + ",\"raw\":" + std::to_string(r.raw) + "}";
    }
};

}  // namespace

std::unique_ptr<Game> makeTapTheStar() { return std::make_unique<TapTheStar>(); }
std::unique_ptr<Game> makeCloudyFlock() { return std::make_unique<CloudyFlock>(); }
