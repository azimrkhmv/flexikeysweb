// room.hpp — one live match: players, rounds, timer, points and the adaptive (Elo) level.
// main.cpp keeps one Room per PIN; every web request for that PIN calls one of these public functions.
#pragma once
#include <chrono>
#include <map>
#include <memory>
#include <string>
#include <vector>

#include "games.hpp"

using Clock = std::chrono::steady_clock;

// LOBBY -> (INTRO -> [PRACTICE -> READY] -> PLAY -> RESULTS) for each round -> FINISHED
// PRACTICE is a 20-second try at an easy level whose points do not count; READY is a 10-second break before PLAY.
enum class Phase { Lobby, Intro, Practice, Ready, Play, Results, Finished };

struct Player {
    int id = 0;
    std::string name, avatar, token;
    long long score = 0;       // total points
    long long gain = 0;        // points from the last round
    double roundRaw = 0;       // the game's own score in the last round
    int rankBefore = 0, rank = 0;
    std::unique_ptr<Run> run;       // progress in the current round
    std::unique_ptr<Run> practice;  // progress in the practice try (never scored)
};

class Room {
public:
    Room(std::string pin, std::string hostKey, std::vector<const Game*> playlist, bool practiceTries = false);

    int join(const std::string& name, const std::string& avatar, std::string& tokenOut);
    bool kick(int playerId);

    bool start();  // host: LOBBY -> first round
    bool next();   // host: RESULTS -> next round (or FINISHED)
    bool skip();   // host: end the rules card, the practice try, the break or the round early

    // One move in the current game. Returns the game's JSON answer, or an error.
    std::string act(int playerId, const std::string& token, const Params& params);

    void tick();  // moves the phase on when a timer runs out
    std::string hostJson();
    std::string playerJson(int playerId, const std::string& token);

    const std::string pin, hostKey;
    Clock::time_point lastActivity;

private:
    std::vector<const Game*> playlist;
    int index = -1;
    Phase phase = Phase::Lobby;
    Clock::time_point phaseEnds;
    uint32_t roundSeed = 0;
    int level = 5;
    double theta = 5.0;        // class rating, updated like an Elo rating after each round
    double thetaBefore = 5.0;  // the rating before the last round, to show the change
    std::map<int, Player> players;
    int nextId = 1;
    std::vector<std::string> history;  // one CSV line per round, for the results file
    bool saved = false;
    bool practiceTries = false;

    const Game* game() const { return index >= 0 ? playlist[index] : nullptr; }
    bool lastRound() const { return index == static_cast<int>(playlist.size()) - 1; }
    bool advance();  // goes to the next phase now; false if the phase has no "next" (lobby, results, finished)
    void beginIntro();
    void beginPractice();
    void beginReady();
    void beginPlay();
    void endRound();
    std::unique_ptr<Run> freshRun(bool practice) const;
    long long points(const Run* run, int atLevel) const;
    long long roundPoints(const Player& p) const;
    std::vector<Player*> byScore();
    void rankPlayers();
    long long msLeft() const;
    int phaseMs() const;  // how long the current phase lasts in total
    void saveResults();
    std::string gameJson() const;
};

std::string phaseName(Phase p);
