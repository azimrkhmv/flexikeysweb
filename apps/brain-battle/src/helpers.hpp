// helpers.hpp — small helpers that every file uses: the Json builder, number parsing and random strings.
// We write the JSON ourselves (no library), so every byte the server sends is our own code.
#pragma once
#include <map>
#include <random>
#include <sstream>
#include <string>
#include <string_view>
#include <type_traits>
#include <vector>

// The parameters of one web request, e.g. {"a": "flip", "v": "3"}.
using Params = std::map<std::string, std::string>;

// ---------------------------------------------------------------- JSON

// Adds text to `out` as a JSON string, in quotes, with " and \ escaped: He said "hi" -> "He said \"hi\"".
inline void appendJstr(std::string& out, const std::string& s) {
    out += '"';
    for (unsigned char c : s) {
        switch (c) {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n";  break;
            case '\r': out += "\\r";  break;
            case '\t': out += "\\t";  break;
            default:
                if (c >= 0x20) out += static_cast<char>(c);  // other control characters are dropped
        }
    }
    out += '"';
}

// The same, as a new string.
inline std::string jstr(const std::string& s) {
    std::string out;
    appendJstr(out, s);
    return out;
}

// true / false as JSON.
inline std::string jbool(bool b) { return b ? "true" : "false"; }

// A decimal number as JSON, without useless zeros: 12.0 -> 12, 12.5 -> 12.5 (up to 6 decimals).
inline std::string jnum(double v) {
    std::string s = std::to_string(v);  // always has 6 decimals, e.g. "12.500000"
    s.erase(s.find_last_not_of('0') + 1);
    if (s.back() == '.') s.pop_back();
    return s == "-0" ? "0" : s;
}

// Values that are already JSON, joined into an array: {"1", "\"a\""} -> [1,"a"].
inline std::string jarr(const std::vector<std::string>& items) {
    std::string out = "[";
    for (size_t i = 0; i < items.size(); ++i) {
        if (i) out += ',';
        out += items[i];
    }
    return out + "]";
}

// Builds one JSON object, one field at a time, so the code reads like a list of fields:
// Json().add("pin", pin).add("index", 3).raw("game", gameJson).str()  ->  {"pin":"123456","index":3,"game":{...}}
// Keys are always names from our own code ("pin", "score", a card number), never text a player typed,
// so they are written as they are; values that are text always go through appendJstr.
class Json {
public:
    Json& add(std::string_view key, const std::string& value) { appendJstr(field(key), value); return *this; }
    Json& add(std::string_view key, const char* value) { return add(key, std::string(value)); }  // text, not a bool
    Json& add(std::string_view key, char value) { return add(key, std::string(1, value)); }       // 'y' -> "y"
    Json& add(std::string_view key, bool value) { field(key) += value ? "true" : "false"; return *this; }
    Json& add(std::string_view key, double value) { field(key) += jnum(value); return *this; }
    // Any whole number (int, long long, size_t...). One template, so the compiler never has to guess.
    template <class T, std::enable_if_t<std::is_integral_v<T> && !std::is_same_v<T, bool> && !std::is_same_v<T, char>, int> = 0>
    Json& add(std::string_view key, T value) { field(key) += std::to_string(value); return *this; }
    // A value that is already JSON: an array, another object, or null.
    Json& raw(std::string_view key, const std::string& json) { field(key) += json; return *this; }
    // The finished object. Call it last: it hands its text over (std::move) instead of copying it.
    std::string str() {
        body += '}';
        return std::move(body);
    }

private:
    std::string body = "{";  // the object so far, without the closing }

    // Writes `,"key":` (no comma before the first field) and returns the text, ready for the value.
    std::string& field(std::string_view key) {
        if (body.size() > 1) body += ',';
        body += '"';
        body += key;
        body += "\":";
        return body;
    }
};

// The answer for a refused request: {"error":"<code>"}. The web pages show a message for each code.
inline std::string errorJson(const std::string& code) { return Json().add("error", code).str(); }

// A list of whole numbers as a JSON array: {1,2,3} -> [1,2,3].
inline std::string intList(const std::vector<int>& v) {
    std::string out = "[";
    for (size_t i = 0; i < v.size(); ++i) {
        if (i) out += ',';
        out += std::to_string(v[i]);
    }
    return out + "]";
}

// ---------------------------------------------------------------- reading requests

// "a,b,c" -> {"a","b","c"}. An empty text gives an empty list.
inline std::vector<std::string> splitCommas(const std::string& s) {
    std::vector<std::string> out;
    std::stringstream ss(s);
    std::string part;
    while (std::getline(ss, part, ',')) out.push_back(part);
    return out;
}

// "1,2,3" -> {1,2,3}. A part that is not a number becomes -1, which every game refuses as a move.
inline std::vector<int> parseInts(const std::string& s) {
    std::vector<int> out;
    for (const std::string& part : splitCommas(s)) {
        try {
            out.push_back(std::stoi(part));
        } catch (...) {
            out.push_back(-1);
        }
    }
    return out;
}

// The first number in "4,5" (4), or -1 when there is none ("").
inline int firstInt(const std::string& s) {
    std::vector<int> v = parseInts(s);
    return v.empty() ? -1 : v[0];
}

// The value of one request parameter, or "" if it is missing.
inline std::string get(const Params& p, const std::string& key) {
    auto it = p.find(key);
    return it == p.end() ? "" : it->second;
}

// ---------------------------------------------------------------- random text

// `length` random characters from `alphabet`: room PINs ("0123456789", 6), host keys and player tokens (hex).
// These must be hard to guess, so they come from the computer's true randomness, not from a round's seed.
inline std::string randomString(const std::string& alphabet, int length) {
    static std::mt19937_64 rng(std::random_device{}());
    std::string s;
    for (int i = 0; i < length; ++i) s += alphabet[rng() % alphabet.size()];
    return s;
}
