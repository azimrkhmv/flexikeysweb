// games_language.cpp — Language: Cloudle, Word Grid. Plus the dictionary both of them use.
#include <algorithm>
#include <fstream>
#include <functional>
#include <set>
#include <unordered_set>

#include "games.hpp"
#include "json.hpp"

namespace {

std::unordered_set<std::string> dictionary;   // every allowed word, 3 to 8 letters
std::vector<std::string> sortedWords;         // the same words in order, to check prefixes fast
// Cloudle's secret words: happy campus-life words, each with a category and a fun clue (data/cloudle_campus.txt).
struct CampusWord {
    std::string word, category, clue;
};
std::vector<CampusWord> cloudleAnswers;

bool isWord(const std::string& w) { return dictionary.count(w) > 0; }

// True if some dictionary word starts with `prefix` (binary search in the sorted list).
bool isPrefix(const std::string& prefix) {
    auto it = std::lower_bound(sortedWords.begin(), sortedWords.end(), prefix);
    return it != sortedWords.end() && it->compare(0, prefix.size(), prefix) == 0;
}

// ============================================================== Cloudle
// Wordle for the whole class at once, with campus-life words and a clue shown from the start.
// Green = right letter, right place. Yellow = in the word, wrong place. Grey = not in the word.
// Solve one and the next word appears. Fewer tries = more points.
struct CloudleRun : Run {
    std::string target, category, clue;
    std::vector<int> order;  // the words in this round's shuffled order (same for everyone)
    std::vector<std::string> guesses;
    int word = 0;
    int solved = 0;
};

class Cloudle : public Game {
public:
    std::string id() const override { return "cloudle"; }
    std::string name() const override { return "Cloudle"; }
    std::string area() const override { return "Language"; }
    std::string rules() const override {
        return "Read the clue and guess the campus word in 6 tries. Green = right spot, yellow = wrong spot, grey = not in the word.";
    }
    int seconds() const override { return 100; }
    double par(int level) const override { return 17 - level * 0.4; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<CloudleRun>();
        r->seed = seed;
        r->level = level;
        for (int i = 0; i < static_cast<int>(cloudleAnswers.size()); ++i) r->order.push_back(i);
        Rng rng(seed);
        std::shuffle(r->order.begin(), r->order.end(), rng.g);
        pickWord(*r);
        return r;
    }

    std::string startJson(Run& run) const override { return stateJson(static_cast<CloudleRun&>(run)); }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<CloudleRun&>(run);
        if (get(p, "a") != "guess") return "{\"error\":\"bad_action\"}";
        std::string g = get(p, "v");
        std::transform(g.begin(), g.end(), g.begin(), ::tolower);
        if (g.size() != r.target.size() || !std::all_of(g.begin(), g.end(), ::islower)) return "{\"invalid\":true}";
        // Real words only: the dictionary (3-8 letters) or any campus word. Longer guesses are always allowed.
        bool campus = std::any_of(cloudleAnswers.begin(), cloudleAnswers.end(), [&](const CampusWord& w) { return w.word == g; });
        if (!campus && g.size() <= 8 && !isWord(g)) return "{\"invalid\":true}";
        r.guesses.push_back(g);
        std::string colours = score(g, r.target);
        std::string out = "{\"guess\":" + jstr(g) + ",\"colours\":" + jstr(colours);
        bool win = g == r.target;
        if (win || r.guesses.size() == 6) {
            if (win) {
                r.raw += 7 - static_cast<int>(r.guesses.size());  // 6 points for a first-try guess
                r.solved++;
            }
            out += ",\"finished\":true,\"win\":" + jbool(win) + ",\"answer\":" + jstr(r.target);
            r.word++;
            pickWord(r);
            out += ",\"next\":" + stateJson(r);
        }
        return out + ",\"raw\":" + std::to_string(r.raw) + "}";
    }

    double finalRaw(const Run& run) const override {
        // A little credit for green letters in the unfinished word.
        const auto& r = static_cast<const CloudleRun&>(run);
        int best = 0;
        for (const auto& g : r.guesses) {
            std::string c = score(g, r.target);
            best = std::max(best, static_cast<int>(std::count(c.begin(), c.end(), 'g')));
        }
        return r.raw + best * 0.4;
    }

