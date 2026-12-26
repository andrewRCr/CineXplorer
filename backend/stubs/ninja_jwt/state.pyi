"""Type stub file for django-ninja-jwt state.

Declares the one call the project makes on the shared token backend.

Maintenance Contract:
Synchronized with: django-ninja-jwt 5.4.5 (as of 2026-12-24)
Last verified: 2026-12-24

When upgrading django-ninja-jwt, verify `decode` against `ninja_jwt/backends.py`.
"""

from __future__ import annotations

class TokenBackend:
    """Signs and reads tokens with the configured key."""

    def decode(self, token: str, verify: bool = True) -> dict[str, object]:
        """Return a token's claims.

        Raises:
            TokenBackendError: the token is malformed, expired or not signed by this site
        """

token_backend: TokenBackend
