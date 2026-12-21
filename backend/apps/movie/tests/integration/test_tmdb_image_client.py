"""exercise still downloads over a real HTTP connection"""

import gzip
import socket
from io import BytesIO
from pathlib import Path
from struct import pack
from time import monotonic
from zlib import crc32

import pytest
from PIL import Image

from apps.movie.services.tmdb_image_client import (
    StillBodyTooLargeError,
    StillConnectionError,
    StillDeadlineExceededError,
    StillDimensionsTooLargeError,
    StillHTTPStatusError,
    StillIncompleteBodyError,
    StillInvalidImageError,
    StillRedirectError,
    TMDBImageClient,
)
from apps.movie.tests.image_server import ImageResponse, ImageServer, serve_images

STILL = "/still.png"
REQUEST_PATH = "/t/p/w1280/still.png"
MAX_BYTES = 2 * 1024 * 1024


def png(width: int = 1, height: int = 1) -> bytes:
    with Image.new("RGB", (width, height)) as image, BytesIO() as output:
        image.save(output, "PNG")
        return output.getvalue()


def png_header(width: int, height: int) -> bytes:
    chunk = b"IHDR" + pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + pack(">I", 13)
        + chunk
        + pack(">I", crc32(chunk))
        + b"\0\0\0\x01IDAT"
    )


def client_for(server: ImageServer) -> TMDBImageClient:
    client = TMDBImageClient()
    client.base_url = server.base_url
    return client


def test_client_uses_tmdb_image_host() -> None:
    assert ORIGINAL_BASE_URL + REQUEST_PATH == "https://image.tmdb.org/t/p/w1280/still.png"


# capture the production address before a test fixture can redirect the class to loopback
ORIGINAL_BASE_URL = TMDBImageClient.base_url


def test_request_path_and_identity_encoding() -> None:
    image = png()
    with serve_images(ImageResponse(body=image)) as server:
        assert client_for(server).get_still(STILL) == image
        [request] = server.requests
    assert request.path == REQUEST_PATH
    assert request.headers.get("Accept-Encoding") == "identity"


def test_request_ignores_authenticated_proxy(monkeypatch: pytest.MonkeyPatch) -> None:
    image = png()
    with (
        serve_images(ImageResponse(body=image)) as proxy,
        serve_images(ImageResponse(body=image)) as server,
    ):
        monkeypatch.setenv("http_proxy", proxy.base_url.replace("://", "://user:password@"))
        monkeypatch.setenv("no_proxy", "")
        assert client_for(server).get_still(STILL) == image
        assert not proxy.requests
        [request] = server.requests
        assert "Proxy-Authorization" not in request.headers


