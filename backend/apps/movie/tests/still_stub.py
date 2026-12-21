"""a still download client that never makes network requests, and the photograph it can serve"""

from __future__ import annotations

from pathlib import Path

import pytest

from apps.movie.services.tmdb_image_client import TMDBImageClient

PHOTOGRAPH = Path(__file__).parent / "images" / "standing_pilot.jpg"
PHOTOGRAPH_SIZE = (640, 360)
# measured by hand on the photograph, not read from the detector: the point midway between the eyes
EYE_POINT = (208, 47)
EYE_TOLERANCE = 3


class StillStub(TMDBImageClient):
    """serves the image given for each path and records the paths asked for.

    any other path fails the test. the failure isn't an `Exception`, so the code under test can't
    take it for a failed download.
    """

    def __init__(self, images: dict[str, bytes] | None = None) -> None:
        self.images = images if images is not None else {}
        self.requested: list[str] = []

    def get_still(self, backdrop_path: str) -> bytes:
        self.requested.append(backdrop_path)
        if backdrop_path not in self.images:
            pytest.fail(f"No still configured for {backdrop_path}")
        return self.images[backdrop_path]


def is_photographs_aim(x: float | None, y: float | None) -> bool:
    """tell whether an aim, in fractions of the still, is at the photograph's eye point"""
    if x is None or y is None:
        return False
    width, height = PHOTOGRAPH_SIZE
    return (x * width, y * height) == pytest.approx(EYE_POINT, abs=EYE_TOLERANCE)
