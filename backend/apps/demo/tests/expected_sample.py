"""what a new demo holds, written out by hand so that a slip in the site's own data shows.

days count back from the visitor's today. ratings are stars out of five.
"""

from __future__ import annotations

BLADE_RUNNER_2049 = 335984
PAST_LIVES = 666277
SEVEN_SAMURAI = 346
IN_THE_MOOD_FOR_LOVE = 843
DUNE_PART_TWO = 693134
AFTERSUN = 965150
HEAT = 949
THE_THIRD_MAN = 1092
PARIS_TEXAS = 655
BARRY_LYNDON = 3175
FARGO = 275
ROMA = 426426
SPIRITED_AWAY = 129
FURY_ROAD = 76341
PARASITE = 496243
ARRIVAL = 329865
BEFORE_SUNRISE = 76
ETERNAL_SUNSHINE = 38
PADDINGTON_2 = 346648
TWISTERS = 718821
KNIVES_OUT = 546554
UNCHARTED = 335787
NO_COUNTRY = 6977
GRAND_BUDAPEST = 120467
NOW_YOU_SEE_ME = 75656
REAR_WINDOW = 567
OPPENHEIMER = 872585
CASABLANCA = 289
DOMINION = 507086
SPIDER_VERSE = 324857
PRINCESS_BRIDE = 2493
ALIEN = 348
JURASSIC_PARK = 329
INTERSTELLAR = 157336
SOCIAL_NETWORK = 37799
AMELIE = 194

NEXT_UP = [BLADE_RUNNER_2049, PAST_LIVES, SEVEN_SAMURAI, IN_THE_MOOD_FOR_LOVE]
REST_OF_WATCHLIST = [
    DUNE_PART_TWO,
    AFTERSUN,
    HEAT,
    THE_THIRD_MAN,
    PARIS_TEXAS,
    BARRY_LYNDON,
    FARGO,
    ROMA,
]
# the days films joined the watchlist, latest first
ADDED: list[tuple[int, list[int]]] = [
    (3, [DUNE_PART_TWO]),
    (8, [PAST_LIVES, AFTERSUN]),
    (15, [HEAT]),
    (33, [IN_THE_MOOD_FOR_LOVE, THE_THIRD_MAN]),
    (71, [BLADE_RUNNER_2049, SEVEN_SAMURAI, PARIS_TEXAS, BARRY_LYNDON, FARGO, ROMA]),
]
FAVORITES = [
    SPIRITED_AWAY,
    FURY_ROAD,
    PARASITE,
    ARRIVAL,
    BEFORE_SUNRISE,
    ETERNAL_SUNSHINE,
]
# film, days ago, stars
VIEWINGS: list[tuple[int, int, float]] = [
    (PADDINGTON_2, 2, 5),
    (TWISTERS, 5, 3),
    (ARRIVAL, 9, 4.5),
    (KNIVES_OUT, 12, 3.5),
    (UNCHARTED, 16, 2.5),
    (NO_COUNTRY, 20, 4.5),
    (GRAND_BUDAPEST, 24, 3.5),
    (NOW_YOU_SEE_ME, 30, 3),
    (REAR_WINDOW, 34, 4.5),
    (OPPENHEIMER, 41, 3.5),
    (FURY_ROAD, 45, 5),
    (CASABLANCA, 51, 3.5),
    (DOMINION, 57, 2),
    (SPIDER_VERSE, 63, 4),
    (PRINCESS_BRIDE, 69, 3.5),
]
REWATCHED = [ARRIVAL]
REVIEWS = {
    PADDINGTON_2: (
        "The prison kitchen is the best set in any family film, and the ending got me. I cried "
        "at a small bear in a duffle coat and I'd do it again."
    ),
    ARRIVAL: (
        "I knew the ending this time, and it changes every scene before it. Not many films get "
        "better on the second go."
    ),
    NO_COUNTRY: (
        "There's almost no music, so you hear everything: boots, wind, a wrapper uncurling on a "
        "counter. I held my breath for most of it."
    ),
}
MARKED_DAYS_AGO = 71
# film, stars, for those marked watched with no viewing
MARKED: list[tuple[int, float | None]] = [
    (SPIRITED_AWAY, 5),
    (PARASITE, 5),
    (BEFORE_SUNRISE, 4.5),
    (ETERNAL_SUNSHINE, 4.5),
    (ALIEN, 4),
    (JURASSIC_PARK, 3.5),
    (INTERSTELLAR, 3),
    (SOCIAL_NETWORK, None),
    (AMELIE, None),
]
EVERY_FILM = [
    *NEXT_UP,
    *REST_OF_WATCHLIST,
    *(film for film, _, _ in VIEWINGS),
    *(film for film, _ in MARKED),
]
