// main.cpp — the web server. The projector and the phones talk to it over plain HTTP.
// It serves the pages in public/ and the /api/... routes; each route finds the room by its PIN and calls Room.
//
//   Build:  make
//   Run:    ./battle 8080      (from this folder, so it finds public/ and data/)
//
// Parts of this code were written and simplified with help from Claude (Anthropic). The team reviewed it and can
// explain most parts of it.
//
#include <iostream>
#include <memory>
#include <mutex>

#include "../third_party/httplib.h"
#include "games.hpp"
#include "helpers.hpp"
#include "room.hpp"

namespace {

// Many phones send requests at the same time, each on its own thread. One lock for all rooms keeps it simple:
// a request holds it for well under a millisecond, so even a full class never waits noticeably.
std::mutex lock;
std::map<std::string, std::unique_ptr<Room>> rooms;  // PIN -> room

const size_t MAX_ROUNDS = 24;
const auto ROOM_LIFETIME = std::chrono::hours(3);  // a room nobody has used for 3 hours is deleted

// Sends a JSON answer. "no-store" stops phones from showing an old, cached game state.
void sendJson(httplib::Response& res, const std::string& body, int status = 200) {
    res.status = status;
    res.set_header("Cache-Control", "no-store");
    res.set_content(body, "application/json; charset=utf-8");
}

void sendError(httplib::Response& res, int status, const std::string& code) { sendJson(res, errorJson(code), status); }

// A number from a request, or `fallback` when it is not a number (bad input never crashes the server).
int toInt(const std::string& s, int fallback) {
    try {
        return std::stoi(s);
    } catch (...) {
        return fallback;
    }
}

// The room for the request's PIN, or nullptr. Host buttons also need the secret host key, so a player can't press them.
Room* findRoom(const httplib::Request& req, bool needHostKey) {
    auto it = rooms.find(req.get_param_value("pin"));
    if (it == rooms.end()) return nullptr;
    if (needHostKey && req.get_param_value("key") != it->second->hostKey) return nullptr;
    return it->second.get();
}

// Deletes rooms nobody has used for 3 hours, so the server's memory never fills up. Runs when a room is created.
void cleanUp() {
    auto now = Clock::now();
    for (auto it = rooms.begin(); it != rooms.end();) {
        if (now - it->second->lastActivity > ROOM_LIFETIME) it = rooms.erase(it);
        else ++it;
    }
}

// The request's parameters as our own Params map, so the games never depend on the web library.
Params paramsOf(const httplib::Request& req) {
    Params p;
    for (const auto& [k, v] : req.params) p[k] = v;
    return p;
}

}  // namespace

int main(int argc, char* argv[]) {
    int port = argc > 1 ? toInt(argv[1], 8080) : 8080;
    std::string publicDir = argc > 2 ? argv[2] : "public";
    std::string dataDir = argc > 3 ? argv[3] : "data";

    if (!loadWords(dataDir)) {
        std::cerr << "Can't read the word list in " << dataDir << "/\n";
        return 1;
    }
    httplib::Server server;
    // Every phone keeps its connection open between polls, and each open connection holds one worker thread.
    // The default is only 8 threads (= 8 phones), so give the class plenty and close idle connections fast.
    server.new_task_queue = [] { return new httplib::ThreadPool(96); };
    server.set_keep_alive_timeout(2);
    if (!server.set_mount_point("/", publicDir)) {
        std::cerr << "Can't find the web pages folder: " << publicDir << "\n";
        return 1;
    }
    server.Get("/host", [](const httplib::Request&, httplib::Response& res) { res.set_redirect("/host.html"); });

    // The game menu for the host's picker.
    server.Get("/api/games", [](const httplib::Request&, httplib::Response& res) {
        std::vector<std::string> list;
        for (const auto& g : allGames()) list.push_back(gameInfo(*g).str());
        sendJson(res, jarr(list));
    });

    // ---- big screen (host)
    server.Post("/api/host/create", [](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> guard(lock);
        cleanUp();
        std::vector<const Game*> playlist;  // "stars,pipes,ebb" -> the games, unknown names skipped
        for (const std::string& id : splitCommas(req.get_param_value("games"))) {
            if (playlist.size() == MAX_ROUNDS) break;
            if (const Game* g = findGame(id)) playlist.push_back(g);
        }
        if (playlist.empty()) return sendError(res, 400, "no_games");
        std::string pin;
        do pin = randomString("0123456789", 6);
        while (rooms.count(pin));
        std::string key = randomString("0123456789abcdef", 24);  // only the host's screen knows it
        bool practice = req.get_param_value("practice") == "1";  // a 20-second try before each round
        rooms[pin] = std::make_unique<Room>(pin, key, playlist, practice);
        std::cout << "Room " << pin << " created with " << playlist.size() << " rounds"
                  << (practice ? " (practice tries on)" : "") << "\n";
        sendJson(res, Json().add("pin", pin).add("key", key).str());
    });

    server.Get("/api/host/state", [](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> guard(lock);
        Room* room = findRoom(req, true);
        if (!room) return sendError(res, 404, "no_room");
        sendJson(res, room->hostJson());
    });

    server.Post(R"(/api/host/(start|next|skip|kick))", [](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> guard(lock);
        Room* room = findRoom(req, true);
        if (!room) return sendError(res, 404, "no_room");
        std::string action = req.matches[1];
        bool ok = action == "start" ? room->start()
                : action == "next"  ? room->next()
                : action == "skip"  ? room->skip()
                                    : room->kick(toInt(req.get_param_value("id"), -1));
        if (!ok) return sendError(res, 409, "not_now");
        sendJson(res, room->hostJson());
    });

    // ---- phones (players)
    server.Post("/api/join", [](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> guard(lock);
        Room* room = findRoom(req, false);
        if (!room) return sendError(res, 404, "wrong_pin");
        std::string token;
        int id = room->join(req.get_param_value("name"), req.get_param_value("av"), token);
        if (id < 0) return sendError(res, 409, "room_full");
        sendJson(res, Json().add("id", id).add("token", token).str());
    });

    server.Get("/api/state", [](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> guard(lock);
        Room* room = findRoom(req, false);
        if (!room) return sendError(res, 404, "no_room");
        sendJson(res, room->playerJson(toInt(req.get_param_value("id"), -1), req.get_param_value("token")));
    });

    server.Post("/api/act", [](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> guard(lock);
        Room* room = findRoom(req, false);
        if (!room) return sendError(res, 404, "no_room");
        sendJson(res, room->act(toInt(req.get_param_value("id"), -1), req.get_param_value("token"), paramsOf(req)));
    });

    void addAuthRoutes(httplib::Server& server);  // sign up and log in for the host page, in auth.cpp
    addAuthRoutes(server);
    std::cout << "FlexiKeys Brain Battle is running.\n"
              << "  Big screen: http://<this-computer>:" << port << "/host.html\n"
              << "  Phones:     http://<this-computer>:" << port << "/\n";
    if (!server.listen("0.0.0.0", port)) {
        std::cerr << "Port " << port << " is busy or not allowed.\n";
        return 1;
    }
}
