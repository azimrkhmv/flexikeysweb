// games_language.cpp — Language: Cloudle and Word Grid, plus the dictionary both of them use.
// The dictionary is an unordered_set (is this a word? in constant time) and a sorted vector (does any word
// start with these letters? by binary search), loaded once when the server starts.
#include <algorithm>
#include <fstream>
#include <set>
#include <unordered_set>

#include "games.hpp"

namespace {

std::unordered_set<std::string> dictionary;   // every allowed word, 3 to 8 letters
std::vector<std::string> sortedWords;         // the same words in order, to check prefixes fast
// Cloudle's secret words: happy campus-life words, each with a category and a fun clue (data/cloudle_campus.txt).
struct CampusWord {
    std::string word, category, clue;
};
std::vector<CampusWord> cloudleAnswers;

// True if `w` is in the dictionary.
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
    std::vector<std::string> guesses;  // guesses on the current word
    int word = 0;    // which word of the round (from 0)
    int solved = 0;  // words guessed so far
};

class Cloudle : public Game {
public:
    std::string id() const override { return "cloudle"; }
    std::string name() const override { return "Cloudle"; }
    std::string area() const override { return "Language"; }
    std::string rules() const override {
        return "Read the clue and guess the campus word in 6 tries. Green = right spot, yellow = wrong spot, grey = not in the word. Too hard? Skip it.";
    }
    int seconds() const override { return 100; }
    double par(int level) const override { return 17 - level * 0.4; }  // up to 6 raw per word: about 4 words

    // The round's secret words in a shuffled order (the same order for everyone), then the first word.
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

    // One guess. A wrong length or a made-up word is refused without using a try. After a win or the 6th try,
    // the answer comes back together with the next word.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<CloudleRun&>(run);
        // Skip: a word that is too hard ends now with 0 points; the answer and the next word come back.
        if (get(p, "a") == "skip") {
            Json out;
            out.add("finished", true).add("win", false).add("skipped", true).add("answer", r.target);
            r.word++;
            pickWord(r);
            out.raw("next", stateJson(r));
            return out.add("raw", r.raw).str();
        }
        if (get(p, "a") != "guess") return errorJson("bad_action");
        const std::string invalid = Json().add("invalid", true).str();
        std::string g = get(p, "v");
        std::transform(g.begin(), g.end(), g.begin(), ::tolower);
        if (g.size() != r.target.size() || !std::all_of(g.begin(), g.end(), ::islower)) return invalid;
        // Real words only: the dictionary (3-8 letters) or any campus word. Longer guesses are always allowed.
        bool campus = std::any_of(cloudleAnswers.begin(), cloudleAnswers.end(), [&](const CampusWord& w) { return w.word == g; });
        if (!campus && g.size() <= 8 && !isWord(g)) return invalid;
        r.guesses.push_back(g);
        Json out;
        out.add("guess", g).add("colours", score(g, r.target));
        bool win = g == r.target;
        if (win || r.guesses.size() == 6) {
            if (win) {
                r.raw += 7 - static_cast<int>(r.guesses.size());  // 6 points for a first-try guess
                r.solved++;
            }
            out.add("finished", true).add("win", win).add("answer", r.target);
            r.word++;
            pickWord(r);
            out.raw("next", stateJson(r));
        }
        return out.add("raw", r.raw).str();
    }

    // Partial credit: 0.4 for each green letter in the best guess on the unfinished word.
    double finalRaw(const Run& run) const override {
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
    // Returns one letter per position: 'g' green, 'y' yellow, 'x' grey.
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
    // Sets the current word from the round's order (it starts again from the top if someone solves them all).
    void pickWord(CloudleRun& r) const {
        if (r.order.empty()) {  // no campus words loaded: one built-in word, so the game still works
            r.target = "cloud", r.category = "Weather", r.clue = "Fluffy and white, it floats in the sky?";
        } else {
            const CampusWord& w = cloudleAnswers[r.order[r.word % r.order.size()]];
            r.target = w.word, r.category = w.category, r.clue = w.clue;
        }
        r.guesses.clear();
    }
    // Guesses so far are sent back too, so a phone that reloads the page sees its board again.
    std::string stateJson(CloudleRun& r) const {
        std::vector<std::string> guesses;  // each one as ["guess","colours"]
        for (const std::string& g : r.guesses) guesses.push_back(jarr({jstr(g), jstr(score(g, r.target))}));
        return Json().add("word", r.word + 1).add("tries", 6).add("len", r.target.size()).add("category", r.category)
                     .add("clue", r.clue).add("solved", r.solved).raw("guesses", jarr(guesses)).str();
    }
};

