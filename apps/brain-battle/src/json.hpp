// json.hpp — a tiny helper that turns C++ values into JSON text.
// We build JSON by hand (no library) so every byte the server sends is our own code.
#pragma once
#include <string>
#include <vector>

// Escapes a string and wraps it in quotes: He said "hi" -> "He said \"hi\""
inline std::string jstr(const std::string& s) {
    std::string out = "\"";
    for (unsigned char c : s) {
        switch (c) {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n";  break;
            case '\r': out += "\\r";  break;
            case '\t': out += "\\t";  break;
            default:
                if (c < 0x20) {            // other control characters are dropped
                    continue;
                }
                out += static_cast<char>(c);
        }
    }
    return out + "\"";
}

inline std::string jbool(bool b) { return b ? "true" : "false"; }

// Joins already-encoded JSON values into an array: ["a","b"] -> [ "a","b" ]
inline std::string jarr(const std::vector<std::string>& items) {
    std::string out = "[";
    for (size_t i = 0; i < items.size(); ++i) {
        if (i) out += ",";
        out += items[i];
    }
    return out + "]";
}
