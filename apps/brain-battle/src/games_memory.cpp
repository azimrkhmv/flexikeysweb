// games_memory.cpp — Memory: In Order, Card Pairs. Also small helpers used by every game file.
#include <algorithm>
#include <sstream>

#include "games.hpp"
#include "json.hpp"

std::string intList(const std::vector<int>& v) {
    std::string s = "[";
    for (size_t i = 0; i < v.size(); ++i) s += (i ? "," : "") + std::to_string(v[i]);
    return s + "]";
}

std::vector<int> parseInts(const std::string& s) {
    std::vector<int> out;
    std::stringstream ss(s);
    std::string part;
    while (std::getline(ss, part, ',')) {
        try {
            out.push_back(std::stoi(part));
        } catch (...) {
            out.push_back(-1);
        }
    }
    return out;
}

int firstInt(const std::string& s) {
    std::vector<int> v = parseInts(s);
    return v.empty() ? -1 : v[0];
}

std::string get(const Params& p, const std::string& key) {
    auto it = p.find(key);
    return it == p.end() ? "" : it->second;
}

namespace {

// ============================================================== In Order
// Cells on a grid light up one by one. Tap them in the same order —
// or BACKWARDS when the round says so. Each success makes the next one longer.
struct OrderRun : Run {
    Rng rng{0};
    int size = 4;           // grid is size x size
    int length = 3;         // how many cells light up
    std::vector<int> seq;
    bool reverse = false;
    int trial = 0;
};

class InOrder : public Game {
public:
    std::string id() const override { return "order"; }
    std::string name() const override { return "In Order"; }
    std::string area() const override { return "Memory"; }
    std::string rules() const override {
        return "Watch the tiles light up, then tap them in the same order. Red banner = tap them BACKWARDS!";
    }
    int seconds() const override { return 60; }
    double par(int level) const override { return 36 + level; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<OrderRun>();
        r->rng = Rng(seed);
        r->level = level;
        r->size = level >= 6 ? 5 : 4;
        r->length = 3 + level / 3;
        nextTrial(*r);
        return r;
    }

    std::string startJson(Run& run) const override { return trialJson(static_cast<OrderRun&>(run)); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<OrderRun&>(run);
        if (get(p, "a") != "answer") return "{\"error\":\"bad_action\"}";
        std::vector<int> want = r.seq;
        if (r.reverse) std::reverse(want.begin(), want.end());
        bool ok = parseInts(get(p, "v")) == want;
        if (ok) {
            r.raw += r.length;
            r.length = std::min(r.length + 1, r.size * r.size - 2);
        } else {
            r.length = std::max(3, r.length - 1);
        }
        std::string expected = intList(want);
        nextTrial(r);
        return "{\"ok\":" + jbool(ok) + ",\"expected\":" + expected + ",\"raw\":" + std::to_string(r.raw) +
               ",\"next\":" + trialJson(r) + "}";
    }

private:
    void nextTrial(OrderRun& r) const {
        r.seq.clear();
        int cells = r.size * r.size;
        while (static_cast<int>(r.seq.size()) < r.length) {
            int c = r.rng.range(0, cells - 1);
            if (std::find(r.seq.begin(), r.seq.end(), c) == r.seq.end()) r.seq.push_back(c);  // each cell once
        }
        r.reverse = r.level >= 4 && r.trial > 0 && r.rng.chance(40);
        r.trial++;
    }
    std::string trialJson(OrderRun& r) const {
        int showMs = std::max(330, 650 - r.level * 30);
        return "{\"size\":" + std::to_string(r.size) + ",\"seq\":" + intList(r.seq) + ",\"reverse\":" +
               jbool(r.reverse) + ",\"showMs\":" + std::to_string(showMs) + "}";
    }
};

// ============================================================== Card Pairs
// Classic memory cards, but the faces on one board all come from one family
// (all fruit, all animals...) so they look alike. Clear a board and a new one appears (3×4 first, then 4×4).
// The server keeps the faces secret: the phone only learns a face when it flips that card.
struct PairsRun : Run {
    std::vector<std::string> faces;
    std::vector<bool> done;
    int open = -1;     // the first card of a try, or -1
    int board = 0;
    int cols = 4;
};

class CardPairs : public Game {
public:
    std::string id() const override { return "pairs"; }
    std::string name() const override { return "Card Pairs"; }
    std::string area() const override { return "Memory"; }
    std::string rules() const override {
        return "Flip two cards at a time and find the matching pairs. Clear the board and a new one appears.";
    }
    int seconds() const override { return 60; }
    double par(int level) const override { return 14 - level * 0.3; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<PairsRun>();
        r->seed = seed;
        r->level = level;
        deal(*r);
        return r;
    }

