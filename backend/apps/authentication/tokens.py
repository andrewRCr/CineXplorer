"""the refresh token behind a password sign-in"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from datetime import UTC, datetime
from typing import TYPE_CHECKING, cast
from uuid import uuid4

from django.contrib.auth.base_user import AbstractBaseUser
from django.core.cache import cache
from django.utils.crypto import constant_time_compare
from ninja_jwt.exceptions import TokenBackendError
from ninja_jwt.state import token_backend
from ninja_jwt.token_blacklist.models import OutstandingToken
from ninja_jwt.tokens import RefreshToken

from apps.authentication.utils import get_jwt_settings

if TYPE_CHECKING:
    from apps.users.models import User

AUTH_HASH_CLAIM = "auth_hash"
SIGN_IN_CLAIM = "sid"
# marks a demo account's tokens. page scripts read it in the access token.
DEMO_CLAIM = "demo"

logger = logging.getLogger("cinexplorer.auth")


def _ended_key(sign_in: object) -> str:
    return f"ended-sign-in:{sign_in}"


def _log_cache_error(error: Exception) -> None:
    logger.error("Ended sign-ins unavailable: %s", type(error).__name__)


def has_ended(claims: Mapping[str, object]) -> bool:
    """whether a sign-out has ended the sign-in a token's claims belong to"""
    sign_in = claims.get(SIGN_IN_CLAIM)
    if sign_in is None:
        return False
    try:
        return cache.get(_ended_key(sign_in)) is not None
    except Exception as error:  # noqa: BLE001 - an access token still expires within minutes
        _log_cache_error(error)
        return False


def _read_claims(token_value: str) -> dict[str, object]:
    """a genuine, unexpired token's claims, whether or not it was revoked"""
    try:
        return token_backend.decode(token_value)
    except TokenBackendError:
        return {}


def end_sign_in(token_value: str) -> None:
    """refuse every token of the sign-in this refresh token belongs to, renewed ones included"""
    sign_in = _read_claims(token_value).get(SIGN_IN_CLAIM)
    if sign_in is None:
        return
    try:
        lifetime = get_jwt_settings().refresh_lifetime
        cache.set(_ended_key(sign_in), 1, timeout=int(lifetime.total_seconds()))
    except Exception as error:  # noqa: BLE001 - the refresh token itself is revoked either way
        _log_cache_error(error)


def current_sign_in(token_value: str) -> str | None:
    """the ID of the sign-in a browser's refresh token belongs to, unless it has ended"""
    claims = _read_claims(token_value)
    sign_in = claims.get(SIGN_IN_CLAIM)
    return sign_in if isinstance(sign_in, str) and not has_ended(claims) else None


class SignInToken(RefreshToken):
    """refresh token that renews only under the password it was issued with.

    it carries the keyed hash of the password that Django keeps in a session.
    """

    # a version of the site that doesn't check the password refuses this type
    token_type = "sign_in"  # noqa: S105
    # page scripts can read an access token, so the hash stays out of it
    no_copy_claims = (*RefreshToken.no_copy_claims, AUTH_HASH_CLAIM)

    @classmethod
    def for_user(cls, user: AbstractBaseUser, sign_in: str | None = None) -> SignInToken:
        """issue a token, recording its ID and dates for revocation but not the token itself.

        `sign_in` is the ID of the sign-in it belongs to; without one, it starts a new one.
        """
        token = cls()
        token.payload[SIGN_IN_CLAIM] = sign_in or uuid4().hex
        token.payload["user_id"] = user.pk
        token.payload[AUTH_HASH_CLAIM] = user.get_session_auth_hash()
        if cast("User", user).is_demo:
            token.payload[DEMO_CLAIM] = True
        OutstandingToken.objects.create(
            user=user,
            jti=token.payload["jti"],
            token="",
            created_at=datetime.fromtimestamp(cast(int, token.payload["iat"]), UTC),
            expires_at=datetime.fromtimestamp(cast(int, token.payload["exp"]), UTC),
        )
        return token

    def matches_password_of(self, user: AbstractBaseUser) -> bool:
        """whether the user's password is still the one this token was issued with"""
        claim = str(self.payload.get(AUTH_HASH_CLAIM, ""))
        return constant_time_compare(claim, user.get_session_auth_hash())