    // When the time runs out, the word the player was on is shown on the results screen (never during play).
    std::string reveal(const Run& run) const override { return static_cast<const CloudleRun&>(run).target; }

private:
    // Wordle colouring, handling repeated letters: greens first, then yellows from what is left.
    static std::string score(const std::string& g, const std::string& t) {
        const size_t n = t.size();
        std::string c(n, 'x');
        int left[26] = {0};
        for (size_t i = 0; i < n; ++i) {
            if (g[i] == t[i]) c[i] = 'g';
            else left[t[i] - 'a']++;
        }
        for (size_t i = 0; i < n; ++i)
            if (c[i] != 'g' && left[g[i] - 'a'] > 0) {
                c[i] = 'y';
                left[g[i] - 'a']--;
            }
        return c;
    }
    void pickWord(CloudleRun& r) const {
        if (r.order.empty()) {
            r.target = "cloud", r.category = "Weather", r.clue = "Fluffy and white, it floats in the sky?";
        } else {
            const CampusWord& w = cloudleAnswers[r.order[r.word % r.order.size()]];
            r.target = w.word, r.category = w.category, r.clue = w.clue;
        }
        r.guesses.clear();
    }
    // Guesses so far are sent back too, so a phone that reloads the page sees its board again.
    std::string stateJson(CloudleRun& r) const {
        std::string g = "[";
        for (size_t i = 0; i < r.guesses.size(); ++i)
            g += (i ? "," : "") + std::string("[") + jstr(r.guesses[i]) + "," + jstr(score(r.guesses[i], r.target)) + "]";
        return "{\"word\":" + std::to_string(r.word + 1) + ",\"tries\":6,\"len\":" + std::to_string(r.target.size()) +
               ",\"category\":" + jstr(r.category) + ",\"clue\":" + jstr(r.clue) +
               ",\"solved\":" + std::to_string(r.solved) + ",\"guesses\":" + g + "]}";
    }
};

// ============================================================== Word Grid
// Like Boggle / Wordly: drag across touching letters (also diagonally) to spell words.
// Each letter tile can be used once per word. Longer words score much more.
struct GridRun : Run {
    int n = 4;
    std::string letters;
    std::set<std::string> all;    // every word hidden in the grid
    std::set<std::string> found;
};

class WordGrid : public Game {
public:
    std::string id() const override { return "grid"; }
    std::string name() const override { return "Word Grid"; }
    std::string area() const override { return "Language"; }
    std::string rules() const override {
        return "Drag across touching letters to make words (3+ letters). Longer words score much more!";
    }
    int seconds() const override { return 75; }
    double par(int level) const override { return 22 + level; }

    std::unique_ptr<Run> newRun(uint32_t seed, int level) const override {
        auto r = std::make_unique<GridRun>();
        r->level = level;
        r->n = level >= 7 ? 5 : 4;
        Rng rng(seed);
        // The 16 dice of the classic game (Q replaced so "qu" is never needed).
        static const std::vector<std::string> dice = {
            "aaeegn", "abbjoo", "achops", "affkps", "aoottw", "cimotu", "deilrx", "delrvy",
            "distty", "eeghnw", "eeinsu", "ehrtvw", "eiosst", "elrtty", "himnsu", "hlnnrz"};
        for (int attempt = 0; attempt < 40; ++attempt) {
            std::vector<std::string> pool = dice;
            while (static_cast<int>(pool.size()) < r->n * r->n) pool.push_back(dice[rng.range(0, 15)]);
            std::shuffle(pool.begin(), pool.end(), rng.g);
            r->letters.clear();
            for (int i = 0; i < r->n * r->n; ++i) r->letters += pool[i][rng.range(0, 5)];
            r->all = solve(r->n, r->letters);
            if (static_cast<int>(r->all.size()) >= (r->n == 4 ? 45 : 90)) break;
        }
        return r;
    }

