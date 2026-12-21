"""the committed networks find a real face and a real person where a photograph shows them"""

from __future__ import annotations

import resource
import shutil
from collections.abc import Iterator
from io import BytesIO
from pathlib import Path

import numpy as np
import pytest
from PIL import Image, UnidentifiedImageError

from apps.movie.still_aim import detector
from apps.movie.still_aim.decoding import Box
from apps.movie.still_aim.detector import (
    face_input,
    find_faces,
    find_people,
    find_subject,
    open_still,
    people_input,
)

PHOTOGRAPH = Path(__file__).parent.parent / "images" / "standing_pilot.jpg"
PHOTOGRAPH_SIZE = (640, 360)
# measured by hand on the photograph, not read from the detector: midway between the eyes, at
# (203, 47) and (213, 48), and the figure from hair to shoes
EYE_POINT = (208, 47)
PERSON_BOX = Box(170, 32, 253, 320)
# the hair, face and neck, down to the collar, and the aircraft behind them
HEAD = (191, 27, 225, 78)
BEHIND = (190, 188, 190)
EYE_TOLERANCE = 3
BOX_TOLERANCE = 12


def encoded(image: Image.Image) -> bytes:
    """write an image without loss, so its colors reach the detector unchanged"""
    buffer = BytesIO()
    image.save(buffer, "PNG")
    return buffer.getvalue()


def plain_still(size: tuple[int, int], color: tuple[int, int, int] = (128, 128, 128)) -> bytes:
    return encoded(Image.new("RGB", size, color))


def corners(box: Box) -> tuple[float, float, float, float]:
    return (box.left, box.top, box.right, box.bottom)


def test_the_photographs_eye_point_and_person_are_where_it_shows_them() -> None:
    still = open_still(PHOTOGRAPH.read_bytes())

    [face] = find_faces(still)
    person = max(find_people(still), key=lambda person: person.box.height)

    assert (face.eye_x, face.eye_y) == pytest.approx(EYE_POINT, abs=EYE_TOLERANCE)
    assert corners(person.box) == pytest.approx(corners(PERSON_BOX), abs=BOX_TOLERANCE)


def test_the_photograph_is_aimed_at_the_eye_point() -> None:
    subject = find_subject(PHOTOGRAPH.read_bytes())

    assert subject.aim is not None
    width, height = PHOTOGRAPH_SIZE
    assert (subject.aim.x * width, subject.aim.y * height) == pytest.approx(
        EYE_POINT, abs=EYE_TOLERANCE
    )
    assert subject.aspect_ratio == pytest.approx(16 / 9)


def test_a_person_with_no_face_in_view_is_aimed_near_the_top_of_their_box() -> None:
    with Image.open(PHOTOGRAPH) as image:
        photograph = image.convert("RGB")
    photograph.paste(BEHIND, HEAD)
    headless = encoded(photograph)

    subject = find_subject(headless)

    still = open_still(headless)
    box = max(find_people(still), key=lambda person: person.box.height).box
    assert find_faces(still) == []
    # the figure's sides and feet are where they were; its top is now the collar
    assert (box.left, box.right, box.bottom) == pytest.approx(
        (PERSON_BOX.left, PERSON_BOX.right, PERSON_BOX.bottom), abs=BOX_TOLERANCE
    )
    assert subject.aim is not None
    assert (subject.aim.x, subject.aim.y) == pytest.approx(
        ((box.left + box.right) / 2 / 640, (box.top + (box.bottom - box.top) / 16) / 360)
    )


def test_a_plain_still_has_no_aim_but_an_aspect_ratio() -> None:
    subject = find_subject(plain_still((640, 360)))

    assert subject.aim is None
    assert subject.aspect_ratio == pytest.approx(640 / 360)


def test_a_photograph_larger_than_the_limit_keeps_its_own_pixels() -> None:
    # a strip of the photograph around the figure, so the enlarged still takes little memory
    left, strip = 130, (160, 360)
    with Image.open(PHOTOGRAPH) as image:
        part = image.crop((left, 0, left + strip[0], strip[1]))
    enlarged = encoded(part.resize((strip[0] * 3, strip[1] * 3)))

    subject = find_subject(enlarged)
    [face] = find_faces(open_still(enlarged))

    assert (face.eye_x / 3 + left, face.eye_y / 3) == pytest.approx(EYE_POINT, abs=EYE_TOLERANCE)
    assert subject.aspect_ratio == pytest.approx(strip[0] / strip[1])
    assert subject.aim is not None
    assert (subject.aim.x * strip[0] + left, subject.aim.y * strip[1]) == pytest.approx(
        EYE_POINT, abs=EYE_TOLERANCE
    )


