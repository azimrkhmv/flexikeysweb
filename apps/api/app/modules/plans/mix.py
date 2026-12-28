"""The games of the coming days, once the child's levels are known (B239). Pure calculation, no database.

A copy of apps/web/src/lib/mix.ts. The family's goals choose the plan's games (engine.py); this decides which game comes
when, by what the child can do now: about half of the games practise the areas with the lowest levels, about half come
from the strongest ones, and a day ends with something the child is good at. Fixed rules, no AI and no chance: the same
levels give the same days. tests/test_plan_mix.py proves that both give the same days for every case in mix_cases.json.
"""

from collections.abc import Mapping, Sequence

from app.modules.play.skill import AREA_OF, game_level

KNOWN_TRIES = 3  # an area is known after this many clean tries, or once an adult picked its level
MIN_AREAS = 3  # with fewer known areas there is little to compare: the plan stays as the goals made it
KINDS = 3  # different games of one area: enough for a change, few enough for the child to get to know them

# What an area brings when the goals name fewer than three of its games: first the one the child knows from the starting
# test, then two that need only single presses and no reading. Speed is left out: it is open to some children only, and
# never planned (games spec §7.1). The areas are in the order in which people see them.
AREA_GAMES: dict[str, tuple[str, ...]] = {
    "attention": ("odd_one_out", "find_same", "scene"),
    "memory": ("missing", "card_pairs", "sequence"),
    "flexibility": ("opposite", "sort", "switch_sort"),
    "reasoning": ("next_pattern", "shadow_match", "puzzle"),
    "literacy": ("listen_pick", "do_what_i_say", "rhyme"),
    "numeracy": ("count", "more_less", "number_line"),
}
# Whose turn it is in a half with one, two or three areas: the first area gets every second turn of three.
TURNS: tuple[tuple[int, ...], ...] = ((), (0,), (0, 1), (0, 1, 0, 2))


def known_levels(skills: Mapping[str, tuple[float, int, float | None]]) -> dict[str, int]:
    """The game level (1-10) of every area that is known. For each area: θ, its clean tries, and the θ that an adult's
    level gave (`aim`)."""
    return {
        a: game_level(theta if aim is None else aim)
        for a, (theta, n, aim) in ((a, skills[a]) for a in AREA_GAMES if a in skills)
        if n >= KNOWN_TRIES or aim is not None
    }


def halves(levels: Mapping[str, int], goal_games: Sequence[str], only_goals: bool) -> tuple[list[str], list[str]]:
    """The areas to practise and the strong ones, each in the order of their turns: an area of a goal comes before the
    others."""
    known = [a for a in AREA_GAMES if a in levels]
    if len(known) < MIN_AREAS:
        return [], []
    wanted = {AREA_OF.get(k) for k in goal_games}
    by_level = sorted((a for a in known if not only_goals or a in wanted), key=lambda a: levels[a])
    cut = (len(by_level) + 1) // 2

    def goals_first(areas: list[str]) -> list[str]:
        return sorted(areas, key=lambda a: a not in wanted)

    return goals_first(by_level[:cut]), goals_first(by_level[cut:][::-1])


def mix_days(
    days: Sequence[Sequence[str]],
    start: int,
    goal_games: Sequence[str],
    levels: Mapping[str, int],
    only_goals: bool,
) -> list[list[str]]:
    """The same days with the games from `start` on chosen again; the days before stay, and say what was played last.
    `goal_games`: the games of the plan's goals, the most important goal first. `only_goals`: a therapist set them, so
    only their games (product rule 4).

    Games for the hands and the way (no area, no level) keep their share of the goals, up to half; the other places go
    in turn to an area to practise and to a strong one. Within an area the game that was not played for the longest time
    comes next."""
    practice, strong = halves(levels, goal_games, only_goals)
    if not practice:
        return [list(d) for d in days]

    def games(area: str) -> list[str]:
        own = [k for k in goal_games if AREA_OF.get(k) == area]
        return own if only_goals or len(own) >= KINDS else list(dict.fromkeys([*own, *AREA_GAMES[area]]))[:KINDS]

    hand = [k for k in goal_games if AREA_OF.get(k) == "access"]
    part, whole = (1, 2) if 2 * len(hand) > len(goal_games) else (len(hand), max(1, len(goal_games)))

    def hands(i: int) -> int:
        """How many of the first `i` places are for the hands: spread evenly."""
        return i * part // whole

    last: dict[str, int] = {}
    i = 0
    out: list[list[str]] = []
    for d, day in enumerate(days):
        if d < start:
            for kind in day:
                last[kind] = i
                i += 1
            out.append(list(day))
            continue
        picks: list[tuple[int, str]] = []
        for _ in day:
            for_hands = hands(i + 1) > hands(i)
            turn = i - hands(i)
            half = strong if turn % 2 and strong else practice
            order = TURNS[len(half)]
            kinds = hand if for_hands else games(half[order[turn // 2 % len(order)]])
            kind = min(kinds, key=lambda k: last.get(k, -1))
            last[kind] = i
            i += 1
            picks.append((0 if for_hands else 1 if half is practice else 2, kind))
        # The hands first, then practice, and last something the child is good at.
        out.append([kind for _, kind in sorted(picks, key=lambda p: p[0])])
    return out
