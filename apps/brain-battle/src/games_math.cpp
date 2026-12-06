// games_math.cpp — Math: Quick Calc and Math Sprint.
// Both games make every question fresh from the round's seed, so the class races through the same questions,
// and both keep the right answer on the server until the player has answered.
#include <algorithm>
#include <cmath>
#include <set>

#include "games.hpp"

namespace {

// Four answer choices: the right one plus three different wrong ones, in random places.
struct Choice {
    std::vector<std::string> options;
    int correct = 0;  // which of the four is right
};

// Builds a Choice from the right answer and the typical mistakes. If two mistakes are equal (or equal the
// right answer), a near number fills the gap, so the four tiles are always different.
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
    int k = 0, tier = 0;  // question number (from 0) and how hard it is (0..4)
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
    double par(int level) const override { return 18 + level * 0.3; }  // about 15 right answers (harder ones count more)

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<CalcRun>();
        r->seed = seed;
        r->level = level;
        make(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return qJson(static_cast<CalcRun&>(run)); }

    // Checks a typed answer and sends the next question with it, so there is no wait between questions.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<CalcRun&>(run);
        if (get(p, "a") != "ans") return errorJson("bad_action");
        long long given;
        try {
            given = std::stoll(get(p, "v"));
        } catch (...) {
            return errorJson("not_a_number");
        }
        bool ok = given == r.answer;
        long long was = r.answer;
        if (ok) r.raw += 1 + 0.25 * r.tier;  // harder questions are worth a little more
        r.k++;
        make(r);
        return Json().add("ok", ok).add("answer", was).add("raw", r.raw).raw("next", qJson(r)).str();
    }