    std::string startJson(Run& run) const override { return boardJson(static_cast<PairsRun&>(run)); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<PairsRun&>(run);
        if (get(p, "a") != "flip") return "{\"error\":\"bad_action\"}";
        int i = firstInt(get(p, "v"));  // an empty "v" must not crash the server
        if (i < 0 || i >= static_cast<int>(r.faces.size()) || r.done[i] || i == r.open)
            return "{\"error\":\"bad_card\"}";
        if (r.open < 0) {
            r.open = i;
            return "{\"i\":" + std::to_string(i) + ",\"face\":" + jstr(r.faces[i]) + "}";
        }
        int j = r.open;
        r.open = -1;
        bool match = r.faces[i] == r.faces[j];
        std::string out = "{\"i\":" + std::to_string(i) + ",\"face\":" + jstr(r.faces[i]) +
                          ",\"j\":" + std::to_string(j) + ",\"match\":" + jbool(match);
        if (match) {
            r.done[i] = r.done[j] = true;
            r.raw += 1;
            if (std::all_of(r.done.begin(), r.done.end(), [](bool b) { return b; })) {
                r.board++;
                deal(r);
                out += ",\"newBoard\":" + boardJson(r);
            }
        }
        return out + ",\"raw\":" + std::to_string(r.raw) + "}";
    }

private:
    void deal(PairsRun& r) const {
        static const std::vector<std::vector<std::string>> families = {
            {"🍎", "🍌", "🍇", "🍓", "🍒", "🍑", "🍍", "🥝", "🍋", "🍉", "🍐", "🥭", "🍊", "🥥"},
            {"🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸"},
            {"⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏉", "🎱", "🏓", "🏸", "🥊", "🎳", "🥏", "🎯"},
            {"🚗", "🚕", "🚙", "🚌", "🚑", "🚒", "🚓", "🚚", "🚜", "🚲", "🛵", "🚂", "🚀", "🚁"},
        };
        Rng rng(r.seed + 1000u * static_cast<uint32_t>(r.board));
        // Small, fast boards keep the round in "flow" (3 Dec feedback): a 3×4 warm-up board (6 pairs),
        // then 4×4 boards (8 pairs) from then on. A strong class (level 7+) starts at 4×4. Never bigger.
        int pairs = (r.board == 0 && r.level <= 6) ? 6 : 8;
        r.cols = pairs == 6 ? 3 : 4;
        std::vector<std::string> fam = families[rng.range(0, 3)];
        std::shuffle(fam.begin(), fam.end(), rng.g);
        r.faces.clear();
        for (int k = 0; k < pairs; ++k) {
            r.faces.push_back(fam[k]);
            r.faces.push_back(fam[k]);
        }
        std::shuffle(r.faces.begin(), r.faces.end(), rng.g);
        r.done.assign(r.faces.size(), false);
        r.open = -1;
    }
    // Cards already matched are sent face up, so a phone that reloads the page sees the same board.
    std::string boardJson(PairsRun& r) const {
        std::string done = "{";
        for (size_t i = 0; i < r.faces.size(); ++i)
            if (r.done[i]) done += (done.size() > 1 ? "," : "") + jstr(std::to_string(i)) + ":" + jstr(r.faces[i]);
        return "{\"n\":" + std::to_string(r.faces.size()) + ",\"cols\":" + std::to_string(r.cols) +
               ",\"board\":" + std::to_string(r.board + 1) + ",\"done\":" + done + "}}";
    }
};

}  // namespace

std::unique_ptr<Game> makeInOrder() { return std::make_unique<InOrder>(); }
std::unique_ptr<Game> makeCardPairs() { return std::make_unique<CardPairs>(); }
