# Build the FlexiKeys Brain Battle server:  make
CXX      ?= g++
CXXFLAGS ?= -std=c++17 -O2 -Wall -Wextra -pthread
SRC = src/main.cpp src/room.cpp src/games_list.cpp src/games_memory.cpp src/games_reasoning.cpp \
      src/games_flex.cpp src/games_speed.cpp src/games_language.cpp src/games_math.cpp src/auth.cpp

battle: $(SRC) src/*.hpp
	$(CXX) $(CXXFLAGS) $(SRC) -o battle

clean:
	rm -f battle
