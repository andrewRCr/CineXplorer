"""the networks' raw output becomes boxes and eye points in the still's own pixels"""

from __future__ import annotations

import numpy as np
import pytest
from numpy.typing import NDArray

from apps.movie.still_aim.decoding import (
    Box,
    FaceLevel,
    PersonLevel,
    Placement,
    decode_faces,
    decode_people,
    keep_highest,
)

STRIDES = (8, 16, 32)
PERSON = 0
BICYCLE = 1


def cells(placement: Placement, stride: int) -> int:
    return (placement.input_width // stride) * (placement.input_height // stride)


def no_faces(placement: Placement) -> list[FaceLevel]:
    """build YuNet's output for an input in which every score is zero"""
    return [
        FaceLevel(
            classes=np.zeros((count, 1), np.float32),
            objects=np.zeros((count, 1), np.float32),
            boxes=np.zeros((count, 4), np.float32),
            landmarks=np.zeros((count, 10), np.float32),
        )
        for count in (cells(placement, stride) for stride in STRIDES)
    ]


def no_people(placement: Placement) -> list[PersonLevel]:
    """build NanoDet's output for an input in which every score is zero"""
    return [
        PersonLevel(
            scores=np.zeros((count, 80), np.float32),
            distances=np.zeros((count, 32), np.float32),
        )
        for count in (cells(placement, stride) for stride in STRIDES)
    ]


def sides(left: float, top: float, right: float, bottom: float) -> NDArray[np.float32]:
    """build the raw values whose softmax puts each side that many strides from the centre"""
    values = np.full((4, 8), -60.0, np.float32)
    for side, distance in enumerate((left, top, right, bottom)):
        low = int(distance)
        share = distance - low
        values[side, low] = np.log(1 - share)
        if share:
            values[side, low + 1] = np.log(share)
    return values.reshape(-1)


def corners(box: Box) -> tuple[float, float, float, float]:
    return (box.left, box.top, box.right, box.bottom)


SQUARE = Placement.at_corner((640, 640), (640, 640))


@pytest.mark.parametrize(("level", "stride"), list(enumerate(STRIDES)))
def test_face_box_and_eye_point_come_from_the_cell_at_each_stride(level: int, stride: int) -> None:
    outputs = no_faces(SQUARE)
    row, column = 3, 5
    cell = row * (640 // stride) + column
    outputs[level].classes[cell] = 0.9
    outputs[level].objects[cell] = 0.9
    outputs[level].boxes[cell] = [0.5, 0.25, np.log(2), np.log(3)]
    # the two eyes, then a nose and mouth corners that must not move the eye point
    outputs[level].landmarks[cell] = [0.2, 0.1, 0.8, 0.3, 5, 5, 6, 6, 7, 7]

    [face] = decode_faces(outputs, SQUARE)

    centre_x, centre_y = (column + 0.5) * stride, (row + 0.25) * stride
    assert corners(face.box) == pytest.approx(
        (
            centre_x - stride,
            centre_y - 1.5 * stride,
            centre_x + stride,
            centre_y + 1.5 * stride,
        ),
        abs=1e-3,
    )
    assert (face.eye_x, face.eye_y) == pytest.approx(
        ((column + 0.5) * stride, (row + 0.2) * stride), abs=1e-3
    )


@pytest.mark.parametrize(
    ("class_score", "object_score", "kept"),
    [
        (0.95, 0.45, False),  # the root of their product is 0.654; their mean would be 0.7
        (1.0, 0.4901, True),
        (1.0, 0.4899, False),
        (4.0, 0.4, False),  # unclipped, the product's root would be 1.26
        (4.0, 0.5, True),
        (-1.0, -1.0, False),  # unclipped, the product would be 1
    ],
)
def test_face_score_is_the_root_of_the_clipped_product(
    class_score: float, object_score: float, kept: bool
) -> None:
    outputs = no_faces(SQUARE)
    outputs[1].classes[100] = class_score
    outputs[1].objects[100] = object_score

    assert len(decode_faces(outputs, SQUARE)) == int(kept)


def test_a_side_is_the_softmax_average_of_its_bins() -> None:
    outputs = no_people(SQUARE)
    row, column = 20, 20
    cell = row * 40 + column
    outputs[1].scores[cell, PERSON] = 0.9
    # seven zeros and a one in the last bin average 4.12 bins, not 7
    outputs[1].distances[cell] = np.tile([0, 0, 0, 0, 0, 0, 0, 1], 4)

    [person] = decode_people(outputs, SQUARE)

    centre = 20.5 * 16
    assert corners(person.box) == pytest.approx(
        (centre - 65.9, centre - 65.9, centre + 65.9, centre + 65.9), abs=0.05
    )


@pytest.mark.parametrize(("level", "stride"), list(enumerate(STRIDES)))
def test_person_sides_run_from_a_centre_half_a_cell_in(level: int, stride: int) -> None:
    outputs = no_people(SQUARE)
    row, column = 9, 7
    cell = row * (640 // stride) + column
    outputs[level].scores[cell, PERSON] = 0.9
    outputs[level].distances[cell] = sides(1, 2, 3, 4.5)

    [person] = decode_people(outputs, SQUARE)

    assert corners(person.box) == pytest.approx(
        (6.5 * stride, 7.5 * stride, 10.5 * stride, 14 * stride), abs=1e-3
    )


def test_only_the_person_class_is_read() -> None:
    outputs = no_people(SQUARE)
    outputs[1].scores[100, BICYCLE] = 0.99
    outputs[1].scores[500, PERSON] = 0.6
    outputs[1].scores[500, BICYCLE] = 0.99
    outputs[1].distances[500] = sides(1, 1, 1, 1)

    [person] = decode_people(outputs, SQUARE)

    assert person.score == pytest.approx(0.6)


@pytest.mark.parametrize(("score", "kept"), [(0.5, True), (0.4999, False)])
def test_a_person_needs_half_the_score(score: float, kept: bool) -> None:
    outputs = no_people(SQUARE)
    outputs[1].scores[500, PERSON] = score
    outputs[1].distances[500] = sides(1, 1, 1, 1)

    assert len(decode_people(outputs, SQUARE)) == int(kept)


def test_each_stride_keeps_its_thousand_highest_person_scores() -> None:
    outputs = no_people(SQUARE)
    # boxes smaller than their cells, so none overlaps another
    outputs[0].distances[:] = sides(0.4, 0.4, 0.4, 0.4)
    outputs[0].scores[:1002, PERSON] = np.linspace(0.6, 0.9, 1002)
    # a better score in another class must not decide which are kept
    outputs[0].scores[:2, BICYCLE] = 0.99
    outputs[2].distances[:] = sides(0.4, 0.4, 0.4, 0.4)
    outputs[2].scores[399, PERSON] = 0.55

    scores = sorted(person.score for person in decode_people(outputs, SQUARE))

    assert len(scores) == 1001
    assert scores[0] == pytest.approx(0.55)
    assert scores[1] == pytest.approx(0.6 + 2 * 0.3 / 1001)


def test_an_overlap_above_the_limit_drops_the_lower_score() -> None:
    boxes = np.array([[0, 0, 13, 10], [6, 0, 19, 10], [100, 0, 113, 10]], np.float64)

    # the first two share 7 of 19 columns
    assert keep_highest(boxes, np.array([0.8, 0.9, 0.7])) == [1, 2]


def test_an_overlap_at_the_limit_keeps_both() -> None:
    # 6 of 20 columns shared: an overlap of 0.3
    boxes = np.array([[0, 0, 13, 10], [7, 0, 20, 10]], np.float64)

    assert keep_highest(boxes, np.array([0.8, 0.9])) == [1, 0]


def test_a_dropped_box_drops_no_other() -> None:
    # the middle box overlaps both others, which don't overlap each other
    boxes = np.array([[0, 0, 10, 10], [5, 0, 15, 10], [10, 0, 20, 10]], np.float64)

    assert keep_highest(boxes, np.array([0.9, 0.8, 0.7])) == [0, 2]


def test_overlapping_detections_of_one_kind_merge_and_the_other_kind_stays() -> None:
    faces = no_faces(SQUARE)
    for cell, score in ((500, 0.8), (501, 0.9)):
        faces[1].classes[cell] = faces[1].objects[cell] = score
        faces[1].boxes[cell] = [0.5, 0.5, np.log(8), np.log(8)]
    people = no_people(SQUARE)
    for cell, score in ((500, 0.8), (501, 0.7)):
        people[1].scores[cell, PERSON] = score
        people[1].distances[cell] = sides(4, 4, 4, 4)

    [face] = decode_faces(faces, SQUARE)
    [person] = decode_people(people, SQUARE)

    assert face.score == pytest.approx(0.9)
    assert person.score == pytest.approx(0.8)
    assert face.box.left - person.box.left == pytest.approx(16)


def test_boxes_map_back_through_the_resize_and_the_split_padding() -> None:
    # 1000x562 resizes to 640x360, which 24 rows of padding bring to 384
    placement = Placement.centred((1000, 562), (640, 360))
    outputs = no_people(placement)
    row, column = 10, 20
    outputs[1].scores[row * 40 + column, PERSON] = 0.9
    outputs[1].distances[row * 40 + column] = sides(2, 3, 4, 5)

    [person] = decode_people(outputs, placement)

    centre_x, centre_y = 20.5 * 16, 10.5 * 16
    across, down = 1000 / 640, 562 / 360
    assert (placement.left, placement.top) == (0, 12)
    assert corners(person.box) == pytest.approx(
        (
            (centre_x - 32) * across,
            (centre_y - 48 - 12) * down,
            (centre_x + 64) * across,
            (centre_y + 80 - 12) * down,
        ),
        abs=1e-3,
    )


@pytest.mark.parametrize(
    ("resized", "left", "top", "size"),
    [((640, 361), 0, 11, (640, 384)), ((361, 640), 11, 0, (384, 640))],
)
def test_an_odd_padding_pixel_goes_to_the_bottom_or_right(
    resized: tuple[int, int], left: int, top: int, size: tuple[int, int]
) -> None:
    placement = Placement.centred(resized, resized)

    assert (placement.left, placement.top) == (left, top)
    assert (placement.input_width, placement.input_height) == size


def test_a_corner_placement_pads_only_the_bottom_and_right() -> None:
    placement = Placement.at_corner((1280, 720), (1280, 720))

    assert (placement.left, placement.top) == (0, 0)
    assert (placement.input_width, placement.input_height) == (1280, 736)


def test_a_face_past_the_still_is_clipped_with_its_eye_point() -> None:
    # the still fills 100x50 of a 128x64 input, and is twice that size itself
    placement = Placement.at_corner((200, 100), (100, 50))
    outputs = no_faces(placement)
    last = 7 * 16 + 15  # stride 8, bottom right: past the still's edges
    outputs[0].classes[last] = outputs[0].objects[last] = 0.9
    outputs[0].boxes[last] = [0.5, 0.5, np.log(8), np.log(8)]
    outputs[0].landmarks[last, :4] = 0.5

    [face] = decode_faces(outputs, placement)

    assert corners(face.box) == pytest.approx((2 * (124 - 32), 2 * (60 - 32), 200, 100), abs=1e-3)
    assert (face.eye_x, face.eye_y) == (200, 100)


def test_a_person_past_the_still_is_clipped() -> None:
    placement = Placement.centred((320, 160), (640, 320))
    outputs = no_people(placement)
    outputs[2].scores[0, PERSON] = 0.9
    outputs[2].distances[0] = sides(7, 7, 2, 2)

    [person] = decode_people(outputs, placement)

    assert corners(person.box) == pytest.approx((0, 0, 40, 40), abs=1e-3)


@pytest.mark.parametrize("field", ["classes", "objects", "boxes", "landmarks"])
def test_a_face_output_of_the_wrong_size_raises(field: str) -> None:
    outputs = no_faces(SQUARE)
    outputs[1] = outputs[1]._replace(**{field: getattr(outputs[1], field)[:-1]})

    with pytest.raises(ValueError, match="size"):
        decode_faces(outputs, SQUARE)


@pytest.mark.parametrize("field", ["scores", "distances"])
def test_a_person_output_of_the_wrong_size_raises(field: str) -> None:
    outputs = no_people(SQUARE)
    outputs[1] = outputs[1]._replace(**{field: getattr(outputs[1], field)[:, :-1]})

    with pytest.raises(ValueError, match="size"):
        decode_people(outputs, SQUARE)


def test_a_missing_stride_raises() -> None:
    with pytest.raises(ValueError, match="shorter"):
        decode_faces(no_faces(SQUARE)[:2], SQUARE)
    with pytest.raises(ValueError, match="shorter"):
        decode_people(no_people(SQUARE)[:2], SQUARE)
