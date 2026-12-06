// games.hpp — the 12 Brain Battle games.
//
// Every game is a class that inherits from Game. The server never trusts the phone:
//   - the game makes its own content (mazes, boards, words, questions) from a seed,
//   - every move comes to act(), and act() decides if it was right and how many points it earns.
// Everyone in a round gets the same seed, so everyone plays the same boards: a fair race.
#pragma once
#include <chrono>
#include <cstdint>
#include <map>
#include <memory>
#include <random>
#include <string>
#include <vector>

using Params = std::map<std::string, std::string>;

// A small random-number helper so every game uses the same simple calls.
struct Rng {
    std::mt19937 g;
    explicit Rng(uint32_t seed) : g(seed) {}
    int range(int lo, int hi) { return std::uniform_int_distribution<int>(lo, hi)(g); }  // lo..hi
    bool chance(int percent) { return range(1, 100) <= percent; }
    template <class T> const T& pick(const std::vector<T>& v) { return v[range(0, static_cast<int>(v.size()) - 1)]; }
};

// One player's progress inside one round. Each game adds its own fields in a derived struct.
struct Run {
    virtual ~Run() = default;
    double raw = 0;       // the game's own score (pairs found, words, mazes...)
    int level = 1;        // difficulty 1..10 for this round
    uint32_t seed = 0;    // same for every player in the round
    std::chrono::steady_clock::time_point started;  // when the round began, by the server's clock (set by Room)
};

class Game {
public:
    virtual ~Game() = default;
    virtual std::string id() const = 0;      // short name used by the web page, e.g. "ebb"
    virtual std::string name() const = 0;    // "Ebb and Flow"
    virtual std::string area() const = 0;    // "Flexibility"
    virtual std::string rules() const = 0;   // one or two short sentences for the rules card
    virtual int seconds() const = 0;         // length of a round
    virtual double par(int level) const = 0; // a very good score; par = 1000 points

    virtual std::unique_ptr<Run> newRun(uint32_t seed, int level) const = 0;
    virtual std::string startJson(Run& run) const = 0;                   // first screen of the round
    virtual std::string act(Run& run, const Params& p) const = 0;        // one move
    virtual double finalRaw(const Run& run) const { return run.raw; }    // + partial credit when time ends
    virtual std::string reveal(const Run&) const { return ""; }          // after the round: an answer to show (Cloudle)
};

// All 12 games, in menu order (two per area).
const std::vector<std::unique_ptr<Game>>& allGames();
const Game* findGame(const std::string& id);

// The dictionary for the word games (loaded once from data/words.txt).
bool loadWords(const std::string& folder);

// Helpers shared by the game files.
std::string intList(const std::vector<int>& v);       // [1,2,3]
std::vector<int> parseInts(const std::string& s);     // "1,2,3" -> {1,2,3}
int firstInt(const std::string& s);                   // "4,5" -> 4, and "" -> -1
std::string get(const Params& p, const std::string& key);
