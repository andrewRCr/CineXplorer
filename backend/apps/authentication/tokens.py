"""the refresh token behind a password sign-in"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import cast

from django.contrib.auth.base_user import AbstractBaseUser
from django.utils.crypto import constant_time_compare
from ninja_jwt.token_blacklist.models import OutstandingToken
from ninja_jwt.tokens import RefreshToken

AUTH_HASH_CLAIM = "auth_hash"


class SignInToken(RefreshToken):
    """refresh token that renews only under the password it was issued with.

    it carries the keyed hash of the password that Django keeps in a session.
    """

    # a version of the site that doesn't check the password refuses this type
    token_type = "sign_in"  # noqa: S105
    # page scripts can read an access token, so the hash stays out of it
    no_copy_claims = (*RefreshToken.no_copy_claims, AUTH_HASH_CLAIM)

    @classmethod
    def for_user(cls, user: AbstractBaseUser) -> SignInToken:
        """issue a token, recording its ID and dates for revocation but not the token itself"""
        token = cls()
        token.payload["user_id"] = user.pk
        token.payload[AUTH_HASH_CLAIM] = user.get_session_auth_hash()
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