// ============================================================== Word Grid
// Like Boggle / Wordly: drag across touching letters (also diagonally) to spell words.
// Each letter tile can be used once per word. Longer words score much more.
struct GridRun : Run {
    int n = 4;                    // 4×4 or 5×5
    std::string letters;          // row by row
    std::set<std::string> all;    // every word hidden in the grid
    std::set<std::string> found;  // words this player has found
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
    double par(int level) const override { return 22 + level; }  // raw = word points (see points())

    // Rolls letter dice until the grid hides enough words (45 on 4×4, 90 on 5×5), at most 40 tries.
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

    // The letters and how many words are hidden, but never the words themselves.
    std::string startJson(Run& run) const override {
        auto& r = static_cast<GridRun&>(run);
        std::vector<std::string> found;
        for (const std::string& w : r.found) found.push_back(jstr(w));
        return Json().add("n", r.n).add("letters", r.letters).add("total", r.all.size()).raw("found", jarr(found))
                     .add("raw", r.raw).str();
    }

    // The phone sends the path of cells, not the word: the server reads the letters itself and checks that the
    // cells touch, each is used once, and they spell a real word this player has not found yet.
    std::string act(Run& run, const Params& p) const override {
        auto& r = static_cast<GridRun&>(run);
        if (get(p, "a") != "word") return errorJson("bad_action");
        std::vector<int> path = parseInts(get(p, "v"));
        auto no = [](const std::string& why) { return Json().add("ok", false).add("why", why).str(); };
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
        return Json().add("ok", true).add("word", word).add("pts", pts).add("raw", r.raw).str();
    }

private:
    // Points by word length, as in Boggle: 3-4 letters 1, 5 letters 2, 6 letters 3, 7 letters 5, 8 letters 11.
    static int points(size_t len) {
        static const int table[] = {0, 0, 0, 1, 1, 2, 3, 5, 11};  // index = number of letters
        return table[std::min<size_t>(len, 8)];
    }
    // Finds every word hidden in the grid, starting a search from every cell.
    static std::set<std::string> solve(int n, const std::string& letters) {
        std::set<std::string> out;
        std::vector<bool> used(n * n, false);
        std::string word;
        for (int cell = 0; cell < n * n; ++cell) search(cell, n, letters, used, word, out);
        return out;
    }

    // Depth-first search: add the letter in `cell` to `word`, then try every touching cell (8 neighbours, diagonals too).
    // It stops as soon as no dictionary word starts with `word`, which cuts millions of paths down to a few thousand.
    static void search(int cell, int n, const std::string& letters, std::vector<bool>& used, std::string& word,
                       std::set<std::string>& out) {
        used[cell] = true;
        word += letters[cell];
        if (isPrefix(word)) {
            if (word.size() >= 3 && isWord(word)) out.insert(word);
            if (word.size() < 8)  // the dictionary has no longer words
                for (int dr = -1; dr <= 1; ++dr)
                    for (int dc = -1; dc <= 1; ++dc) {
                        int row = cell / n + dr, col = cell % n + dc;
                        if ((dr || dc) && row >= 0 && row < n && col >= 0 && col < n && !used[row * n + col])
                            search(row * n + col, n, letters, used, word, out);
                    }
        }
        word.pop_back();
        used[cell] = false;
    }
};

}  // namespace

// Reads data/words.txt (one word per line) and data/cloudle_campus.txt. False if either is missing or empty.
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
        if (!line.empty() && line.back() == '\r') line.pop_back();  // a file saved on Windows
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
