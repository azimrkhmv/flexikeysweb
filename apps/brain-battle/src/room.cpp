// room.cpp — the rules of a live match: joining, the phases and their timers, points, the Elo class rating,
// the results file, and the JSON that the projector (hostJson) and each phone (playerJson) ask for every second.
#include "room.hpp"

#include <algorithm>
#include <cmath>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <random>
#include <sstream>

#include "helpers.hpp"

namespace {

const int INTRO_MS = 9000;      // rules card + 3-2-1
const int PRACTICE_MS = 20000;  // the practice try
const int READY_MS = 10000;     // the break between the practice try and the real round
const int GRACE_MS = 1500;      // moves that were on their way when the time ran out still count
const int PRACTICE_LEVEL = 3;   // easy-to-medium, whatever the class level is
const size_t MAX_PLAYERS = 80;
const size_t MAX_NAME_BYTES = 24;

// Cuts a name to at most maxBytes without cutting a letter in half (UTF-8 letters can be 2-4 bytes).
std::string cutUtf8(const std::string& s, size_t maxBytes) {
    if (s.size() <= maxBytes) return s;
    size_t end = maxBytes;
    while (end > 0 && (static_cast<unsigned char>(s[end]) & 0xC0) == 0x80) --end;  // 10xxxxxx = middle of a letter
    return s.substr(0, end);
}

// Removes spaces at both ends.
std::string trim(const std::string& s) {
    size_t a = s.find_first_not_of(" \t\r\n");
    if (a == std::string::npos) return "";
    return s.substr(a, s.find_last_not_of(" \t\r\n") - a + 1);
}

// Avatar codes look like "c3-h2-e1-n0-f1": only small letters, digits and dashes are kept, at most 40.
std::string cleanAvatar(const std::string& a) {
    std::string out;
    for (char c : a)
        if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-') out += c;
    return out.substr(0, 40);
}

// A name inside "quotes" in the CSV file: a quote is doubled, a line break becomes a space.
std::string csvSafe(const std::string& s) {
    std::string out;
    for (char c : s) out += c == '"' ? std::string("\"\"") : (c == '\n' || c == '\r') ? std::string(" ") : std::string(1, c);
    return out;
}

}  // namespace

std::string phaseName(Phase p) {
    switch (p) {
        case Phase::Lobby: return "lobby";
        case Phase::Intro: return "intro";
        case Phase::Practice: return "practice";
        case Phase::Ready: return "ready";
        case Phase::Play: return "play";
        case Phase::Results: return "results";
        case Phase::Finished: return "finished";
    }
    return "?";
}

Room::Room(std::string pin_, std::string key_, std::vector<const Game*> list, bool practice)
    : pin(std::move(pin_)), hostKey(std::move(key_)), lastActivity(Clock::now()), playlist(std::move(list)),
      practiceTries(practice) {}

// ---------------------------------------------------------------- lobby

// Adds a player and returns their id (or -1 when the room is full). Two "Ali"s become "Ali" and "Ali 2".
int Room::join(const std::string& rawName, const std::string& avatar, std::string& tokenOut) {
    if (players.size() >= MAX_PLAYERS) return -1;
    std::string name = cutUtf8(trim(rawName), MAX_NAME_BYTES);
    if (name.empty()) name = "Cloudy";
    std::string unique = name;
    for (int n = 2;; ++n) {
        bool taken = std::any_of(players.begin(), players.end(), [&](const auto& kv) { return kv.second.name == unique; });
        if (!taken) break;
        unique = name + " " + std::to_string(n);
    }
    Player& p = players[nextId];
    p.id = nextId++;
    p.name = unique;
    p.avatar = cleanAvatar(avatar);
    p.token = randomString("0123456789abcdef", 16);  // the phone sends it with every move, so nobody can play as someone else
    tokenOut = p.token;
    lastActivity = Clock::now();
    return p.id;
}

