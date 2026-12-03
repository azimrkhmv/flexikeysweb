// games_math.cpp — Math: Quick Calc, SAT Sprint.
#include <algorithm>
#include <cmath>
#include <set>

#include "games.hpp"
#include "json.hpp"

namespace {

// Four answer choices: the right one plus three different wrong ones, in random places.
struct Choice {
    std::vector<std::string> options;
    int correct = 0;
};

Choice makeChoice(Rng& rng, long long right, std::vector<long long> wrong) {
    std::set<long long> used = {right};
    std::vector<long long> picked;
    for (long long w : wrong)
        if (picked.size() < 3 && used.insert(w).second) picked.push_back(w);
    while (picked.size() < 3) {
        long long w = right + rng.range(-9, 9);
        if (used.insert(w).second) picked.push_back(w);
    }
    std::vector<long long> all = {right, picked[0], picked[1], picked[2]};
    std::shuffle(all.begin(), all.end(), rng.g);
    Choice c;
    for (int i = 0; i < 4; ++i) {
        c.options.push_back(std::to_string(all[i]));
        if (all[i] == right) c.correct = i;
    }
    return c;
}

// ============================================================== Quick Calc
// As many sums as you can in 60 seconds. They get harder every 5 questions:
// one-digit + and −, then times tables, then two-digit + and −, then two steps and percents, then squares and equations.
struct CalcRun : Run {
    std::string text;
    long long answer = 0;
    int k = 0, tier = 0, right = 0;
};

class QuickCalc : public Game {
public:
    std::string id() const override { return "calc"; }
    std::string name() const override { return "Quick Calc"; }
    std::string area() const override { return "Math"; }
    std::string rules() const override {
        return "Solve as many as you can in 60 seconds. It starts easy and gets harder. Type the answer, press Enter (or ✓).";
    }
    int seconds() const override { return 60; }
    double par(int level) const override { return 18 + level * 0.3; }  // about 15 right answers

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<CalcRun>();
        r->seed = seed;
        r->level = level;
        make(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return qJson(static_cast<CalcRun&>(run)); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<CalcRun&>(run);
        if (get(p, "a") != "ans") return "{\"error\":\"bad_action\"}";
        long long given;
        try {
            given = std::stoll(get(p, "v"));
        } catch (...) {
            return "{\"error\":\"not_a_number\"}";
        }
        bool ok = given == r.answer;
        long long was = r.answer;
        if (ok) {
            r.raw += 1 + 0.25 * r.tier;
            r.right++;
        }
        r.k++;
        make(r);
        return "{\"ok\":" + jbool(ok) + ",\"answer\":" + std::to_string(was) + ",\"raw\":" + std::to_string(r.raw) +
               ",\"next\":" + qJson(r) + "}";
    }

private:
    void make(CalcRun& r) const {
        Rng rng(r.seed + 2246822519u * static_cast<uint32_t>(r.k + 1));
        // Every question should take a few seconds, not 10-15 (3 Dec class feedback). The first 5 are always very easy,
        // then it climbs one step every 5 questions; a high class level only makes the climb start a little sooner.
        int steps = r.k < 5 ? 0 : (r.k - 5 + (r.level >= 7 ? 2 : 0)) / 5 + 1;
        r.tier = std::min(4, steps);
        int kind = rng.range(0, 1);
        auto num = [](long long v) { return std::to_string(v); };
        switch (r.tier) {
            case 0: {  // one-digit sums, or a two-digit number ± a one-digit number
                long long a = rng.range(2, 9), b = rng.range(2, 9);
                if (kind) { r.text = num(a) + " + " + num(b); r.answer = a + b; }
                else { long long big = rng.range(11, 30); r.text = num(big) + " − " + num(a); r.answer = big - a; }
                break;
            }
            case 1: {  // times tables up to 9 × 9, and their divisions
                long long a = rng.range(2, 9), b = rng.range(2, 9);
                if (kind) { r.text = num(a) + " × " + num(b); r.answer = a * b; }
                else { r.text = num(a * b) + " ÷ " + num(a); r.answer = b; }
                break;
            }
            case 2: {  // two-digit + and −
                long long a = rng.range(12, 59), b = rng.range(11, 39);
                if (kind) { r.text = num(a) + " + " + num(b); r.answer = a + b; }
                else { if (a < b) std::swap(a, b); r.text = num(a) + " − " + num(b); r.answer = a - b; }
                break;
            }
            case 3: {  // short two-step sums and easy percents
                if (kind) {
                    long long a = rng.range(2, 9), b = rng.range(2, 9), c = rng.range(1, 20);
                    r.text = num(a) + " × " + num(b) + " + " + num(c); r.answer = a * b + c;
                } else {
                    static const std::vector<int> pct = {10, 25, 50};
                    long long p = rng.pick(pct), base = 20LL * rng.range(1, 10);
                    r.text = num(p) + "% of " + num(base); r.answer = p * base / 100;
                }
                break;
            }
            default: {  // the hardest: squares and small equations
                if (kind) {
                    long long n = rng.range(11, 15);
                    r.text = num(n) + "²"; r.answer = n * n;
                } else {
                    long long x = rng.range(2, 9), a = rng.range(2, 5), b = rng.range(1, 20);
                    r.text = num(a) + "x + " + num(b) + " = " + num(a * x + b) + ",  x = ?"; r.answer = x;
                }
            }
        }
    }
    std::string qJson(CalcRun& r) const {
        return "{\"q\":" + jstr(r.text) + ",\"k\":" + std::to_string(r.k + 1) + ",\"tier\":" + std::to_string(r.tier) + "}";
    }
};

// ============================================================== SAT Sprint
// Real SAT Math styles, made fresh each time, plus 1–2 easy calculus derivatives
// (question 3 and question 6). Four answer tiles, just like Kahoot.
struct SatRun : Run {
    std::string text, topic, explain;
    Choice choice;
    int k = 0, right = 0;
};

class SatSprint : public Game {
public:
    std::string id() const override { return "sat"; }
    std::string name() const override { return "SAT Sprint"; }
    std::string area() const override { return "Math"; }
    std::string rules() const override {
        return "SAT Math questions, plus a couple of easy derivatives. Tap the right tile. Fast and right wins.";
    }
    int seconds() const override { return 90; }
    double par(int) const override { return 8; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<SatRun>();
        r->seed = seed;
        r->level = level;
        make(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return qJson(static_cast<SatRun&>(run)); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<SatRun&>(run);
        if (get(p, "a") != "ans") return "{\"error\":\"bad_action\"}";
        auto v = parseInts(get(p, "v"));
        if (v.empty()) return "{\"error\":\"bad_answer\"}";  // an empty move used to crash the server
        int i = v[0];
        bool ok = i == r.choice.correct;
        if (ok) {
            r.raw += 1;
            r.right++;
        }
        std::string out = "{\"ok\":" + jbool(ok) + ",\"correct\":" + std::to_string(r.choice.correct) +
                          ",\"explain\":" + jstr(r.explain);
        r.k++;
        make(r);
        return out + ",\"raw\":" + std::to_string(r.raw) + ",\"next\":" + qJson(r) + "}";
    }

private:
    void make(SatRun& r) const {
        Rng rng(r.seed + 3266489917u * static_cast<uint32_t>(r.k + 1));
        auto s = [](long long v) { return std::to_string(v); };
        auto plus = [&](long long v) { return v >= 0 ? " + " + s(v) : " − " + s(-v); };
        int type;
        if (r.k == 2 || r.k == 5) type = 99;  // the derivative questions
        else type = (r.k * 5 + static_cast<int>(r.seed % 8)) % 8;
        switch (type) {
            case 0: {  // linear equation
                long long x = rng.range(-6, 12), a = rng.range(3, 9), b = rng.range(1, a - 1), c = rng.range(-9, 15);
                long long d = (a - b) * x + c;
                r.topic = "Linear equations";
                r.text = "If " + s(a) + "x" + plus(c) + " = " + s(b) + "x" + plus(d) + ", what is x?";
                r.choice = makeChoice(rng, x, {-x, x + 1, (d - c) / std::max(1LL, a + b)});
                r.explain = "Move the x terms to one side and the numbers to the other: " + s(a - b) + "x = " + s(d - c) + ".";
                break;
            }
            case 1: {  // system
                long long x = rng.range(2, 12), y = rng.range(1, 9);
                r.topic = "Systems";
                r.text = "x + y = " + s(x + y) + " and x − y = " + (x - y < 0 ? "−" + s(y - x) : s(x - y)) + ". What is xy?";
                r.choice = makeChoice(rng, x * y, {x + y, x * x, (x + 1) * (y - 1)});
                r.explain = "Add the equations: 2x = " + s(2 * x) + ", so x = " + s(x) + ", y = " + s(y) + ".";
                break;
            }
            case 2: {  // slope
                long long m = rng.range(-4, 6), x1 = rng.range(-3, 4), y1 = rng.range(-5, 8), dx = rng.range(2, 5);
                if (m == 0) m = 3;
                r.topic = "Lines";
                r.text = "A line passes through (" + s(x1) + ", " + s(y1) + ") and (" + s(x1 + dx) + ", " + s(y1 + m * dx) +
                         "). What is its slope?";
                r.choice = makeChoice(rng, m, {-m, m * dx, m + 1});
                r.explain = "Slope = rise ÷ run = " + s(m * dx) + " ÷ " + s(dx) + " = " + s(m) + ".";
                break;
            }
            case 3: {  // percent up then down
                static const std::vector<int> ups = {10, 20, 25, 50};
                static const std::vector<int> downs = {10, 20, 25, 40};
                long long base, up, down;
                do {
                    base = 20LL * rng.range(2, 15);
                    up = rng.pick(ups);
                    down = rng.pick(downs);
                } while ((base * (100 + up) * (100 - down)) % 10000 != 0);
                long long right = base * (100 + up) * (100 - down) / 10000;
                r.topic = "Percents";
                r.text = "A $" + s(base) + " jacket goes up " + s(up) + "%, then down " + s(down) + "%. New price in $?";
                r.choice = makeChoice(rng, right, {base * (100 + up - down) / 100, base, right + 4});
                r.explain = s(base) + " × " + s(100 + up) + "% × " + s(100 - down) + "% = " + s(right) + ". Percents don't just add.";
                break;
            }
            case 4: {  // quadratic: sum or product of solutions
                long long p = rng.range(-6, 9), q = rng.range(-6, 9);
                if (p == q) q += 2;
                long long b = -(p + q), c = p * q;
                std::string bs = b == 0 ? "" : (b > 0 ? " + " + s(b) : " − " + s(-b)) + "x";
                std::string cs = c >= 0 ? " + " + s(c) : " − " + s(-c);
                bool sum = rng.chance(50);
                r.topic = "Quadratics";
                r.text = "x²" + bs + cs + " = 0. What is the " + std::string(sum ? "sum" : "product") + " of the solutions?";
                r.choice = sum ? makeChoice(rng, p + q, {-(p + q), p * q, p + q + 1})
                               : makeChoice(rng, p * q, {-(p * q), p + q, p * q + 1});
                r.explain = "The solutions are " + s(p) + " and " + s(q) + ".";
                break;
            }
            case 5: {  // composition
                long long a = rng.range(2, 5), b = rng.range(-5, 7), x = rng.range(2, 5);
                r.topic = "Functions";
                r.text = "f(x) = " + s(a) + "x " + (b >= 0 ? "+ " + s(b) : "− " + s(-b)) + " and g(x) = x². What is f(g(" + s(x) + "))?";
                long long right = a * x * x + b;
                r.choice = makeChoice(rng, right, {(a * x + b) * (a * x + b), a * x + b, right + a});
                r.explain = "g(" + s(x) + ") = " + s(x * x) + ", then f(" + s(x * x) + ") = " + s(right) + ".";
                break;
            }
            case 6: {  // exponents
                long long a = rng.range(3, 6), b = rng.range(2, 4);
                long long pa = 1, pb = 1;
                for (int i = 0; i < a; ++i) pa *= 2;
                for (int i = 0; i < b; ++i) pb *= 3;
                r.topic = "Exponents";
                r.text = "If 2ᵃ = " + s(pa) + " and 3ᵇ = " + s(pb) + ", what is a + b?";
                r.choice = makeChoice(rng, a + b, {a * b, a + b + 1, a + b - 1});
                r.explain = "a = " + s(a) + " and b = " + s(b) + ".";
                break;
            }
            case 7: {  // mean
                long long mean = rng.range(10, 20), n = 5, missing;
                std::vector<long long> v;
                long long sum = 0;
                for (int i = 0; i < 4; ++i) {
                    v.push_back(mean + rng.range(-6, 6));
                    sum += v.back();
                }
                missing = mean * n - sum;
                r.topic = "Statistics";
                r.text = "The mean of 5 numbers is " + s(mean) + ". Four of them are " + s(v[0]) + ", " + s(v[1]) + ", " + s(v[2]) +
                         " and " + s(v[3]) + ". What is the fifth?";
                r.choice = makeChoice(rng, missing, {mean, missing + 5, mean * n - missing});
                r.explain = "Total = " + s(mean) + " × 5 = " + s(mean * n) + "; " + s(mean * n) + " − " + s(sum) + " = " + s(missing) + ".";
                break;
            }
            default: {  // easy derivative
                long long a = rng.range(2, 5), b = rng.range(-6, 8), x = rng.range(1, 4);
                if (b == 0) b = 3;
                r.topic = "Calculus (bonus)";
                r.text = "f(x) = " + s(a) + "x² " + (b >= 0 ? "+ " + s(b) : "− " + s(-b)) + "x. What is f′(" + s(x) + ")?";
                long long right = 2 * a * x + b;
                r.choice = makeChoice(rng, right, {a * x * x + b * x, a * x + b, 2 * a * x});
                r.explain = "f′(x) = " + s(2 * a) + "x " + (b >= 0 ? "+ " : "− ") + s(std::llabs(b)) + ", so f′(" + s(x) + ") = " + s(right) + ".";
            }
        }
    }
    std::string qJson(SatRun& r) const {
        std::string opts = "[";
        for (int i = 0; i < 4; ++i) opts += (i ? "," : "") + jstr(r.choice.options[i]);
        return "{\"q\":" + jstr(r.text) + ",\"topic\":" + jstr(r.topic) + ",\"options\":" + opts + "],\"k\":" +
               std::to_string(r.k + 1) + "}";
    }
};

}  // namespace

std::unique_ptr<Game> makeQuickCalc() { return std::make_unique<QuickCalc>(); }
std::unique_ptr<Game> makeSatSprint() { return std::make_unique<SatSprint>(); }
