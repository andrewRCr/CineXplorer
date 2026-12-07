"""check the app pages' policy: the site's scripts, index.html's running inline scripts, and sign-in's forms"""

from __future__ import annotations

import base64
import hashlib
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[3]
CADDYFILE = REPOSITORY / "infrastructure" / "Caddyfile.prod"
INDEX = REPOSITORY / "frontend" / "index.html"

# a directive line, so a policy commented out or sent report-only isn't counted
POLICY_LINE = re.compile(r'^\s*header\s+Content-Security-Policy\s+"([^"]+)"\s*$')
# a script of any other type is a data block, which a browser doesn't run
RUNNING_TYPES = {"", "text/javascript", "application/javascript", "module"}


class InlineScripts(HTMLParser):
    """the text of each inline script a browser runs; a commented-out one never reaches it"""

    def __init__(self) -> None:
        super().__init__()
        self.bodies: list[str] = []
        self._body: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "script":
            return
        attributes = dict(attrs)
        runs = (attributes.get("type") or "").strip().lower() in RUNNING_TYPES
        self._body = [] if runs and "src" not in attributes else None

    def handle_data(self, data: str) -> None:
        if self._body is not None:
            self._body.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "script" and self._body is not None:
            self.bodies.append("".join(self._body))
            self._body = None


def enforced_policies(caddyfile: str) -> list[str]:
    return [
        match[1]
        for line in caddyfile.splitlines()
        if (match := POLICY_LINE.match(line))
    ]


def directives(policy: str) -> dict[str, set[str]]:
    parsed: dict[str, set[str]] = {}
    for directive in policy.split(";"):
        name, *sources = directive.split() or [""]
        if name:
            parsed[name] = set(sources)
    return parsed


def inline_script_hashes(html: str) -> set[str]:
    scripts = InlineScripts()
    scripts.feed(html)
    scripts.close()
    return {
        f"'sha256-{base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()}'"
        for body in scripts.bodies
    }


class ContentSecurityPolicyTests(unittest.TestCase):
    def setUp(self) -> None:
        policies = enforced_policies(CADDYFILE.read_text(encoding="utf-8"))
        self.assertEqual(
            len(policies), 1, "the production server sends one enforced policy"
        )
        self.policy = directives(policies[0])

    def test_scripts_come_from_the_site_and_exactly_index_html_s_inline_scripts(
        self,
    ) -> None:
        # the build serves index.html's inline scripts as written, so their hashes hold for the built page
        hashes = inline_script_hashes(INDEX.read_text(encoding="utf-8"))
        self.assertEqual(len(hashes), 2)
        self.assertEqual(self.policy.get("script-src"), {"'self'", *hashes})
        # either would take precedence over script-src for script elements or event handlers
        self.assertNotIn("script-src-elem", self.policy)
        self.assertNotIn("script-src-attr", self.policy)

    def test_forms_post_to_the_site_and_the_two_sign_in_providers(self) -> None:
        # sign-in posts to the site, whose answer redirects to the provider, and the browser checks both
        self.assertEqual(
            self.policy.get("form-action"),
            {"'self'", "https://accounts.google.com", "https://github.com"},
        )


if __name__ == "__main__":
    unittest.main()
