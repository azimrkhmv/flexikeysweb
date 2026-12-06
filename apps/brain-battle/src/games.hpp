// games.hpp — the 12 Brain Battle games.
//
// Every game is a class that inherits from Game. The server never trusts the phone:
//   - the game makes its own content (mazes, boards, words, questions) from a seed,
//   - every move comes to act(), and act() decides if it was right and how many points it earns.
// Everyone in a round gets the same seed, so everyone plays the same boards: a fair race.
#pragma once
#include <chrono>
#include <cstdint>
#include <memory>
#include <random>
#include <string>
#include <vector>

#include "helpers.hpp"

// A small random-number helper so every game uses the same simple calls. std::mt19937 (the "Mersenne Twister")
// gives the same numbers for the same seed every time: that is what makes every player's boards the same.
struct Rng {
    std::mt19937 g;
    explicit Rng(uint32_t seed) : g(seed) {}
    int range(int lo, int hi) { return std::uniform_int_distribution<int>(lo, hi)(g); }  // lo..hi
    bool chance(int percent) { return range(1, 100) <= percent; }  // true in `percent` out of 100 calls
    // One random element of a list.
    template <class T> const T& pick(const std::vector<T>& v) { return v[range(0, static_cast<int>(v.size()) - 1)]; }
};

// Directions on a square grid, also used as bits for openings: 1 << Up = 1, Right = 2, Down = 4, Left = 8.
enum Dir { Up = 0, Right = 1, Down = 2, Left = 3 };
inline int opposite(int dir) { return (dir + 2) % 4; }

// The cell next to `cell` in direction `dir` on an n×n grid, or -1 if that is off the board.
// Cells are numbered row by row: cell = row * n + column.
inline int neighbour(int cell, int dir, int n) {
    int row = cell / n, col = cell % n;
    switch (dir) {
        case Up:    return row > 0 ? cell - n : -1;
        case Right: return col < n - 1 ? cell + 1 : -1;
        case Down:  return row < n - 1 ? cell + n : -1;
        default:    return col > 0 ? cell - 1 : -1;
    }
}

// The seed for board number `n` of a round: every player who reaches board n gets the same board.
// 7919 is just a prime, so boards 0, 1, 2... get seeds far apart.
inline uint32_t boardSeed(uint32_t seed, int n) { return seed + 7919u * static_cast<uint32_t>(n); }

// Mixes a seed into a different one (practice boards, Mirror Maze flip times). 0x9E3779B9 is just a well-known mixing constant.
const uint32_t SEED_MIX = 0x9E3779B9u;

// One player's progress inside one round. Each game adds its own fields in a derived struct.
struct Run {
    virtual ~Run() = default;
    double raw = 0;       // the game's own score (pairs found, words, mazes...)
    int level = 1;        // difficulty 1..10 for this round
    uint32_t seed = 0;    // same for every player in the round
    std::chrono::steady_clock::time_point started;  // when the round began, by the server's clock (set by Room)
};

// The base class of every game. Room only ever talks to a game through these functions (polymorphism),
// so adding a 13th game means one new class and one line in games_list.cpp.
class Game {
public:
    virtual ~Game() = default;
    virtual std::string id() const = 0;      // short name used by the web page, e.g. "ebb"
    virtual std::string name() const = 0;    // "Ebb and Flow"
    virtual std::string area() const = 0;    // "Flexibility"
    virtual std::string rules() const = 0;   // one or two short sentences for the rules card
    virtual int seconds() const = 0;         // length of a round
    virtual double par(int level) const = 0; // a very good raw score at this level; scoring par earns 1000 points

    virtual std::unique_ptr<Run> newRun(uint32_t seed, int level) const = 0;  // a fresh round for one player
    virtual std::string startJson(Run& run) const = 0;                   // first screen of the round
    virtual std::string act(Run& run, const Params& p) const = 0;        // one move
    virtual double finalRaw(const Run& run) const { return run.raw; }    // + partial credit when time ends
    virtual std::string reveal(const Run&) const { return ""; }          // after the round: an answer to show (Cloudle)
};

// All 12 games, in menu order (two per area).
const std::vector<std::unique_ptr<Game>>& allGames();
const Game* findGame(const std::string& id);  // the game with this id, or nullptr

// The dictionary for the word games and Cloudle's secret words, loaded once at start-up from the data folder.
bool loadWords(const std::string& folder);

// The game's id, name, area, rules and seconds: the menu entry for /api/games and the room's "game" field.
Json gameInfo(const Game& g);
