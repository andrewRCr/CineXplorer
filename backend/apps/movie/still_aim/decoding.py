"""turn the networks' raw output into boxes in the still's own pixels.

works on plain arrays: YuNet's output becomes faces and NanoDet-m's becomes people. both networks
answer once per cell of three grids laid over their input, with cells 8, 16 and 32 pixels wide.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import NamedTuple

import numpy as np
from numpy.typing import NDArray

type Floats = NDArray[np.floating]

STRIDES = (8, 16, 32)
FACE_SCORE_MIN = 0.7
PERSON_SCORE_MIN = 0.5
# overlapping boxes sharing more than this much of their joint area are one subject
OVERLAP_MAX = 0.3
PERSON_CANDIDATES = 1000
PERSON_CLASS = 0
PERSON_CLASSES = 80
SIDE_BINS = 8


class FaceLevel(NamedTuple):
    """YuNet's output at one stride, a row per cell"""

    classes: Floats
    objects: Floats
    boxes: Floats
    landmarks: Floats


class PersonLevel(NamedTuple):
    """NanoDet-m's output at one stride, a row per cell"""

    scores: Floats
    distances: Floats


@dataclass(frozen=True)
class Box:
    left: float
    top: float
    right: float
    bottom: float

    @property
    def width(self) -> float:
        return self.right - self.left

    @property
    def height(self) -> float:
        return self.bottom - self.top


@dataclass(frozen=True)
class Face:
    """a face, with the point midway between its eyes"""

    box: Box
    eye_x: float
    eye_y: float
    score: float


@dataclass(frozen=True)
class Person:
    box: Box
    score: float


@dataclass(frozen=True)
class Placement:
    """where a still lies in a network's input, whose sides are multiples of 32.

    sizes are width then height: `still` is the still's own and `resized` its size in the input.
    """

    still: tuple[int, int]
    resized: tuple[int, int]
    left: int
    top: int
    input_width: int
    input_height: int

    @classmethod
    def at_corner(cls, still: tuple[int, int], resized: tuple[int, int]) -> Placement:
        """pad only the right and bottom"""
        return cls(still, resized, 0, 0, _padded(resized[0]), _padded(resized[1]))

    @classmethod
    def centred(cls, still: tuple[int, int], resized: tuple[int, int]) -> Placement:
        """split the padding evenly, an odd pixel going to the right or bottom"""
        width, height = _padded(resized[0]), _padded(resized[1])
        left, top = (width - resized[0]) // 2, (height - resized[1]) // 2
        return cls(still, resized, left, top, width, height)

    def to_still(self, points: Floats) -> Floats:
        """map x and y pairs from the input to the still, clipped to its edges"""
        size = np.array(self.still, np.float64)
        return np.clip((points - (self.left, self.top)) * size / self.resized, 0, size)

    def boxes_to_still(self, boxes: Floats) -> Floats:
        """map left, top, right and bottom rows from the input to the still"""
        return self.to_still(boxes.reshape(-1, 2)).reshape(-1, 4)


def decode_faces(outputs: Sequence[FaceLevel], placement: Placement) -> list[Face]:
    """read the faces in YuNet's output, highest score first

    Args:
        outputs: one level for each stride, smallest first
        placement: where the still lies in the network's input

    Raises:
        ValueError: an output is not the size this input gives
    """
    boxes: list[Floats] = []
    eyes: list[Floats] = []
    scores: list[Floats] = []
    for stride, level in zip(STRIDES, outputs, strict=True):
        cells = _cells(placement, stride)
        classes = np.clip(_rows(level.classes, cells, 1)[:, 0], 0, 1)
        objects = np.clip(_rows(level.objects, cells, 1)[:, 0], 0, 1)
        score = np.sqrt(classes * objects)
        found = score >= FACE_SCORE_MIN
        offsets = _rows(level.boxes, cells, 4)[found]
        landmarks = _rows(level.landmarks, cells, 10)[found]
        corner = cells[found]
        centre = (corner + offsets[:, :2]) * stride
        half = np.exp(offsets[:, 2:]) * stride / 2
        boxes.append(np.hstack([centre - half, centre + half]))
        # the first two landmarks are the eyes
        eyes.append((corner + (landmarks[:, 0:2] + landmarks[:, 2:4]) / 2) * stride)
        scores.append(score[found])
    all_scores = np.concatenate(scores)
    kept = keep_highest(np.concatenate(boxes), all_scores)
    still_boxes = placement.boxes_to_still(np.concatenate(boxes)[kept])
    still_eyes = placement.to_still(np.concatenate(eyes)[kept])
    return [
        Face(_box(box), float(eye[0]), float(eye[1]), float(score))
        for box, eye, score in zip(still_boxes, still_eyes, all_scores[kept], strict=True)
    ]