bool Room::kick(int playerId) { return phase == Phase::Lobby && players.erase(playerId) > 0; }  // lobby only, like the screen

// ---------------------------------------------------------------- host buttons

bool Room::start() {
    if (phase != Phase::Lobby || players.empty() || playlist.empty()) return false;
    beginIntro();
    return true;
}

bool Room::next() {
    if (phase != Phase::Results) return false;
    if (lastRound()) {
        phase = Phase::Finished;
        saveResults();
    } else {
        beginIntro();
    }
    return true;
}

bool Room::skip() { return advance(); }

// ---------------------------------------------------------------- phases

// The one place that knows the order of the phases. Used by the host's Skip button and by the timer (tick).
bool Room::advance() {
    switch (phase) {
        case Phase::Intro:    practiceTries ? beginPractice() : beginPlay(); return true;
        case Phase::Practice: beginReady(); return true;
        case Phase::Ready:    beginPlay(); return true;
        case Phase::Play:     endRound(); return true;
        default:              return false;  // the lobby, results and the end wait for the host
    }
}

// Called before every answer: when the current phase's time is up, move on. The lobby, results and the end
// have no timer, and advance() refuses them, so nothing happens there.
void Room::tick() {
    auto grace = std::chrono::milliseconds(phase == Phase::Play ? GRACE_MS : 0);
    if (Clock::now() >= phaseEnds + grace) advance();
}

void Room::beginIntro() {
    ++index;
    // Level: half "where the class is" (theta + 1, always a stretch), half a ramp from 3 to 8 over the match.
    double ramp = 3.0 + 5.0 * index / std::max<size_t>(1, playlist.size() - 1);
    level = std::clamp(static_cast<int>(std::lround(0.5 * (theta + 1.0) + 0.5 * ramp)), 1, 10);
    roundSeed = static_cast<uint32_t>(std::random_device{}());  // a new seed per round, shared by all players
    for (auto& [id, p] : players) {
        p.run.reset();
        p.practice.reset();
        p.gain = 0;
        p.roundRaw = 0;
    }
    phase = Phase::Intro;
    phaseEnds = Clock::now() + std::chrono::milliseconds(INTRO_MS);
    lastActivity = Clock::now();
}

void Room::beginPractice() {
    phase = Phase::Practice;
    phaseEnds = Clock::now() + std::chrono::milliseconds(PRACTICE_MS);
    for (auto& [id, p] : players) {
        p.practice = freshRun(true);
        p.practice->started = Clock::now();
    }
}

void Room::beginReady() {
    phase = Phase::Ready;
    phaseEnds = Clock::now() + std::chrono::milliseconds(READY_MS);
}

void Room::beginPlay() {
    phase = Phase::Play;
    phaseEnds = Clock::now() + std::chrono::seconds(game()->seconds());
    for (auto& [id, p] : players) {
        p.practice.reset();
        p.run = freshRun(false);
        p.run->started = Clock::now();
    }
}

// A new run of this round's game. Everyone gets the same seed, so everyone plays the same boards.
// The practice try mixes the seed (other boards, so the real round is still new) and uses an easy level.
std::unique_ptr<Run> Room::freshRun(bool practice) const {
    return practice ? game()->newRun(roundSeed ^ SEED_MIX, PRACTICE_LEVEL) : game()->newRun(roundSeed, level);
}

