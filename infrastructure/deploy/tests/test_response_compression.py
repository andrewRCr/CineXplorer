"""check which responses the production web image compresses"""

from __future__ import annotations

import base64
import gzip
import hashlib
import json
import os
import re
import shutil
import subprocess
import time
import unittest
from http.client import HTTPConnection, HTTPException
from uuid import uuid4

BACKEND_BODY = json.dumps({"results": ["fixture movie"] * 150}).encode()
BACKEND_SERVER = f"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = {BACKEND_BODY!r}
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever()
"""
# readers take only the start of their replies until all have one open, as slow connections would
SLOW_READERS = """
import hashlib
import json
import socket
import sys
import time
from http.client import HTTPConnection

host, path = sys.argv[1:]
deadline = time.monotonic() + 10
while True:
    try:
        socket.create_connection((host, 80), timeout=1).close()
        break
    except OSError:
        if time.monotonic() > deadline:
            raise
        time.sleep(0.1)
connections = []
for _ in range(128):
    connection = HTTPConnection(host)
    connection.sock = socket.socket()
    connection.sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
    connection.sock.settimeout(5)
    connection.sock.connect((host, 80))
    connections.append(connection)
for connection in connections:
    connection.request("GET", path, headers={"Host": "127.0.0.1", "Accept-Encoding": "zstd, gzip"})
time.sleep(2)
replies = []
for connection in connections:
    connection.sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 1 << 20)
    reply = connection.getresponse()
    body = hashlib.sha256(reply.read()).hexdigest()
    replies.append((reply.status, reply.getheader("Content-Encoding"), body))
