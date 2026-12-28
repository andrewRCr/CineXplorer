"""what every new demo account holds: one person's films, marks, viewings and reviews.

this module is data alone and imports nothing of the site's, so that any app can read it. the
titles and release dates are TMDB's.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class SampleFilm:
    """a film and what the sample says of it.

    Args:
        tmdb_id: the film's TMDB ID
        title: its title
        release_date: its release date
        days_ago: when it joined the watchlist, was viewed or was marked watched, counted back
            from the visitor's today
        stars: its rating, out of five
        rewatch: whether its viewing was a rewatch
        review: its viewing's review
    """

    tmdb_id: int
    title: str
    release_date: date
    days_ago: int
    stars: float | None = None
    rewatch: bool = False
    review: str | None = None


# films of one day are listed latest first, here and across the tuples below

# in the list's order
NEXT_UP = (
    SampleFilm(335984, "Blade Runner 2049", date(2017, 10, 4), 71),
    SampleFilm(666277, "Past Lives", date(2023, 6, 2), 8),
    SampleFilm(346, "Seven Samurai", date(1954, 4, 26), 71),
    SampleFilm(843, "In the Mood for Love", date(2000, 9, 29), 33),
)

REST_OF_WATCHLIST = (
    SampleFilm(693134, "Dune: Part Two", date(2024, 2, 27), 3),
    SampleFilm(965150, "Aftersun", date(2022, 10, 21), 8),
    SampleFilm(949, "Heat", date(1995, 12, 15), 15),
    SampleFilm(1092, "The Third Man", date(1949, 8, 31), 33),
    SampleFilm(655, "Paris, Texas", date(1984, 7, 16), 71),
    SampleFilm(3175, "Barry Lyndon", date(1975, 12, 16), 71),
    SampleFilm(275, "Fargo", date(1996, 3, 8), 71),
    SampleFilm(426426, "Roma", date(2018, 11, 21), 71),
)

# watched on a known day, each with one viewing
VIEWED = (
    SampleFilm(
        346648,
        "Paddington 2",
        date(2017, 11, 5),
        2,
        5,
        review=(
            "The prison kitchen is the best set in any family film, and the ending got me. "
            "I cried at a small bear in a duffle coat and I'd do it again."
        ),
    ),
    SampleFilm(718821, "Twisters", date(2024, 7, 10), 5, 3),
    SampleFilm(
        329865,
        "Arrival",
        date(2016, 11, 10),
        9,
        4.5,
        rewatch=True,
        review=(
            "I knew the ending this time, and it changes every scene before it. "
            "Not many films get better on the second go."
        ),
    ),
    SampleFilm(546554, "Knives Out", date(2019, 11, 27), 12, 3.5),
    SampleFilm(335787, "Uncharted", date(2022, 2, 10), 16, 2.5),
    SampleFilm(
        6977,
        "No Country for Old Men",
        date(2007, 11, 9),
        20,
        4.5,
        review=(
            "There's almost no music, so you hear everything: boots, wind, a wrapper uncurling "
            "on a counter. I held my breath for most of it."
        ),
    ),
    SampleFilm(120467, "The Grand Budapest Hotel", date(2014, 2, 8), 24, 3.5),
    SampleFilm(75656, "Now You See Me", date(2013, 5, 29), 30, 3),
    SampleFilm(567, "Rear Window", date(1954, 8, 1), 34, 4.5),
    SampleFilm(872585, "Oppenheimer", date(2023, 7, 19), 41, 3.5),
    SampleFilm(76341, "Mad Max: Fury Road", date(2015, 5, 13), 45, 5),
    SampleFilm(289, "Casablanca", date(1943, 1, 15), 51, 3.5),
    SampleFilm(507086, "Jurassic World Dominion", date(2022, 6, 1), 57, 2),
    SampleFilm(324857, "Spider-Man: Into the Spider-Verse", date(2018, 12, 6), 63, 4),
    SampleFilm(2493, "The Princess Bride", date(1987, 9, 25), 69, 3.5),
)

# marked watched, with no viewing
MARKED_WATCHED = (
    SampleFilm(129, "Spirited Away", date(2001, 7, 20), 71, 5),
    SampleFilm(496243, "Parasite", date(2019, 5, 30), 71, 5),
    SampleFilm(76, "Before Sunrise", date(1995, 1, 27), 71, 4.5),
    SampleFilm(38, "Eternal Sunshine of the Spotless Mind", date(2004, 3, 19), 71, 4.5),
    SampleFilm(348, "Alien", date(1979, 5, 25), 71, 4),
    SampleFilm(329, "Jurassic Park", date(1993, 6, 11), 71, 3.5),
    SampleFilm(157336, "Interstellar", date(2014, 11, 4), 71, 3),
    SampleFilm(37799, "The Social Network", date(2010, 10, 1), 71),
    SampleFilm(194, "Amélie", date(2001, 4, 25), 71),
)

# the liked films, by TMDB ID in the list's order
FAVORITES = (129, 76341, 496243, 329865, 76, 38)

SAMPLE_FILMS = (*NEXT_UP, *REST_OF_WATCHLIST, *VIEWED, *MARKED_WATCHED)