// Adds the round's points, re-ranks everyone and updates the class rating (theta) like an Elo rating.
void Room::endRound() {
    rankPlayers();
    double shareSum = 0;
    for (auto& [id, p] : players) {
        p.rankBefore = p.rank;
        p.roundRaw = p.run ? game()->finalRaw(*p.run) : 0;
        p.gain = points(p.run.get(), level);
        p.score += p.gain;
        shareSum += std::min(1.0, p.gain / 1000.0);  // for the rating, beating par counts as exactly par
    }
    rankPlayers();
    // Elo: E = the share of par we expected at this level, S = the share the class really got (0.5 if nobody played).
    // The 4 sets how fast E falls as the level rises above theta; 2.5 is how far one round can move theta.
    double S = players.empty() ? 0.5 : shareSum / players.size();
    double E = 1.0 / (1.0 + std::pow(10.0, (level - theta) / 4.0));
    thetaBefore = theta;
    theta = std::clamp(theta + 2.5 * (S - E), 1.0, 10.0);
    std::ostringstream line;
    line << (index + 1) << "," << game()->area() << "," << game()->name() << "," << level << ","
         << std::lround(S * 100) << "%," << thetaBefore << "," << theta;
    history.push_back(line.str());
    phase = Phase::Results;
    lastActivity = Clock::now();
}

// ---------------------------------------------------------------- points and ranks

// Points for a run: par = 1000 points, and no upper limit (beating par keeps paying).
long long Room::points(const Run* run, int atLevel) const {
    if (!run) return 0;
    double share = game()->finalRaw(*run) / std::max(0.5, game()->par(atLevel));
    return std::lround(1000.0 * std::max(share, 0.0));
}

// A player's live points in the current phase: the real round, the practice try, or 0 between rounds.
long long Room::roundPoints(const Player& p) const {
    if (phase == Phase::Play) return points(p.run.get(), level);
    if (phase == Phase::Practice) return points(p.practice.get(), PRACTICE_LEVEL);
    return 0;
}

// Everyone, best total score first; equal scores in name order.
std::vector<Player*> Room::byScore() {
    std::vector<Player*> list;
    for (auto& [id, p] : players) list.push_back(&p);
    std::sort(list.begin(), list.end(), [](const Player* a, const Player* b) {
        return a->score != b->score ? a->score > b->score : a->name < b->name;
    });
    return list;
}

// Rank 1, 2, 2, 4...: players with the same score share a rank.
void Room::rankPlayers() {
    std::vector<Player*> list = byScore();
    for (size_t i = 0; i < list.size(); ++i)
        list[i]->rank = (i > 0 && list[i]->score == list[i - 1]->score) ? list[i - 1]->rank : static_cast<int>(i) + 1;
}

// ---------------------------------------------------------------- moves

std::string Room::act(int playerId, const std::string& token, const Params& params) {
    tick();
    auto it = players.find(playerId);
    if (it == players.end() || it->second.token != token) return errorJson("not_in_room");
    if (phase != Phase::Play && phase != Phase::Practice) return errorJson("not_playing");
    Player& p = it->second;
    lastActivity = Clock::now();
    std::unique_ptr<Run>& run = phase == Phase::Practice ? p.practice : p.run;
    if (!run) {  // joined during the round (or the practice try): make the run now
        run = freshRun(phase == Phase::Practice);
        run->started = phaseEnds - std::chrono::milliseconds(phaseMs());  // a late joiner keeps the round's clock
    }
    if (get(params, "a") == "start") return game()->startJson(*run);
    return game()->act(*run, params);
}

// ---------------------------------------------------------------- results file

// Writes results/battle_<pin>_<date>_<time>.csv once, when the match ends: the final ranking, then one line per round.
void Room::saveResults() {
    if (saved) return;
    saved = true;
    rankPlayers();
    std::filesystem::create_directories("results");
    std::time_t t = std::time(nullptr);
    char stamp[32];
    std::strftime(stamp, sizeof stamp, "%Y%m%d_%H%M%S", std::localtime(&t));
    std::ofstream out("results/battle_" + pin + "_" + stamp + ".csv");
    out << "rank,name,score\n";
    for (const Player* p : byScore()) out << p->rank << ",\"" << csvSafe(p->name) << "\"," << p->score << "\n";
    out << "\nround,area,game,level,class_share_of_par,class_rating_before,class_rating_after\n";
    for (const auto& h : history) out << h << "\n";
}

// ---------------------------------------------------------------- JSON views

