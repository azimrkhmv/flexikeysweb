// auth.cpp — sign up and log in for the host page.
// Accounts are saved in a plain text file, results/users.txt, one account per line:
//     email fingerprint
// We never save the password itself, only a "fingerprint" made from it (see fingerprint() below).
// The host page sends people to login.html first; after logging in they can create a game.
#include <cctype>
#include <filesystem>
#include <fstream>
#include <functional>
#include <mutex>
#include <string>

#include "../third_party/httplib.h"
#include "helpers.hpp"

namespace {

const std::string USERS_FILE = "results/users.txt";  // results/ is never uploaded to GitHub (see .gitignore)
std::mutex fileLock;  // two people signing up at the same moment must not write into the file at the same time

// Turns email + password into a long number. The same input always gives the same number, but you cannot get
// the password back from the number. So someone who opens users.txt still does not see any password.
// (std::hash is simple, not bank-level security: real websites use a slow hash like bcrypt.)
std::string fingerprint(const std::string& email, const std::string& password) {
    return std::to_string(std::hash<std::string>{}(email + ":" + password));
}

// A simple email check: not too long, no spaces, something before the @ and a dot after it.
bool validEmail(const std::string& email) {
    if (email.size() > 100) return false;
    for (char c : email)
        if (std::isspace(static_cast<unsigned char>(c))) return false;  // a space or a new line would break the file
    size_t at = email.find('@');
    return at != std::string::npos && at > 0 && email.find('.', at) != std::string::npos;
}

// Reads users.txt line by line and returns the fingerprint saved for this email, or "" if there is none.
std::string savedFingerprint(const std::string& email) {
    std::ifstream file(USERS_FILE);
    std::string savedEmail, savedPrint;
    while (file >> savedEmail >> savedPrint)
        if (savedEmail == email) return savedPrint;
    return "";  // no account with this email (or no file yet)
}

// Sends a JSON answer with an HTTP status: 200 OK, 400 bad input, 401 wrong login, 409 already taken, 500 server problem.
void reply(httplib::Response& res, int status, const std::string& json) {
    res.status = status;
    res.set_content(json, "application/json; charset=utf-8");
}

}  // namespace

// Adds the two web routes. main.cpp calls this once, before the server starts.
void addAuthRoutes(httplib::Server& server) {
    // Sign up: check the email and the password, then add one line to the end of users.txt.
    server.Post("/api/register", [](const httplib::Request& req, httplib::Response& res) {
        std::string email = req.get_param_value("email");
        std::string password = req.get_param_value("password");
        if (!validEmail(email)) return reply(res, 400, errorJson("bad_email"));
        if (password.size() < 6) return reply(res, 400, errorJson("short_password"));
        std::lock_guard<std::mutex> guard(fileLock);
        if (savedFingerprint(email) != "") return reply(res, 409, errorJson("email_taken"));
        std::filesystem::create_directories("results");
        std::ofstream file(USERS_FILE, std::ios::app);  // app = add at the end, keep the accounts already there
        file << email << " " << fingerprint(email, password) << "\n";
        if (!file) return reply(res, 500, errorJson("cant_save"));
        reply(res, 200, Json().add("ok", true).str());
    });

    // Log in: make the fingerprint again from what was typed, and compare it with the saved one.
    server.Post("/api/login", [](const httplib::Request& req, httplib::Response& res) {
        std::string email = req.get_param_value("email");
        std::string password = req.get_param_value("password");
        std::lock_guard<std::mutex> guard(fileLock);
        std::string saved = savedFingerprint(email);
        // The same answer for "no such email" and "wrong password", so nobody can find out which emails have accounts.
        if (saved == "" || saved != fingerprint(email, password)) return reply(res, 401, errorJson("wrong_login"));
        reply(res, 200, Json().add("ok", true).add("email", email).str());
    });
}

// Written by Rahimov Azimbek with help from Claude (Anthropic); reviewed by the author.