def decode_people(outputs: Sequence[PersonLevel], placement: Placement) -> list[Person]:
    """read the people in NanoDet-m's output, highest score first

    Args:
        outputs: one level for each stride, smallest first
        placement: where the still lies in the network's input

    Raises:
        ValueError: an output is not the size this input gives
    """
    boxes: list[Floats] = []
    scores: list[Floats] = []
    for stride, level in zip(STRIDES, outputs, strict=True):
        cells = _cells(placement, stride)
        score = _rows(level.scores, cells, PERSON_CLASSES)[:, PERSON_CLASS]
        distances = _rows(level.distances, cells, 4 * SIDE_BINS)
        best = np.argsort(score)[::-1][:PERSON_CANDIDATES]
        best = best[score[best] >= PERSON_SCORE_MIN]
        sides = _side_lengths(distances[best]) * stride
        centre = (cells[best] + 0.5) * stride
        boxes.append(np.hstack([centre - sides[:, :2], centre + sides[:, 2:]]))
        scores.append(score[best])
    all_scores = np.concatenate(scores)
    kept = keep_highest(np.concatenate(boxes), all_scores)
    still_boxes = placement.boxes_to_still(np.concatenate(boxes)[kept])
    return [
        Person(_box(box), float(score))
        for box, score in zip(still_boxes, all_scores[kept], strict=True)
    ]


def keep_highest(boxes: Floats, scores: Floats) -> list[int]:
    """list the boxes to keep, highest score first, dropping any that overlaps a kept one

    Args:
        boxes: left, top, right and bottom rows
        scores: one score for each box
    """
    areas = np.prod(boxes[:, 2:] - boxes[:, :2], axis=1)
    order = np.argsort(scores)[::-1]
    kept: list[int] = []
    while order.size:
        best, rest = order[0], order[1:]
        kept.append(int(best))
        shared = np.minimum(boxes[best, 2:], boxes[rest, 2:]) - np.maximum(
            boxes[best, :2], boxes[rest, :2]
        )
        shared_area = np.prod(np.clip(shared, 0, None), axis=1)
        joint_area = areas[best] + areas[rest] - shared_area
        order = rest[shared_area <= OVERLAP_MAX * joint_area]
    return kept


def _padded(length: int) -> int:
    """round a length up to a multiple of 32"""
    return -(-length // 32) * 32


def _cells(placement: Placement, stride: int) -> Floats:
    """list each cell's column and row, in the order the networks answer"""
    columns, rows = placement.input_width // stride, placement.input_height // stride
    row, column = np.divmod(np.arange(columns * rows), columns)
    return np.stack([column, row], axis=1).astype(np.float64)


def _rows(output: Floats, cells: Floats, values: int) -> Floats:
    """shape an output to one row of values for each cell"""
    if output.size != len(cells) * values:
        raise ValueError(f"network output size {output.size}, not {len(cells)} x {values}")
    return output.reshape(-1, values).astype(np.float64)


def _side_lengths(distances: Floats) -> Floats:
    """average each side's bin numbers, weighted by their softmax"""
    bins = distances.reshape(-1, 4, SIDE_BINS)
    weights = np.exp(bins - bins.max(axis=2, keepdims=True))
    return (weights * np.arange(SIDE_BINS)).sum(axis=2) / weights.sum(axis=2)


def _box(corners: Floats) -> Box:
    left, top, right, bottom = (float(value) for value in corners)
    return Box(left, top, right, bottom)
