"""serve scripted image responses over real loopback connections"""

from collections import deque
from collections.abc import Generator
from contextlib import contextmanager, suppress
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Event, Lock, Thread


@dataclass(frozen=True)
class ImageResponse:
    """describe a response, with delays in seconds and headers sent as given"""

    status: int = 200
    headers: tuple[tuple[str, str], ...] = ()
    body: bytes | tuple[bytes, ...] = b""
    header_delay: float = 0
    header_byte_delay: float = 0
    body_delay: float = 0


@dataclass(frozen=True)
class ImageRequest:
    path: str
    headers: dict[str, str]


@dataclass
class ImageServer:
    base_url: str
    _pending: deque[ImageResponse]
    _received: list[ImageRequest] = field(default_factory=list[ImageRequest])
    _lock: Lock = field(default_factory=Lock)

    def take_response(self, request: ImageRequest) -> ImageResponse:
        """record a request and take the next response under the same lock"""
        with self._lock:
            self._received.append(request)
            return self._pending.popleft() if self._pending else ImageResponse(status=500)

    @property
    def requests(self) -> list[ImageRequest]:
        """return a snapshot of the requests received so far"""
        with self._lock:
            return self._received.copy()


@contextmanager
def serve_images(*responses: ImageResponse) -> Generator[ImageServer]:
    """serve one response per request in arrival order, then return 500"""
    stop = Event()

    class Handler(BaseHTTPRequestHandler):
        timeout = 1.0

        def do_GET(self) -> None:
            request = ImageRequest(self.path, dict(self.headers.items()))
            response = server.take_response(request)

            if stop.wait(response.header_delay):
                return
            reason, _ = self.responses.get(response.status, ("", ""))
            headers = f"HTTP/1.1 {response.status} {reason}\r\n"
            headers += "".join(f"{name}: {value}\r\n" for name, value in response.headers)
            wire = (headers + "\r\n").encode("ascii")
            chunks = (response.body,) if isinstance(response.body, bytes) else response.body
            with suppress(ConnectionError):
                if response.header_byte_delay:
                    for index, byte in enumerate(wire):
                        if index and stop.wait(response.header_byte_delay):
                            return
                        self.wfile.write(bytes([byte]))
                else:
                    self.wfile.write(wire)
                for index, chunk in enumerate(chunks):
                    if index and stop.wait(response.body_delay):
                        return
                    self.wfile.write(chunk)

        def log_message(self, format: str, *args: object) -> None:
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as httpd:
        httpd.daemon_threads = False
        server = ImageServer(f"http://127.0.0.1:{httpd.server_port}", deque(responses))
        thread = Thread(target=httpd.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
        thread.start()
        try:
            yield server
        finally:
            stop.set()
            httpd.shutdown()
            thread.join()
