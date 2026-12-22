"""Type stubs for ncnn.

Provides type annotations for the calls the still detector makes: loading a network, running it,
and turning pixels into its input.
NO official type stubs exist for ncnn, whose Python module is compiled and ships no type files.

Maintenance Contract:
Synchronized with: ncnn 1.0.20261020

When upgrading ncnn:
1. Check whether the package now ships type files; if so, remove this stub
2. Compare each signature with `help(ncnn.Net)`, `help(ncnn.Extractor)` and `help(ncnn.Mat)`
3. Run the still detector's tests: they run the real networks
4. Update "Synchronized with" above

`load_param`, `load_model`, `input` and `extract` return a status, zero for success, and raise
nothing when they fail. Callers must check it.
"""

from collections.abc import Sequence
from enum import Enum

import numpy as np
from numpy.typing import NDArray

class Option:
    num_threads: int

class BorderType(Enum):
    BORDER_CONSTANT = 0
    BORDER_REPLICATE = 1

class Mat:
    class PixelType(Enum):
        PIXEL_RGB = 1
        PIXEL_BGR = 2

    @property
    def w(self) -> int: ...
    @property
    def h(self) -> int: ...
    @property
    def c(self) -> int: ...
    @staticmethod
    def from_pixels(array: NDArray[np.uint8], type: PixelType, w: int, h: int) -> Mat: ...
    @staticmethod
    def from_pixels_resize(
        array: NDArray[np.uint8],
        type: PixelType,
        w: int,
        h: int,
        target_width: int,
        target_height: int,
    ) -> Mat: ...
    def substract_mean_normalize(self, mean: Sequence[float], norm: Sequence[float]) -> None: ...
    def numpy(self) -> NDArray[np.float32]: ...

class PoolAllocator:
    def __init__(self) -> None: ...
    def clear(self) -> None: ...

class Extractor:
    def set_blob_allocator(self, allocator: PoolAllocator) -> None: ...
    def set_workspace_allocator(self, allocator: PoolAllocator) -> None: ...
    def clear(self) -> None: ...
    def input(self, blob_name: str, in_: Mat, /) -> int: ...
    def extract(self, blob_name: str) -> tuple[int, Mat]: ...

class Net:
    opt: Option
    def __init__(self) -> None: ...
    def load_param(self, protopath: str) -> int: ...
    def load_model(self, modelpath: str) -> int: ...
    def create_extractor(self) -> Extractor: ...

def copy_make_border(
    src: Mat, top: int, bottom: int, left: int, right: int, type: BorderType, v: float
) -> Mat: ...
