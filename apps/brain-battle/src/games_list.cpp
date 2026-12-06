// games_list.cpp — the menu of all 12 games, two per skill area.
// Each games_*.cpp file hides its classes and offers one make...() function; this file puts them in a list.
#include "games.hpp"

std::unique_ptr<Game> makeInOrder();
std::unique_ptr<Game> makeCardPairs();
std::unique_ptr<Game> makeSlidingPuzzle();
std::unique_ptr<Game> makeWaterPipes();
std::unique_ptr<Game> makeEbbAndFlow();
std::unique_ptr<Game> makeMirrorMaze();
std::unique_ptr<Game> makeTapTheStar();
std::unique_ptr<Game> makeCloudyFlock();
std::unique_ptr<Game> makeCloudle();
std::unique_ptr<Game> makeWordGrid();
std::unique_ptr<Game> makeQuickCalc();
std::unique_ptr<Game> makeMathSprint();

// Built once, the first time it is called (a function-local static), then shared by every room.
const std::vector<std::unique_ptr<Game>>& allGames() {
    static std::vector<std::unique_ptr<Game>> games = [] {
        std::vector<std::unique_ptr<Game>> g;
        g.push_back(makeInOrder());       g.push_back(makeCardPairs());     // Memory
        g.push_back(makeSlidingPuzzle()); g.push_back(makeWaterPipes());    // Reasoning
        g.push_back(makeEbbAndFlow());    g.push_back(makeMirrorMaze());    // Flexibility
        g.push_back(makeTapTheStar());    g.push_back(makeCloudyFlock());   // Speed & Attention
        g.push_back(makeCloudle());       g.push_back(makeWordGrid());      // Language
        g.push_back(makeQuickCalc());     g.push_back(makeMathSprint());     // Math
        return g;
    }();
    return games;
}

const Game* findGame(const std::string& id) {
    for (const auto& g : allGames())
        if (g->id() == id) return g.get();
    return nullptr;
}

Json gameInfo(const Game& g) {
    return Json().add("id", g.id()).add("name", g.name()).add("area", g.area()).add("rules", g.rules())
                 .add("seconds", g.seconds());
}
