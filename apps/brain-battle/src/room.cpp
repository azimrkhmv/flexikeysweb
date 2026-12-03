// room.cpp — the rules of a live match.
#include "room.hpp"

#include <algorithm>
#include <cmath>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <random>
#include <sstream>

#include "json.hpp"

namespace {

const int INTRO_MS = 9000;   // rules card + 3-2-1
const int GRACE_MS = 1500;   // moves that were on their way when the time ran out still count
const int PRACTICE_MS = 20000;  // the practice try
const int READY_MS = 10000;     // the break between the practice try and the real round
const int PRACTICE_LEVEL = 3;   // easy-to-medium, whatever the class level is

std::string randomHex(int length) {
    static std::mt19937_64 rng(std::random_device{}());
    std::string s;
    for (int i = 0; i < length; ++i) s += "0123456789abcdef"[rng() % 16];
    return s;
}

std::string cutUtf8(const std::string& s, size_t maxBytes) {
    if (s.size() <= maxBytes) return s;
    size_t end = maxBytes;
    while (end > 0 && (static_cast<unsigned char>(s[end]) & 0xC0) == 0x80) --end;
    return s.substr(0, end);
}

std::string trim(const std::string& s) {
    size_t a = s.find_first_not_of(" \t\r\n");
    if (a == std::string::npos) return "";
    return s.substr(a, s.find_last_not_of(" \t\r\n") - a + 1);
}

// Avatar codes look like "c3-h2-e1-n0-f1": only small letters, digits and dashes are kept.
std::string cleanAvatar(const std::string& a) {
    std::string out;
    for (char c : a)
        if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-') out += c;
    return out.substr(0, 40);
}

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

int Room::join(const std::string& rawName, const std::string& avatar, std::string& tokenOut) {
    if (players.size() >= 80) return -1;
    std::string name = cutUtf8(trim(rawName), 24);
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
    p.token = randomHex(16);
    tokenOut = p.token;
    lastActivity = Clock::now();
    return p.id;
}

bool Room::kick(int playerId) { return players.erase(playerId) > 0; }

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

bool Room::skip() {
    if (phase == Phase::Intro) practiceTries ? beginPractice() : beginPlay();
    else if (phase == Phase::Practice) beginReady();
    else if (phase == Phase::Ready) beginPlay();
    else if (phase == Phase::Play) endRound();
    else return false;
    return true;
}

// ---------------------------------------------------------------- rounds

void Room::beginIntro() {
    ++index;
    // Level: half "where the class is" (theta + 1, always a stretch), half a ramp from 3 to 8 over the match.
    double ramp = 3.0 + 5.0 * index / std::max<size_t>(1, playlist.size() - 1);
    level = std::clamp(static_cast<int>(std::lround(0.5 * (theta + 1.0) + 0.5 * ramp)), 1, 10);
    roundSeed = static_cast<uint32_t>(std::random_device{}());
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

// The practice try uses other boards (a different seed) at an easy level, so the real round is still new.
void Room::beginPractice() {
    phase = Phase::Practice;
    phaseEnds = Clock::now() + std::chrono::milliseconds(PRACTICE_MS);
    for (auto& [id, p] : players) {
        p.practice = game()->newRun(roundSeed ^ 0x9E3779B9u, PRACTICE_LEVEL);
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
    // Everyone gets the same seed, so everyone plays the same boards.
    for (auto& [id, p] : players) {
        p.practice.reset();
        p.run = game()->newRun(roundSeed, level);
        p.run->started = Clock::now();
    }
}

void Room::tick() {
    auto now = Clock::now();
    if (phase == Phase::Intro && now >= phaseEnds) practiceTries ? beginPractice() : beginPlay();
    if (phase == Phase::Practice && now >= phaseEnds) beginReady();
    if (phase == Phase::Ready && now >= phaseEnds) beginPlay();
    if (phase == Phase::Play && now >= phaseEnds + std::chrono::milliseconds(GRACE_MS)) endRound();
}

long long Room::points(const Run* run, int atLevel) const {
    if (!run) return 0;
    double share = game()->finalRaw(*run) / std::max(0.5, game()->par(atLevel));
    return std::lround(1000.0 * std::max(share, 0.0));  // par = 1000 points, no upper limit: beating par keeps paying
}

long long Room::livePoints(const Player& p) const { return points(p.run.get(), level); }

void Room::rankPlayers() {
    std::vector<Player*> list;
    for (auto& [id, p] : players) list.push_back(&p);
    std::sort(list.begin(), list.end(), [](Player* a, Player* b) {
        return a->score != b->score ? a->score > b->score : a->name < b->name;
    });
    for (size_t i = 0; i < list.size(); ++i)
        list[i]->rank = (i > 0 && list[i]->score == list[i - 1]->score) ? list[i - 1]->rank : static_cast<int>(i) + 1;
}

void Room::endRound() {
    rankPlayers();
    double shareSum = 0;
    for (auto& [id, p] : players) {
        p.rankBefore = p.rank;
        p.roundRaw = p.run ? game()->finalRaw(*p.run) : 0;
        p.gain = livePoints(p);
        p.score += p.gain;
        shareSum += std::min(1.0, p.gain / 1000.0);
    }
    rankPlayers();
    // Elo update: E = expected share of par for a round at this level, S = what the class really got.
    double S = players.empty() ? 0.5 : shareSum / players.size();
    double E = 1.0 / (1.0 + std::pow(10.0, (level - theta) / 4.0));
    double before = theta;
    thetaBefore = theta;
    theta = std::clamp(theta + 2.5 * (S - E), 1.0, 10.0);
    std::ostringstream line;
    line << (index + 1) << "," << game()->area() << "," << game()->name() << "," << level << ","
         << std::lround(S * 100) << "%," << before << "," << theta;
    history.push_back(line.str());
    phase = Phase::Results;
    lastActivity = Clock::now();
}

// ---------------------------------------------------------------- moves

std::string Room::act(int playerId, const std::string& token, const Params& params) {
    tick();
    auto it = players.find(playerId);
    if (it == players.end() || it->second.token != token) return "{\"error\":\"not_in_room\"}";
    if (phase != Phase::Play && phase != Phase::Practice) return "{\"error\":\"not_playing\"}";
    Player& p = it->second;
    lastActivity = Clock::now();
    // Joined during the round (or the practice try): make the run now.
    std::unique_ptr<Run>& run = phase == Phase::Practice ? p.practice : p.run;
    if (!run) {
        run = phase == Phase::Practice ? game()->newRun(roundSeed ^ 0x9E3779B9u, PRACTICE_LEVEL)
                                         : game()->newRun(roundSeed, level);
        run->started = phaseEnds - std::chrono::milliseconds(phaseMs());  // a late joiner keeps the round's clock
    }
    if (get(params, "a") == "start") return game()->startJson(*run);
    return game()->act(*run, params);
}

// ---------------------------------------------------------------- results file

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
    std::vector<const Player*> list;
    for (const auto& [id, p] : players) list.push_back(&p);
    std::sort(list.begin(), list.end(), [](const Player* a, const Player* b) { return a->rank < b->rank; });
    for (const Player* p : list) out << p->rank << ",\"" << csvSafe(p->name) << "\"," << p->score << "\n";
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

std::string Room::gameJson() const {
    const Game* g = game();
    if (!g) return "null";
    return "{\"id\":" + jstr(g->id()) + ",\"name\":" + jstr(g->name()) + ",\"area\":" + jstr(g->area()) +
           ",\"rules\":" + jstr(g->rules()) + ",\"seconds\":" + std::to_string(g->seconds()) +
           ",\"level\":" + std::to_string(level) + "}";
}

std::string Room::hostJson() {
    tick();
    std::ostringstream o;
    o << "{\"phase\":" << jstr(phaseName(phase)) << ",\"pin\":" << jstr(pin) << ",\"index\":" << index
      << ",\"total\":" << playlist.size() << ",\"msLeft\":" << msLeft() << ",\"classRating\":" << std::lround(theta * 10) / 10.0
      << ",\"classRatingBefore\":" << std::lround(thetaBefore * 10) / 10.0
      << ",\"phaseMs\":" << phaseMs() << ",\"practiceTries\":" << jbool(practiceTries)
      << ",\"game\":" << gameJson() << ",\"last\":" << jbool(lastRound());

    std::vector<std::string> list;
    for (const auto& g : playlist) list.push_back("{\"id\":" + jstr(g->id()) + ",\"name\":" + jstr(g->name()) + "}");
    o << ",\"playlist\":" << jarr(list);

    // Everyone, with live points during a round.
    std::vector<const Player*> ps;
    for (const auto& [id, p] : players) ps.push_back(&p);
    bool playing = phase == Phase::Play, practising = phase == Phase::Practice;
    std::vector<std::pair<long long, const Player*>> order;
    for (const Player* p : ps)
        order.push_back({playing ? livePoints(*p) : practising ? points(p->practice.get(), PRACTICE_LEVEL) : p->gain, p});
    std::stable_sort(order.begin(), order.end(), [](const auto& a, const auto& b) { return a.first > b.first; });
    std::vector<std::string> rows;
    for (const auto& [pts, p] : order)
        rows.push_back("{\"id\":" + std::to_string(p->id) + ",\"name\":" + jstr(p->name) + ",\"av\":" + jstr(p->avatar) +
                       ",\"round\":" + std::to_string(pts) + ",\"score\":" + std::to_string(p->score) +
                       ",\"rank\":" + std::to_string(p->rank) + ",\"move\":" + std::to_string(p->rankBefore - p->rank) + "}");
    o << ",\"players\":" << jarr(rows);

    // Overall leaderboard (by total score).
    std::vector<const Player*> board = ps;
    std::sort(board.begin(), board.end(), [](const Player* a, const Player* b) {
        return a->score != b->score ? a->score > b->score : a->name < b->name;
    });
    std::vector<std::string> leaders;
    for (const Player* p : board)
        leaders.push_back("{\"name\":" + jstr(p->name) + ",\"av\":" + jstr(p->avatar) + ",\"score\":" +
                          std::to_string(p->score) + ",\"gain\":" + std::to_string(p->gain) + ",\"rank\":" +
                          std::to_string(p->rank) + ",\"move\":" + std::to_string(p->rankBefore - p->rank) + "}");
    o << ",\"leaders\":" << jarr(leaders);
    return o.str() + "}";
}

std::string Room::playerJson(int playerId, const std::string& token) {
    tick();
    auto it = players.find(playerId);
    if (it == players.end() || it->second.token != token) return "{\"error\":\"not_in_room\"}";
    const Player& me = it->second;
    std::ostringstream o;
    o << "{\"phase\":" << jstr(phaseName(phase)) << ",\"index\":" << index << ",\"total\":" << playlist.size()
      << ",\"msLeft\":" << msLeft() << ",\"name\":" << jstr(me.name) << ",\"av\":" << jstr(me.avatar)
      << ",\"score\":" << me.score << ",\"gain\":" << me.gain << ",\"rank\":" << me.rank
      << ",\"move\":" << (me.rankBefore - me.rank) << ",\"players\":" << players.size() << ",\"game\":" << gameJson()
      << ",\"phaseMs\":" << phaseMs()
      << ",\"live\":" << (phase == Phase::Play       ? livePoints(me)
                          : phase == Phase::Practice ? points(me.practice.get(), PRACTICE_LEVEL)
                                                     : 0);
    if (phase == Phase::Results && me.run) {
        std::string answer = game()->reveal(*me.run);
        if (!answer.empty()) o << ",\"reveal\":" << jstr(answer);
    }
    if (phase == Phase::Finished) {
        std::vector<const Player*> board;
        for (const auto& [id, p] : players) board.push_back(&p);
        std::sort(board.begin(), board.end(), [](const Player* a, const Player* b) { return a->rank < b->rank; });
        std::vector<std::string> top;
        for (const Player* p : board) {
            if (top.size() == 3) break;
            top.push_back("{\"name\":" + jstr(p->name) + ",\"av\":" + jstr(p->avatar) + ",\"score\":" + std::to_string(p->score) + "}");
        }
        o << ",\"top\":" << jarr(top);
    }
    return o.str() + "}";
}
