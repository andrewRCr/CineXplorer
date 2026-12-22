"""find a film still's subject with two small networks, one for faces and one for people.

both run through ncnn on one thread. each process loads them on its first call and keeps them.
nothing here takes a lock: a detection needs well over 100 MB for a moment, so callers must run
one at a time.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache
from io import BytesIO
from pathlib import Path

import ncnn
import numpy as np
from numpy.typing import NDArray
from PIL import Image

from .decoding import (
    STRIDES,
    Face,
    FaceLevel,
    Floats,
    Person,
    PersonLevel,
    Placement,
    decode_faces,
    decode_people,
)
from .rule import Aim, choose_aim

NETWORKS = Path(__file__).parent / "networks"
# a larger still is scaled down to fit, which bounds the memory a detection takes
STILL_MAX = (1280, 960)
PEOPLE_LONG_SIDE = 640
# the person network was trained on pixels less this mean and times this scale, in BGR order
PEOPLE_MEAN = (103.53, 116.28, 123.675)
PEOPLE_SCALE = (0.017429, 0.017507, 0.017125)


@dataclass(frozen=True)
class Still:
    """a decoded still: its own width and height, and its BGR pixels, scaled down if larger"""

    size: tuple[int, int]
    pixels: NDArray[np.uint8]

    @property
    def pixels_size(self) -> tuple[int, int]:
        height, width = self.pixels.shape[:2]
        return width, height


@dataclass(frozen=True)
class Subject:
    """where a still's subject is, if it has one, and the still's width over its height"""

    aim: Aim | None
    aspect_ratio: float


def find_subject(image: bytes) -> Subject:
    """decode a still and choose where to aim it

    Raises:
        OSError: the bytes are not a whole image
        RuntimeError: a network could not be loaded or run
    """
    still = open_still(image)
    width, height = still.size
    aim = choose_aim(find_faces(still), find_people(still), width, height)
    return Subject(aim, width / height)


def open_still(image: bytes) -> Still:
    """decode a still's pixels, scaled down to fit the limit"""
    with Image.open(BytesIO(image)) as opened:
        size = opened.size
        rgb = opened.convert("RGB")
    rgb.thumbnail(STILL_MAX)
    return Still(size, np.ascontiguousarray(np.asarray(rgb)[:, :, ::-1]))


def find_faces(still: Still) -> list[Face]:
    network, _ = load_networks()
    prepared, placement = face_input(still)
    names = [f"out{index}" for index in range(12)]
    outputs = _run(network, "in0", prepared, names)
    # three strides of each value in turn: class and object scores, boxes, landmarks
    levels = [FaceLevel(*outputs[level :: len(STRIDES)]) for level in range(len(STRIDES))]
    return decode_faces(levels, placement)


def find_people(still: Still) -> list[Person]:
    _, network = load_networks()
    prepared, placement = people_input(still)
    names = [f"{kind}_pred_stride_{stride}" for stride in STRIDES for kind in ("cls", "dis")]
    outputs = _run(network, "input.1", prepared, names)
    levels = [PersonLevel(*outputs[at : at + 2]) for at in range(0, len(outputs), 2)]
    return decode_people(levels, placement)


def face_input(still: Still) -> tuple[ncnn.Mat, Placement]:
    """pad a still's raw pixels with zeros at the right and bottom"""
    placement = Placement.at_corner(still.size, still.pixels_size)
    width, height = placement.resized
    padded = np.zeros((placement.input_height, placement.input_width, 3), np.uint8)
    padded[:height, :width] = still.pixels
    prepared = ncnn.Mat.from_pixels(
        padded, ncnn.Mat.PixelType.PIXEL_BGR, placement.input_width, placement.input_height
    )
    return prepared, placement


def people_input(still: Still) -> tuple[ncnn.Mat, Placement]:
    """resize a still, pad it evenly with zeros and normalize the whole input"""
    width, height = still.pixels_size
    long_side = max(width, height)
    resized = (
        max(1, width * PEOPLE_LONG_SIDE // long_side),
        max(1, height * PEOPLE_LONG_SIDE // long_side),
    )
    placement = Placement.centred(still.size, resized)
    prepared = ncnn.copy_make_border(
        ncnn.Mat.from_pixels_resize(
            still.pixels, ncnn.Mat.PixelType.PIXEL_BGR, width, height, *resized
        ),
        placement.top,
        placement.input_height - resized[1] - placement.top,
        placement.left,
        placement.input_width - resized[0] - placement.left,
        ncnn.BorderType.BORDER_CONSTANT,
        0,
    )
    prepared.substract_mean_normalize(PEOPLE_MEAN, PEOPLE_SCALE)
    return prepared, placement


@cache
def load_networks() -> tuple[ncnn.Net, ncnn.Net]:
    """load the face and person networks, keeping them only once both have loaded whole"""
    return _load("face_detection_yunet_2023mar"), _load("nanodet_m")


def _load(name: str) -> ncnn.Net:
    network = ncnn.Net()
    network.opt.num_threads = 1
    _check(network.load_param(str(NETWORKS / f"{name}.param")), f"{name} network's layers")
    _check(network.load_model(str(NETWORKS / f"{name}.bin")), f"{name} network's weights")
    return network


def _run(network: ncnn.Net, input_name: str, prepared: ncnn.Mat, names: list[str]) -> list[Floats]:
    """run a network and read the named outputs, giving back the memory the run took.

    a network's own pools would keep that memory, over 100 MB, for as long as the process lives.
    """
    extractor = network.create_extractor()
    blobs, workspace = ncnn.PoolAllocator(), ncnn.PoolAllocator()
    extractor.set_blob_allocator(blobs)
    extractor.set_workspace_allocator(workspace)
    try:
        _check(extractor.input(input_name, prepared), f"network input {input_name}")
        return [_read(extractor, name) for name in names]
    finally:
        # the extractor's buffers come from the pools, so it lets go of them first
        extractor.clear()
        blobs.clear()
        workspace.clear()


def _read(extractor: ncnn.Extractor, name: str) -> Floats:
    """copy one output, since its array would share memory that the run gives back"""
    status, output = extractor.extract(name)
    _check(status, f"network output {name}")
    return np.array(output.numpy())


def _check(status: int, step: str) -> None:
    """raise on the status ncnn returns where it fails, since it raises nothing itself"""
    if status != 0:
        raise RuntimeError(f"ncnn failed with status {status}: {step}")
