"""one aim per still: its largest face's eyes, else its tallest standing figure, else none"""

from __future__ import annotations

import pytest

from apps.movie.still_aim.decoding import Box, Face, Person
from apps.movie.still_aim.rule import Aim, choose_aim

WIDTH, HEIGHT = 1280, 1000


def face(left: float, top: float, width: float, height: float) -> Face:
    """build a face whose eye point lies a quarter across and a third down its box"""
    return Face(
        box=Box(left, top, left + width, top + height),
        eye_x=left + width / 4,
        eye_y=top + height / 3,
        score=0.9,
    )


def person(left: float, top: float, width: float, height: float) -> Person:
    return Person(box=Box(left, top, left + width, top + height), score=0.9)


def point(aim: Aim | None) -> tuple[float, float]:
    assert aim is not None
    return (aim.x, aim.y)


def test_a_face_wins_over_a_taller_person() -> None:
    aim = choose_aim([face(640, 300, 40, 60)], [person(0, 0, 300, 1000)], WIDTH, HEIGHT)

    assert point(aim) == pytest.approx((650 / WIDTH, 0.32))


def test_the_larger_area_wins_over_the_taller_face() -> None:
    taller = face(0, 0, 50, 120)
    larger = face(640, 300, 90, 90)

    aim = choose_aim([taller, larger], [], WIDTH, HEIGHT)

    assert point(aim) == pytest.approx((662.5 / WIDTH, 0.33))


@pytest.mark.parametrize(("height", "chosen"), [(20, "face"), (19.9, "person")])
def test_a_face_needs_a_fiftieth_of_the_stills_height(height: float, chosen: str) -> None:
    aims = {
        "face": pytest.approx((105 / WIDTH, (300 + height / 3) / HEIGHT)),
        "person": pytest.approx((750 / WIDTH, 0.25)),
    }

    aim = choose_aim([face(100, 300, 20, height)], [person(700, 200, 100, 800)], WIDTH, HEIGHT)

    assert point(aim) == aims[chosen]


def test_a_wide_face_too_short_leaves_the_smaller_face_that_is_tall_enough() -> None:
    aim = choose_aim([face(0, 0, 400, 19), face(640, 300, 20, 30)], [], WIDTH, HEIGHT)

    assert point(aim) == pytest.approx((645 / WIDTH, 0.31))


def test_the_tallest_person_is_aimed_a_sixteenth_of_the_way_down() -> None:
    larger = person(0, 0, 500, 600)
    taller = person(800, 100, 200, 800)

    aim = choose_aim([], [larger, taller], WIDTH, HEIGHT)

    assert point(aim) == pytest.approx((900 / WIDTH, 0.15))


@pytest.mark.parametrize(("height", "found"), [(150, True), (149.9, False)])
def test_a_person_needs_three_twentieths_of_the_stills_height(height: float, found: bool) -> None:
    aim = choose_aim([], [person(0, 0, 50, height)], WIDTH, HEIGHT)

    assert (aim is not None) == found


@pytest.mark.parametrize(("width", "found"), [(399.9, True), (400, False), (500, False)])
def test_a_person_must_be_taller_than_wide(width: float, found: bool) -> None:
    aim = choose_aim([], [person(0, 0, width, 400)], WIDTH, HEIGHT)

    assert (aim is not None) == found


def test_a_passed_over_person_leaves_a_shorter_one() -> None:
    aim = choose_aim([], [person(0, 0, 900, 900), person(200, 160, 100, 320)], WIDTH, HEIGHT)

    assert point(aim) == pytest.approx((250 / WIDTH, 0.18))


def test_nothing_found_gives_no_aim() -> None:
    assert choose_aim([], [], WIDTH, HEIGHT) is None