    std::string startJson(Run& run) const override {
        auto& r = static_cast<GridRun&>(run);
        std::string found = "[";
        for (const auto& w : r.found) found += (found.size() > 1 ? "," : "") + jstr(w);
        return "{\"n\":" + std::to_string(r.n) + ",\"letters\":" + jstr(r.letters) + ",\"total\":" +
               std::to_string(r.all.size()) + ",\"found\":" + found + "],\"raw\":" + std::to_string(r.raw) + "}";
    }

    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<GridRun&>(run);
        if (get(p, "a") != "word") return "{\"error\":\"bad_action\"}";
        std::vector<int> path = parseInts(get(p, "v"));
        auto no = [](const std::string& why) { return "{\"ok\":false,\"why\":" + jstr(why) + "}"; };
        if (path.size() < 3) return no("too short");
        std::string word;
        std::vector<bool> used(r.n * r.n, false);
        for (size_t k = 0; k < path.size(); ++k) {
            int c = path[k];
            if (c < 0 || c >= r.n * r.n || used[c]) return no("bad path");
            if (k > 0) {
                int a = path[k - 1];
                if (std::abs(a / r.n - c / r.n) > 1 || std::abs(a % r.n - c % r.n) > 1) return no("not touching");
            }
            used[c] = true;
            word += r.letters[c];
        }
        if (!isWord(word)) return no("not a word");
        if (r.found.count(word)) return no("already found");
        r.found.insert(word);
        int pts = points(word.size());
        r.raw += pts;
        return "{\"ok\":true,\"word\":" + jstr(word) + ",\"pts\":" + std::to_string(pts) + ",\"raw\":" +
               std::to_string(r.raw) + "}";
    }

private:
    static int points(size_t len) {
        static const int table[] = {0, 0, 0, 1, 1, 2, 3, 5, 11};
        return table[std::min<size_t>(len, 8)];
    }
    // Finds every word in the grid: depth-first search that stops as soon as no word starts with the letters so far.
    static std::set<std::string> solve(int n, const std::string& letters) {
        std::set<std::string> out;
        std::vector<bool> used(n * n, false);
        std::string cur;
        std::function<void(int)> dfs = [&](int c) {
            used[c] = true;
            cur += letters[c];
            if (isPrefix(cur)) {
                if (cur.size() >= 3 && isWord(cur)) out.insert(cur);
                if (cur.size() < 8)
                    for (int dr = -1; dr <= 1; ++dr)
                        for (int dc = -1; dc <= 1; ++dc) {
                            int r = c / n + dr, k = c % n + dc;
                            if ((dr || dc) && r >= 0 && r < n && k >= 0 && k < n && !used[r * n + k]) dfs(r * n + k);
                        }
            }
            cur.pop_back();
            used[c] = false;
        };
        for (int c = 0; c < n * n; ++c) dfs(c);
        return out;
    }
};

}  // namespace

bool loadWords(const std::string& folder) {
    std::ifstream in(folder + "/words.txt");
    std::string w;
    while (in >> w) {
        dictionary.insert(w);
        sortedWords.push_back(w);
    }
    std::sort(sortedWords.begin(), sortedWords.end());
    // One secret word per line: word|Category|clue
    std::ifstream ans(folder + "/cloudle_campus.txt");
    std::string line;
    while (std::getline(ans, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        size_t a = line.find('|'), b = line.find('|', a == std::string::npos ? a : a + 1);
        if (a == std::string::npos || b == std::string::npos) continue;
        CampusWord cw{line.substr(0, a), line.substr(a + 1, b - a - 1), line.substr(b + 1)};
        if (cw.word.size() >= 3 && cw.word.size() <= 10 && std::all_of(cw.word.begin(), cw.word.end(), ::islower))
            cloudleAnswers.push_back(cw);
    }
    return !dictionary.empty() && !cloudleAnswers.empty();
}

std::unique_ptr<Game> makeCloudle() { return std::make_unique<Cloudle>(); }
std::unique_ptr<Game> makeWordGrid() { return std::make_unique<WordGrid>(); }