long long Room::msLeft() const {
    if (phase == Phase::Lobby || phase == Phase::Results || phase == Phase::Finished) return 0;
    return std::max<long long>(0, std::chrono::duration_cast<std::chrono::milliseconds>(phaseEnds - Clock::now()).count());
}

int Room::phaseMs() const {
    switch (phase) {
        case Phase::Intro: return INTRO_MS;
        case Phase::Practice: return PRACTICE_MS;
        case Phase::Ready: return READY_MS;
        case Phase::Play: return game() ? game()->seconds() * 1000 : 0;
        default: return 0;
    }
}

// The current game's menu entry plus this round's level, or null before the first round.
std::string Room::gameJson() const {
    const Game* g = game();
    return g ? gameInfo(*g).add("level", level).str() : "null";
}

// What the projector shows: the phase, the playlist, everyone's round points (best first) and the overall leaderboard.
std::string Room::hostJson() {
    tick();
    Json o;
    o.add("phase", phaseName(phase)).add("pin", pin).add("index", index).add("total", playlist.size())
     .add("msLeft", msLeft()).add("classRating", std::lround(theta * 10) / 10.0)  // one decimal, e.g. 5.3
     .add("classRatingBefore", std::lround(thetaBefore * 10) / 10.0).add("phaseMs", phaseMs())
     .add("practiceTries", practiceTries).raw("game", gameJson()).add("last", lastRound());

    std::vector<std::string> list;
    for (const Game* g : playlist) list.push_back(Json().add("id", g->id()).add("name", g->name()).str());
    o.raw("playlist", jarr(list));

    // This round: live points while playing, the points just won on the results screen.
    bool live = phase == Phase::Play || phase == Phase::Practice;
    std::vector<std::pair<long long, const Player*>> order;
    for (const auto& [id, p] : players) order.push_back({live ? roundPoints(p) : p.gain, &p});
    std::stable_sort(order.begin(), order.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
    std::vector<std::string> rows;
    for (const auto& [pts, p] : order)
        rows.push_back(Json().add("id", p->id).add("name", p->name).add("av", p->avatar).add("round", pts)
                             .add("score", p->score).add("rank", p->rank).add("move", p->rankBefore - p->rank).str());
    o.raw("players", jarr(rows));

    std::vector<std::string> leaders;  // the whole match, by total score
    for (const Player* p : byScore())
        leaders.push_back(Json().add("name", p->name).add("av", p->avatar).add("score", p->score).add("gain", p->gain)
                                .add("rank", p->rank).add("move", p->rankBefore - p->rank).str());
    o.raw("leaders", jarr(leaders));
    return o.str();
}

// What one phone shows: its own score and rank, the game, live points; the missed answer and the podium at the end.
std::string Room::playerJson(int playerId, const std::string& token) {
    tick();
    auto it = players.find(playerId);
    if (it == players.end() || it->second.token != token) return errorJson("not_in_room");
    const Player& me = it->second;
    Json o;
    o.add("phase", phaseName(phase)).add("index", index).add("total", playlist.size()).add("msLeft", msLeft())
     .add("name", me.name).add("av", me.avatar).add("score", me.score).add("gain", me.gain).add("rank", me.rank)
     .add("move", me.rankBefore - me.rank).add("players", players.size()).raw("game", gameJson())
     .add("phaseMs", phaseMs()).add("live", roundPoints(me));
    if (phase == Phase::Results && me.run) {
        std::string answer = game()->reveal(*me.run);
        if (!answer.empty()) o.add("reveal", answer);
    }
    if (phase == Phase::Finished) {
        std::vector<std::string> top;  // the podium
        for (const Player* p : byScore()) {
            if (top.size() == 3) break;
            top.push_back(Json().add("name", p->name).add("av", p->avatar).add("score", p->score).str());
        }
        o.raw("top", jarr(top));
    }
    return o.str();
}