private:
    // Makes question number k. Each question has its own seed, so question 7 is the same for everyone.
    void make(CalcRun& r) const {
        Rng rng(boardSeed(r.seed, r.k + 1));
        // Every question should take a few seconds, not 10-15 (3 Dec class feedback). The first 5 are always very easy,
        // then it climbs one step every 5 questions; a high class level only makes the climb start a little sooner.
        int steps = r.k < 5 ? 0 : (r.k - 5 + (r.level >= 7 ? 2 : 0)) / 5 + 1;
        r.tier = std::min(4, steps);
        int kind = rng.range(0, 1);  // two kinds of question on every tier
        auto num = [](long long v) { return std::to_string(v); };
        switch (r.tier) {
            case 0: {  // one-digit sums, or a two-digit number − a one-digit number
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
                    long long p = rng.pick(pct), base = 20LL * rng.range(1, 10);  // a multiple of 20, so the answer is whole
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
    std::string qJson(CalcRun& r) const { return Json().add("q", r.text).add("k", r.k + 1).add("tier", r.tier).str(); }
};

// ============================================================== Math Sprint
// Exam-style math questions, made fresh each time, plus 1–2 easy calculus derivatives
// (question 3 and question 6). Four answer tiles, just like Kahoot.

// One multiple-choice question. The wrong choices are the mistakes students really make.
struct Question {
    std::string topic, text, explain;
    Choice choice;
};

std::string num(long long v) { return std::to_string(v); }
std::string plus(long long v) { return v >= 0 ? " + " + num(v) : " − " + num(-v); }  // 3 -> " + 3", -3 -> " − 3"

// ax + c = bx + d. The answer x is chosen first, then d is worked out, so x is always a whole number.
Question linearQuestion(Rng& rng) {
    long long x = rng.range(-6, 12), a = rng.range(3, 9), b = rng.range(1, a - 1), c = rng.range(-9, 15);
    long long d = (a - b) * x + c;
    Question q{"Linear equations", "If " + num(a) + "x" + plus(c) + " = " + num(b) + "x" + plus(d) + ", what is x?",
               "Move the x terms to one side and the numbers to the other: " + num(a - b) + "x = " + num(d - c) + ".", {}};
    q.choice = makeChoice(rng, x, {-x, x + 1, (d - c) / std::max(1LL, a + b)});
    return q;
}

// x + y and x − y are given; the question asks for xy, so solving for x alone is not enough.
Question systemQuestion(Rng& rng) {
    long long x = rng.range(2, 12), y = rng.range(1, 9);
    Question q{"Systems",
               "x + y = " + num(x + y) + " and x − y = " + (x - y < 0 ? "−" + num(y - x) : num(x - y)) + ". What is xy?",
               "Add the equations: 2x = " + num(2 * x) + ", so x = " + num(x) + ", y = " + num(y) + ".", {}};
    q.choice = makeChoice(rng, x * y, {x + y, x * x, (x + 1) * (y - 1)});
    return q;
}

// The slope of a line through two points.
Question slopeQuestion(Rng& rng) {
    long long m = rng.range(-4, 6), x1 = rng.range(-3, 4), y1 = rng.range(-5, 8), dx = rng.range(2, 5);
    if (m == 0) m = 3;  // a flat line would be too easy
    Question q{"Lines",
               "A line passes through (" + num(x1) + ", " + num(y1) + ") and (" + num(x1 + dx) + ", " + num(y1 + m * dx) +
                   "). What is its slope?",
               "Slope = rise ÷ run = " + num(m * dx) + " ÷ " + num(dx) + " = " + num(m) + ".", {}};
    q.choice = makeChoice(rng, m, {-m, m * dx, m + 1});
    return q;
}

// A price goes up a percent, then down a percent. The classic mistake is to just add the two percents.
Question percentQuestion(Rng& rng) {
    static const std::vector<int> ups = {10, 20, 25, 50};
    static const std::vector<int> downs = {10, 20, 25, 40};
    long long base, up, down;
    do {  // try again until the new price is a whole number of dollars
        base = 20LL * rng.range(2, 15);
        up = rng.pick(ups);
        down = rng.pick(downs);
    } while ((base * (100 + up) * (100 - down)) % 10000 != 0);
    long long right = base * (100 + up) * (100 - down) / 10000;
    Question q{"Percents", "A $" + num(base) + " jacket goes up " + num(up) + "%, then down " + num(down) + "%. New price in $?",
               num(base) + " × " + num(100 + up) + "% × " + num(100 - down) + "% = " + num(right) + ". Percents don't just add.", {}};
    q.choice = makeChoice(rng, right, {base * (100 + up - down) / 100, base, right + 4});
    return q;
}

// x² + bx + c = 0 made from its two solutions p and q, then asks for their sum or their product.
Question quadraticQuestion(Rng& rng) {
    long long p = rng.range(-6, 9), q = rng.range(-6, 9);
    if (p == q) q += 2;  // two different solutions
    long long b = -(p + q), c = p * q;
    std::string bx = b == 0 ? "" : plus(b) + "x";
    bool sum = rng.chance(50);
    Question out{"Quadratics", "x²" + bx + plus(c) + " = 0. What is the " + std::string(sum ? "sum" : "product") + " of the solutions?",
                 "The solutions are " + num(p) + " and " + num(q) + ".", {}};
    out.choice = sum ? makeChoice(rng, p + q, {-(p + q), p * q, p + q + 1}) : makeChoice(rng, p * q, {-(p * q), p + q, p * q + 1});
    return out;
}

// f(g(x)) with f(x) = ax + b and g(x) = x². The usual mistake is g(f(x)).
Question functionQuestion(Rng& rng) {
    long long a = rng.range(2, 5), b = rng.range(-5, 7), x = rng.range(2, 5);
    long long right = a * x * x + b;
    Question q{"Functions", "f(x) = " + num(a) + "x" + plus(b) + " and g(x) = x². What is f(g(" + num(x) + "))?",
               "g(" + num(x) + ") = " + num(x * x) + ", then f(" + num(x * x) + ") = " + num(right) + ".", {}};
    q.choice = makeChoice(rng, right, {(a * x + b) * (a * x + b), a * x + b, right + a});
    return q;
}

// 2ᵃ and 3ᵇ are given as numbers; find a + b.
Question exponentQuestion(Rng& rng) {
    long long a = rng.range(3, 6), b = rng.range(2, 4);
    long long pa = 1, pb = 1;
    for (int i = 0; i < a; ++i) pa *= 2;
    for (int i = 0; i < b; ++i) pb *= 3;
    Question q{"Exponents", "If 2ᵃ = " + num(pa) + " and 3ᵇ = " + num(pb) + ", what is a + b?",
               "a = " + num(a) + " and b = " + num(b) + ".", {}};
    q.choice = makeChoice(rng, a + b, {a * b, a + b + 1, a + b - 1});
    return q;
}

// The mean of 5 numbers and four of them are given; find the fifth.
Question meanQuestion(Rng& rng) {
    long long mean = rng.range(10, 20), n = 5;
    std::vector<long long> v;
    long long sum = 0;
    for (int i = 0; i < 4; ++i) {
        v.push_back(mean + rng.range(-6, 6));
        sum += v.back();
    }
    long long missing = mean * n - sum;
    Question q{"Statistics",
               "The mean of 5 numbers is " + num(mean) + ". Four of them are " + num(v[0]) + ", " + num(v[1]) + ", " +
                   num(v[2]) + " and " + num(v[3]) + ". What is the fifth?",
               "Total = " + num(mean) + " × 5 = " + num(mean * n) + "; " + num(mean * n) + " − " + num(sum) + " = " + num(missing) + ".", {}};
    q.choice = makeChoice(rng, missing, {mean, missing + 5, mean * n - missing});
    return q;
}

// The bonus: f(x) = ax² + bx, find f′(x) at one point. f′(x) = 2ax + b.
Question derivativeQuestion(Rng& rng) {
    long long a = rng.range(2, 5), b = rng.range(-6, 8), x = rng.range(1, 4);
    if (b == 0) b = 3;
    long long right = 2 * a * x + b;
    Question q{"Calculus (bonus)", "f(x) = " + num(a) + "x²" + plus(b) + "x. What is f′(" + num(x) + ")?",
               "f′(x) = " + num(2 * a) + "x" + plus(b) + ", so f′(" + num(x) + ") = " + num(right) + ".", {}};
    q.choice = makeChoice(rng, right, {a * x * x + b * x, a * x + b, 2 * a * x});
    return q;
}

struct SprintRun : Run {
    Question q;  // the question on the screen now
    int k = 0;   // question number, from 0
};

class MathSprint : public Game {
public:
    std::string id() const override { return "sat"; }
    std::string name() const override { return "Math Sprint"; }
    std::string area() const override { return "Math"; }
    std::string rules() const override {
        return "Algebra, percent and function questions, plus a couple of easy derivatives. Tap the right tile. Fast and right wins.";
    }
    int seconds() const override { return 90; }
    double par(int) const override { return 8; }  // 8 right answers in 90 seconds, at every level

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<SprintRun>();
        r->seed = seed;
        r->level = level;
        make(*r);
        return r;
    }
    std::string startJson(Run& run) const override { return qJson(static_cast<SprintRun&>(run)); }

    // Checks the tapped tile, then sends the right tile, a short explanation and the next question.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<SprintRun&>(run);
        if (get(p, "a") != "ans") return errorJson("bad_action");
        std::string v = get(p, "v");
        if (v.empty()) return errorJson("bad_answer");  // an empty "v" must not crash the server
        bool ok = firstInt(v) == r.q.choice.correct;
        if (ok) r.raw += 1;
        Json out;
        out.add("ok", ok).add("correct", r.q.choice.correct).add("explain", r.q.explain);
        r.k++;
        make(r);
        return out.add("raw", r.raw).raw("next", qJson(r)).str();
    }

private:
    // Picks question number k. Questions 3 and 6 (k = 2 and 5) are the calculus bonus. The others cycle through
    // the 8 question types, starting at a different type each round (seed % 8); a step of 5 visits all 8 before repeating.
    void make(SprintRun& r) const {
        using Maker = Question (*)(Rng&);
        static const Maker types[8] = {linearQuestion,    systemQuestion,   slopeQuestion,    percentQuestion,
                                       quadraticQuestion, functionQuestion, exponentQuestion, meanQuestion};
        Rng rng(boardSeed(r.seed, r.k + 1));
        if (r.k == 2 || r.k == 5) r.q = derivativeQuestion(rng);
        else r.q = types[(r.k * 5 + static_cast<int>(r.seed % 8)) % 8](rng);
    }
    std::string qJson(SprintRun& r) const {
        std::vector<std::string> options;
        for (const std::string& o : r.q.choice.options) options.push_back(jstr(o));
        return Json().add("q", r.q.text).add("topic", r.q.topic).raw("options", jarr(options)).add("k", r.k + 1).str();
    }
};

}  // namespace

std::unique_ptr<Game> makeQuickCalc() { return std::make_unique<QuickCalc>(); }
std::unique_ptr<Game> makeMathSprint() { return std::make_unique<MathSprint>(); }