print(json.dumps([len(replies), sorted(set(replies))]))
"""


def docker(*args: str) -> str:
    executable = shutil.which("docker")
    assert executable is not None, "Docker is required to check the production image"
    return subprocess.check_output(  # noqa: S603 — repository-owned Docker invocation
        [executable, *args], text=True, timeout=30
    ).strip()


def start_web(name: str, network: str) -> None:
    """start the production web image within its memory limit, with nowhere else to put an overrun

    it gets no swap, and send buffers too small to take a large reply whole on any machine
    """
    docker(
        "run",
        "-d",
        "--memory=128m",
        "--memory-swap=128m",
        "--sysctl=net.ipv4.tcp_wmem=4096 16384 65536",
        "--cpus=1",
        "--name",
        name,
        "--network",
        network,
        "-p",
        "127.0.0.1::80",
        "-e",
        "SITE_ADDRESS=http://127.0.0.1",
        "-e",
        "ADMIN_BASIC_AUTH_USER=test",
        "-e",
        "ADMIN_BASIC_AUTH_HASH=$2a$14$GXTj40eeuC4B6i.mhp1NyuXZaouruJEVh8oy62tl3oMskipzHzhWa",
        os.environ.get("WEB_IMAGE", "cinexplorer-web:ci"),
    )


class ResponseCompressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        name = f"cinexplorer-compression-{uuid4().hex[:12]}"
        web = f"{name}-web"
        backend = f"{name}-backend"
        docker("network", "create", name)
        cls.addClassCleanup(docker, "network", "rm", name)
        docker(
            "run",
            "-d",
            "--rm",
            "--memory=128m",
            "--cpus=1",
            "--name",
            backend,
            "--network",
            name,
            "--network-alias",
            "backend",
            "--entrypoint",
            "python",
            os.environ.get("BACKEND_IMAGE", "cinexplorer-backend:ci"),
            "-c",
            BACKEND_SERVER,
        )
        cls.addClassCleanup(docker, "rm", "-f", backend)
        cls.addClassCleanup(docker, "rm", "-f", web)
        start_web(web, name)
        cls.network = name
        cls.port = int(docker("port", web, "80/tcp").rsplit(":", 1)[1])
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            try:
                status, _, body = cls.get("/api/movies/browse")
                if status == 200 and body == BACKEND_BODY:
                    return
            except (OSError, HTTPException):
                pass
            time.sleep(0.1)
        raise RuntimeError("The production web image could not reach the test backend")

    @classmethod
    def get(
        cls, path: str, *, encoding: str | None = None, admin: bool = False
    ) -> tuple[int, str | None, bytes]:
        headers = {}
        if encoding is not None:
            headers["Accept-Encoding"] = encoding
        if admin:
            credentials = base64.b64encode(b"test:compression-test").decode("ascii")
            headers["Authorization"] = f"Basic {credentials}"
        connection = HTTPConnection("127.0.0.1", cls.port, timeout=3)
        try:
            connection.request("GET", path, headers=headers)
            response = connection.getresponse()
            return response.status, response.getheader("Content-Encoding"), response.read()
        finally:
            connection.close()

    def test_pages_and_built_scripts_can_be_compressed(self) -> None:
        status, _, page = self.get("/")
        assert status == 200
        script = re.search(rb'<script\b[^>]*\bsrc="(/assets/[^"]+\.js)"', page)
        assert script is not None, "the production page references a built script"
        script_path = script[1].decode()
        status, _, javascript = self.get(script_path)
        assert status == 200
        self.assert_compressed("/", page)
        self.assert_compressed(script_path, javascript)

    def test_many_visitors_can_load_the_largest_script_at_once(self) -> None:
        page = self.get("/")[2]
        scripts = set(re.findall(rb'"(/assets/[^"]+\.js)"', page))
        path = max(
            (script.decode() for script in scripts), key=lambda script: len(self.get(script)[2])
        )
        expected = [200, "zstd", hashlib.sha256(self.get(path, encoding="zstd")[2]).hexdigest()]
        web = f"{self.network}-busy"
        self.addCleanup(docker, "rm", "-f", web)
        start_web(web, self.network)
        executable = shutil.which("docker")
        assert executable is not None
        readers = subprocess.run(  # noqa: S603 — repository-owned Docker invocation
            [
                executable,
                "run",
                "--rm",
                "--network",
                self.network,
                "--entrypoint",
                "python",
                os.environ.get("BACKEND_IMAGE", "cinexplorer-backend:ci"),
                "-c",
                SLOW_READERS,
                web,
                path,
            ],
            capture_output=True,
            check=False,
            text=True,
            timeout=60,
        )
        state = docker(
            "inspect", "-f", "{{.State.Status}}, out of memory: {{.State.OOMKilled}}", web
        )
        assert state == "running, out of memory: false", f"the web server is {state}"
        assert readers.returncode == 0, readers.stderr
        assert json.loads(readers.stdout) == [128, [expected]]

    def test_catalog_and_personal_lists_can_be_compressed(self) -> None:
        for path in (
            "/api/movies/browse",
            "/api/movies/search?query=fixture",
            "/api/genres",
            "/api/keywords",
            "/api/keywords/search",
            "/api/people",
            "/api/people?page=2",
            "/api/people/search",
            "/api/user-movie-data/movies",
            "/api/user-movie-data/history/changes",
        ):
            self.assert_compressed(path, BACKEND_BODY)
        status, encoding, _ = self.get("/api/movies/browse", encoding="zstd, gzip")
        assert status == 200
        assert encoding == "zstd"

    def assert_compressed(self, path: str, expected_body: bytes) -> None:
        for encoding in ("gzip", "zstd"):
            with self.subTest(path=path, encoding=encoding):
                status, actual_encoding, body = self.get(path, encoding=encoding)
                assert status == 200
                assert actual_encoding == encoding, actual_encoding
                if encoding == "gzip":
                    decoded = gzip.decompress(body)
                else:
                    zstd = shutil.which("zstd")
                    assert zstd is not None, "zstd is required to check compressed responses"
                    decoded = subprocess.check_output(  # noqa: S603 — decode the test response
                        [zstd, "-qdc"], input=body, timeout=10
                    )
                assert decoded == expected_body

    def test_other_backend_responses_are_plain_even_with_encoding_requested(self) -> None:
        for path in (
            "/api/auth/refresh",
            "/api/token/",
            "/api/csrf/",
            "/api/register/",
            "/api/profile/",
            "/_allauth/browser/v1/auth/session",
            "/accounts/login/",
            "/admin/",
            "/api/new-endpoint",
            "/static/admin/js/core.js",
            "/api/movies",
            "/api/user-movie-data",
            "/api/genres/",
            "/api/genres-extra",
            "/api/keywords-extra",
            "/api/people-extra",
            "/api/Genres",
            "/api/Movies/browse",
            "/api//genres",
        ):
            with self.subTest(path=path):
                assert self.get(path, encoding="gzip, zstd", admin=path == "/admin/") == (
                    200,
                    None,
                    BACKEND_BODY,
                )

    def test_no_accepted_encoding_returns_plain_bytes(self) -> None:
        assert self.get("/api/movies/browse") == (200, None, BACKEND_BODY)