def test_request_ignores_netrc(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    netrc = tmp_path / "netrc"
    netrc.write_text("machine 127.0.0.1 login user password password\n", encoding="ascii")
    netrc.chmod(0o600)
    monkeypatch.setenv("NETRC", str(netrc))
    monkeypatch.setenv("no_proxy", "127.0.0.1")
    image = png()
    with serve_images(ImageResponse(body=image)) as server:
        assert client_for(server).get_still(STILL) == image
        [request] = server.requests
    assert "Authorization" not in request.headers


def test_redirect_is_refused_without_following_it() -> None:
    redirect = ImageResponse(status=302, headers=(("Location", "/redirected"),))
    with serve_images(redirect, ImageResponse(body=png())) as server:
        try:
            with pytest.raises(StillRedirectError, match=r"^$"):
                client_for(server).get_still(STILL)
        finally:
            assert [request.path for request in server.requests] == [REQUEST_PATH]


@pytest.mark.parametrize("status", [201, 204, 404, 500])
def test_non_200_status_is_refused(status: int) -> None:
    with (
        serve_images(ImageResponse(status=status, body=png())) as server,
        pytest.raises(StillHTTPStatusError, match=r"^$"),
    ):
        client_for(server).get_still(STILL)


def test_connection_failure_is_sanitized() -> None:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    client = TMDBImageClient()
    client.base_url = f"http://127.0.0.1:{port}"
    with pytest.raises(StillConnectionError, match=r"^$"):
        client.get_still(STILL)


def test_declared_body_over_limit_is_refused_before_the_body_arrives() -> None:
    response = ImageResponse(
        headers=(("Content-Length", str(MAX_BYTES + 1)),),
        body=(b"", b"x"),
        body_delay=1.25,
    )
    with serve_images(response) as server:
        start = monotonic()
        with pytest.raises(StillBodyTooLargeError, match=r"^$"):
            client_for(server).get_still(STILL)
        # allow 750 ms for loopback and scheduling while the body is still withheld
        assert monotonic() - start < 0.75


def test_undeclared_body_over_limit_is_refused_before_the_rest_arrives() -> None:
    response = ImageResponse(body=(b"x" * (MAX_BYTES + 1), b"x"), body_delay=1.25)
    with serve_images(response) as server:
        start = monotonic()
        with pytest.raises(StillBodyTooLargeError, match=r"^$"):
            client_for(server).get_still(STILL)
        assert monotonic() - start < 0.75


@pytest.mark.parametrize("framing", ["declared", "close", "chunked"])
def test_body_at_limit_is_accepted(framing: str) -> None:
    image = png().ljust(MAX_BYTES, b"\0")
    if framing == "declared":
        response = ImageResponse(headers=(("Content-Length", str(MAX_BYTES)),), body=image)
    elif framing == "chunked":
        chunk = f"{MAX_BYTES:x}\r\n".encode() + image + b"\r\n0\r\n\r\n"
        response = ImageResponse(headers=(("Transfer-Encoding", "chunked"),), body=chunk)
    else:
        response = ImageResponse(body=image)
    with serve_images(response) as server:
        assert client_for(server).get_still(STILL) == image


def test_body_shorter_than_declared_length_is_refused() -> None:
    image = png()
    response = ImageResponse(headers=(("Content-Length", str(len(image) + 1)),), body=image)
    with serve_images(response) as server, pytest.raises(StillIncompleteBodyError, match=r"^$"):
        client_for(server).get_still(STILL)


@pytest.mark.parametrize(("width", "height"), [(1281, 1280), (1280, 1281)])
def test_oversized_dimensions_are_refused_from_the_header(width: int, height: int) -> None:
    with (
        serve_images(ImageResponse(body=png_header(width, height))) as server,
        pytest.raises(StillDimensionsTooLargeError, match=r"^$"),
    ):
        client_for(server).get_still(STILL)


def test_dimensions_at_limit_are_accepted() -> None:
    image = png(1280, 1280)
    with serve_images(ImageResponse(body=image)) as server:
        assert client_for(server).get_still(STILL) == image


def test_complete_header_with_cut_off_pixels_is_accepted() -> None:
    image = png_header(1280, 1280)
    with serve_images(ImageResponse(body=image)) as server:
        assert client_for(server).get_still(STILL) == image


@pytest.mark.parametrize(
    "body",
    [b"this is not an image", png_header(20_000, 20_000)],
    ids=["unidentified", "decompression-bomb"],
)
def test_invalid_image_is_refused(body: bytes) -> None:
    with (
        serve_images(ImageResponse(body=body)) as server,
        pytest.raises(StillInvalidImageError, match=r"^$"),
    ):
        client_for(server).get_still(STILL)


def test_content_encoding_is_never_decoded() -> None:
    response = ImageResponse(headers=(("Content-Encoding", "gzip"),), body=gzip.compress(png()))
    with serve_images(response) as server, pytest.raises(StillInvalidImageError, match=r"^$"):
        client_for(server).get_still(STILL)


@pytest.mark.parametrize(
    "case",
    ["late-headers", "trickled-headers", "late-headers-then-trickle", "stalled", "late-eof"],
)
def test_request_has_one_deadline(case: str) -> None:
    image = png()
    headers = (("Content-Length", str(len(image))),)
    if case == "late-headers":
        response = ImageResponse(headers=headers, body=image, header_delay=3.25)
    elif case == "trickled-headers":
        response = ImageResponse(headers=headers, body=image, header_byte_delay=0.085)
    elif case == "late-headers-then-trickle":
        chunks = (*(bytes([byte]) for byte in image[:5]), image[5:])
        response = ImageResponse(headers=headers, body=chunks, header_delay=2.4, body_delay=0.17)
    elif case == "stalled":
        response = ImageResponse(headers=headers, body=(image[:5], b""), body_delay=3.25)
    else:
        response = ImageResponse(headers=headers, body=(image[:-1], image[-1:]), body_delay=3.18)

    with serve_images(response) as server:
        start = monotonic()
        with pytest.raises(StillDeadlineExceededError, match=r"^$"):
            client_for(server).get_still(STILL)
        # allow 350 ms for scheduling and catch immediate refusals of the scripted response
        assert 2.75 <= monotonic() - start < 3.35


def test_tls_handshake_shares_the_deadline_and_closes_the_socket() -> None:
    with socket.create_server(("127.0.0.1", 0)) as listener:
        listener.settimeout(0.5)
        client = TMDBImageClient()
        client.base_url = f"https://127.0.0.1:{listener.getsockname()[1]}"
        start = monotonic()
        with pytest.raises(StillDeadlineExceededError, match=r"^$"):
            client.get_still(STILL)
        assert 2.75 <= monotonic() - start < 3.35
        connection, _ = listener.accept()
        with connection, connection.makefile("rb") as received:
            connection.settimeout(0.5)
            assert received.read()


def test_eager_pillow_format_is_refused() -> None:
    with Image.new("RGB", (32, 32)) as icon, BytesIO() as output:
        icon.save(output, "ICO")
        body = output.getvalue()
    with (
        serve_images(ImageResponse(body=body)) as server,
        pytest.raises(StillInvalidImageError, match=r"^$"),
    ):
        client_for(server).get_still(STILL)