@pytest.mark.parametrize(
    ("size", "reached"),
    [((1280, 1200), (1024, 960)), ((1280, 960), (1280, 960)), ((640, 360), (640, 384))],
)
def test_a_still_reaches_the_face_network_no_larger_than_its_limit(
    size: tuple[int, int], reached: tuple[int, int]
) -> None:
    still = open_still(plain_still(size))

    prepared, _ = face_input(still)

    assert (prepared.w, prepared.h) == reached
    assert still.size == size


def test_the_face_network_is_given_raw_bgr_padded_at_the_right_and_bottom() -> None:
    still = open_still(plain_still((100, 50), (10, 20, 30)))

    prepared, _ = face_input(still)

    given = prepared.numpy()
    assert given.shape == (3, 64, 128)
    expected = np.zeros((3, 64, 128), np.float32)
    expected[:, :50, :100] = np.array([30, 20, 10]).reshape(3, 1, 1)
    np.testing.assert_array_equal(given, expected)


@pytest.mark.parametrize(
    ("size", "shape", "inside"),
    [
        # 640x361 needs 23 rows of padding: 11 above and 12 below
        ((1280, 722), (384, 640), (slice(11, 372), slice(None))),
        # 361x640 needs 23 columns: 11 at the left and 12 at the right
        ((722, 1280), (640, 384), (slice(None), slice(11, 372))),
    ],
)
def test_the_person_network_is_given_scaled_bgr_padded_evenly(
    size: tuple[int, int], shape: tuple[int, int], inside: tuple[slice, slice]
) -> None:
    still = open_still(plain_still((size[0] // 2, size[1] // 2), (10, 20, 30)))

    prepared, _ = people_input(still)

    expected = np.zeros((3, *shape), np.float32)
    expected[(slice(None), *inside)] = np.array([30, 20, 10]).reshape(3, 1, 1)
    mean = np.array([103.53, 116.28, 123.675]).reshape(3, 1, 1)
    scale = np.array([0.017429, 0.017507, 0.017125]).reshape(3, 1, 1)
    np.testing.assert_allclose(prepared.numpy(), (expected - mean) * scale, atol=1e-4)


@pytest.fixture
def networks(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """give the detector its own copy of the network files, with none loaded yet"""
    copy = tmp_path / "networks"
    shutil.copytree(detector.NETWORKS, copy)
    monkeypatch.setattr(detector, "NETWORKS", copy)
    detector.load_networks.cache_clear()
    yield copy
    detector.load_networks.cache_clear()


@pytest.mark.parametrize("name", [path.name for path in detector.NETWORKS.glob("*.[bp]*")])
@pytest.mark.parametrize("damage", ["missing", "cut off"])
def test_a_network_that_cannot_be_read_raises_and_the_next_call_loads_it(
    networks: Path, name: str, damage: str
) -> None:
    file = networks / name
    whole = file.read_bytes()
    if damage == "missing":
        file.unlink()
    else:
        file.write_bytes(whole[: len(whole) // 2])
    with pytest.raises(RuntimeError, match="network"):
        find_subject(PHOTOGRAPH.read_bytes())

    file.write_bytes(whole)

    assert find_subject(PHOTOGRAPH.read_bytes()).aim is not None


def resident_memory() -> int:
    """read how much memory this process holds, in bytes"""
    return int(Path("/proc/self/statm").read_text().split()[1]) * resource.getpagesize()


@pytest.mark.usefixtures("networks")
def test_a_detections_memory_is_given_back() -> None:
    detector.load_networks()
    still = open_still(PHOTOGRAPH.read_bytes())
    before = resident_memory()

    find_faces(still)
    find_people(still)

    # the two runs take about 60 MB between them while they last
    assert resident_memory() - before < 10 * 1024 * 1024


def test_bytes_that_are_not_an_image_raise() -> None:
    with pytest.raises(UnidentifiedImageError):
        find_subject(b"<html>not an image</html>")


def test_a_cut_off_image_raises() -> None:
    whole = PHOTOGRAPH.read_bytes()

    with pytest.raises(OSError, match="truncated"):
        find_subject(whole[: len(whole) // 2])
