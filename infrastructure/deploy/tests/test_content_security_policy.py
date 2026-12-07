"""check that the app's pages allow the site's scripts and exactly index.html's inline scripts"""

from __future__ import annotations

import base64
import hashlib
import re
import unittest
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[3]
CADDYFILE = REPOSITORY / "infrastructure" / "Caddyfile.prod"
INDEX = REPOSITORY / "frontend" / "index.html"

# a directive line, so a policy commented out or sent report-only isn't counted
POLICY_LINE = re.compile(r'^\s*header\s+Content-Security-Policy\s+"([^"]+)"\s*$')
INLINE_SCRIPT = re.compile(r"<script(?![^>]*\ssrc=)[^>]*>(.*?)</script>", re.DOTALL)


def enforced_policies(caddyfile: str) -> list[str]:
    return [
        match[1]
        for line in caddyfile.splitlines()
        if (match := POLICY_LINE.match(line))
    ]


def script_sources(policy: str) -> set[str]:
    for directive in policy.split(";"):
        name, *sources = directive.split() or [""]
        if name == "script-src":
            return set(sources)
    return set()


def inline_script_hashes(html: str) -> set[str]:
    return {
        f"'sha256-{base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()}'"
        for body in INLINE_SCRIPT.findall(html)
    }


class ContentSecurityPolicyTests(unittest.TestCase):
    def test_scripts_come_from_the_site_and_exactly_index_html_s_inline_scripts(
        self,
    ) -> None:
        policies = enforced_policies(CADDYFILE.read_text(encoding="utf-8"))
        self.assertEqual(
            len(policies), 1, "the production server sends one enforced policy"
        )
        # the build serves index.html's inline scripts as written, so their hashes hold for the built page
        hashes = inline_script_hashes(INDEX.read_text(encoding="utf-8"))
        self.assertEqual(len(hashes), 2)
        self.assertEqual(script_sources(policies[0]), {"'self'", *hashes})


if __name__ == "__main__":
    unittest.main()
