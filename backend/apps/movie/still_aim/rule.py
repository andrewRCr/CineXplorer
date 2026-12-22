"""choose the one point a still is aimed at"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from .decoding import Face, Person

# shares of the still's height below which a face or person is background
FACE_HEIGHT_MIN = 0.02
PERSON_HEIGHT_MIN = 0.15
# how far down a person's box the head lies
HEAD_DEPTH = 1 / 16


@dataclass(frozen=True)
class Aim:
    """a point in a still, as fractions of its width and height"""

    x: float
    y: float


def choose_aim(
    faces: Sequence[Face], people: Sequence[Person], width: float, height: float
) -> Aim | None:
    """aim at the largest face's eyes, else the head of the tallest standing person, else nowhere

    Args:
        faces: the still's faces, their boxes clipped to it
        people: the still's people, their boxes clipped to it
        width: the still's width in pixels
        height: the still's height in pixels
    """
    seen = [face for face in faces if face.box.height >= FACE_HEIGHT_MIN * height]
    if seen:
        face = max(seen, key=lambda face: face.box.width * face.box.height)
        return Aim(face.eye_x / width, face.eye_y / height)
    standing = [
        person.box
        for person in people
        if person.box.height >= PERSON_HEIGHT_MIN * height and person.box.height > person.box.width
    ]
    if standing:
        box = max(standing, key=lambda box: box.height)
        return Aim(
            (box.left + box.right) / 2 / width, (box.top + box.height * HEAD_DEPTH) / height
        )
    return None
