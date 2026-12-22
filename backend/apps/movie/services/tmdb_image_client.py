"""download one TMDB still within fixed time, size and dimension limits"""

import socket
import ssl
from collections.abc import Buffer
from concurrent.futures import Future
from contextlib import ExitStack
from dataclasses import dataclass
from http.client import HTTPConnection, HTTPException, HTTPResponse, IncompleteRead
from io import BufferedReader, BytesIO, RawIOBase
from socket import AddressFamily, SocketKind
from threading import Thread
from time import monotonic
from typing import cast
from urllib.parse import urlsplit

from PIL import Image

_MAX_BYTES = 2 * 1024 * 1024
_HEADERS = {"Accept-Encoding": "identity", "Connection": "close"}
_TLS = ssl.create_default_context()

type _Address = tuple[str, int] | tuple[str, int, int, int] | tuple[int, bytes]
type _AddressInfo = tuple[AddressFamily, SocketKind, int, str, _Address]


class StillDownloadError(Exception):
    """a still could not be downloaded within the client's limits"""


class StillDeadlineExceededError(StillDownloadError):
    pass


class StillConnectionError(StillDownloadError):
    pass


class StillHTTPStatusError(StillDownloadError):
    pass


class StillRedirectError(StillHTTPStatusError):
    pass


class StillInvalidResponseError(StillDownloadError):
    pass


class StillBodyTooLargeError(StillDownloadError):
    pass


class StillIncompleteBodyError(StillDownloadError):
    pass


class StillDimensionsTooLargeError(StillDownloadError):
    pass


class StillInvalidImageError(StillDownloadError):
    pass


def _remaining(deadline: float) -> float:
    seconds = deadline - monotonic()
    if seconds <= 0:
        raise TimeoutError
    return seconds


def _connect(host: str, port: int, deadline: float) -> socket.socket:
    addresses: Future[list[_AddressInfo]] = Future()

    def resolve() -> None:
        try:
            addresses.set_result(socket.getaddrinfo(host, port, type=socket.SOCK_STREAM))
        except (OSError, UnicodeError) as error:
            addresses.set_exception(error)

    # the system resolver can block independently of any socket timeout
    Thread(target=resolve, daemon=True).start()
    for family, kind, proto, _, address in addresses.result(timeout=_remaining(deadline)):
        with ExitStack() as attempt:
            try:
                connection = attempt.enter_context(socket.socket(family, kind, proto))
                connection.settimeout(_remaining(deadline))
                connection.connect(address)
            except OSError:
                continue
            attempt.pop_all()
            return connection
    _remaining(deadline)
    raise StillConnectionError


@dataclass
class _DeadlineReader(RawIOBase):
    connection: socket.socket
    deadline: float

    def readable(self) -> bool:
        return True

    def readinto(self, buffer: Buffer, /) -> int:
        self.connection.settimeout(_remaining(self.deadline))
        return self.connection.recv_into(buffer)

    def makefile(self, mode: str) -> BufferedReader:
        # read header lines without pulling in body bytes
        return BufferedReader(self, buffer_size=1)


def _read_still(response: HTTPResponse, deadline: float) -> bytes:
    response.begin()
    _remaining(deadline)
    if response.status in (300, 301, 302, 303, 307, 308):
        raise StillRedirectError
    if response.status != 200:
        raise StillHTTPStatusError
    if (declared := response.getheader("Content-Length")) is not None:
        length = int(declared)
        if length > _MAX_BYTES:
            raise StillBodyTooLargeError
        if length != response.length:
            raise StillInvalidResponseError

    data = response.read() if response.length is not None else response.read(_MAX_BYTES + 1)
    _remaining(deadline)
    if len(data) > _MAX_BYTES:
        raise StillBodyTooLargeError
    return data


class TMDBImageClient:
    """downloads stills from TMDB's image host, sending no credentials and following no redirect"""

    base_url = "https://image.tmdb.org"

    def get_still(self, backdrop_path: str) -> bytes:
        """download a film's 1280px still, within 3 seconds and 2 MB in all

        the image's header is read, but its pixels are not decoded, so they can still prove cut off

        Args:
            backdrop_path: the still's TMDB path, with its leading slash

        Raises:
            StillDownloadError: the download failed or passed a limit, which its subclass names
        """
        deadline = monotonic() + 3
        try:
            origin = urlsplit(self.base_url)
            host = origin.hostname
            if host is None or origin.scheme not in ("http", "https"):
                raise StillConnectionError
            port = origin.port or (443 if origin.scheme == "https" else 80)
            with ExitStack() as stack:
                connection = stack.enter_context(_connect(host, port, deadline))
                if origin.scheme == "https":
                    connection.settimeout(_remaining(deadline))
                    connection = stack.enter_context(
                        _TLS.wrap_socket(connection, server_hostname=host)
                    )
                connection.settimeout(_remaining(deadline))
                http = HTTPConnection(host, port)
                http.sock = connection
                http.request("GET", f"/t/p/w1280{backdrop_path}", headers=_HEADERS)
                # the response parser only needs the socket's makefile method
                reader = _DeadlineReader(connection, deadline)
                with HTTPResponse(cast(socket.socket, reader), method="GET") as response:
                    data = _read_still(response, deadline)
        except TimeoutError:
            raise StillDeadlineExceededError from None
        except IncompleteRead:
            raise StillIncompleteBodyError from None
        except OSError:
            raise StillConnectionError from None
        except (HTTPException, ValueError):
            raise StillInvalidResponseError from None

        try:
            # limit header inspection to still formats with lazy pixel loading
            with Image.open(BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as image:
                if max(image.size) > 1280:
                    raise StillDimensionsTooLargeError
        except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
            raise StillInvalidImageError from None
        return data
