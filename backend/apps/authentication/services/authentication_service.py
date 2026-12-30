"""authentication service for registration, login, tokens, and profile management"""

from __future__ import annotations

import hashlib
import logging
import secrets
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Protocol, cast

from allauth.account.adapter import get_adapter
from allauth.account.internal.flows.email_verification import (
    send_verification_email_to_address,
)
from allauth.account.models import (
    EmailAddress,
    EmailConfirmation,
    EmailConfirmationHMAC,
)
from django.conf import settings
from django.contrib.auth import SESSION_KEY, get_user_model
from django.contrib.auth import logout as end_session
from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.models import AbstractUser
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import HttpRequest, HttpResponse
from ninja_jwt.exceptions import TokenError

from apps.authentication.adapters import EMAIL_DELIVERY_FAILURE_MESSAGE, EmailDeliveryError
from apps.authentication.schemas import (
    EmailVerificationInputSchema,
    EmailVerificationResponseSchema,
    HybridTokenRefreshResponseSchema,
    RegisterInputSchema,
    RegisterResponseSchema,
    ResendVerificationInputSchema,
    ResendVerificationResponseSchema,
    TokenObtainInputSchema,
    TokenResponseSchema,
    UserProfileSchema,
)
from apps.authentication.tokens import (
    SIGN_IN_CLAIM,
    SignInToken,
    current_sign_in,
    end_sign_in,
    has_ended,
)
from apps.authentication.utils import (
    JWTSettings,
    blacklist_token,
    check_token_blacklist,
    extract_user_id_from_token,
    get_jwt_settings,
    set_auth_cookie,
)
from apps.core.exceptions import (
    ConflictError,
    InvalidInputError,
    ServiceUnavailableError,
    TooManyRequestsError,
    UpstreamError,
)
from apps.core.services.email_service import UserEmailProtocol, send_welcome_email
from apps.core.utils import build_error_response, get_client_info
from apps.users.demo_end import demo_ends_at
from middleware.logging import get_correlation_id

if TYPE_CHECKING:
    from apps.users.models import User


class UserProtocol(Protocol):
    """user shape used by authentication service"""

    id: int
    username: str
    email: str
    first_name: str
    last_name: str
    is_active: bool

    def set_password(self, raw_password: str | None) -> None:
        """hash and set password"""
        ...

    def save(self, *args: object, **kwargs: object) -> None:
        """persist changes"""
        ...

    def delete(
        self,
        using: object = ...,
        keep_parents: bool = ...,
    ) -> tuple[int, dict[str, int]]:
        """delete user"""
        ...


class UserQuerySetProtocol(Protocol):
    """minimal queryset interface for auth checks"""

    def exists(self) -> bool:
        """return whether the queryset has results"""
        ...


class UserManagerProtocol(Protocol):
    """manager interface for the user model"""

    def create_user(self, **kwargs: str) -> UserProtocol:
        """create a user"""
        ...

    def get(self, **kwargs: object) -> UserProtocol:
        """fetch a single user"""
        ...

    def filter(self, **kwargs: object) -> UserQuerySetProtocol:
        """filter users"""
        ...


class UserModelProtocol(Protocol):
    """user model interface with manager"""

    objects: UserManagerProtocol
    DoesNotExist: type[Exception]

    def __call__(self, **kwargs: str) -> AbstractBaseUser:
        """build a user without saving it"""
        ...


class EmailConfirmationHMACProtocol(Protocol):
    """protocol for EmailConfirmationHMAC dependency injection"""

    @classmethod
    def from_key(cls, key: str) -> EmailConfirmation | None:
        """return confirmation for key or None"""


# resend token configuration
RESEND_TOKEN_EXPIRY_SECONDS = 600  # 10 minutes
RESEND_VERIFICATION_CACHE_PREFIX = "resend_verification_token:"
RESEND_LINK_EXPIRED_MESSAGE = "This resend link has expired. Sign in again to get a new one."

SIGN_UP_EMAIL_FAILURE_MESSAGE = (
    "We couldn't send your verification email, so no account was created. "
    "Try again in a few minutes."
)


def authenticate_counting_failures(
    request: HttpRequest, username: str, password: str
) -> AbstractBaseUser | None:
    """check a password, counting a wrong one against the username or email address typed.

    Raises:
        ValidationError: that name has had too many, so this password wasn't checked
    """
    user = cast(
        AbstractUser | None,
        get_adapter().authenticate(request, username=username, password=password),
    )
    # allauth returns a deactivated account too, for its own pages to explain
    return cast(AbstractBaseUser, user) if user and user.is_active else None


class AuthenticationService:
    """service layer for authentication operations with DI support"""

    def __init__(
        self,
        *,
        user_model: type[AbstractBaseUser] | UserModelProtocol | None = None,
        email_address_model: type[EmailAddress] | None = None,
        email_confirmation_model: type[EmailConfirmation] | None = None,
        email_confirmation_hmac: type[EmailConfirmationHMAC] | None = None,
        authenticate_fn: Callable[..., AbstractBaseUser | None] | None = None,
        validate_password_fn: Callable[[str, AbstractBaseUser], None] | None = None,
        refresh_token_cls: type[SignInToken] | None = None,
        jwt_settings_provider: Callable[[], JWTSettings] | None = None,
        set_cookie: Callable[
            [HttpResponse, str, str, timedelta | None, str],
            None,
        ]
        | None = None,
        blacklist_token_fn: Callable[[SignInToken], None] | None = None,
        check_token_blacklist_fn: Callable[[SignInToken], object] | None = None,
        extract_user_id_fn: Callable[[str], str | int] | None = None,
        build_error_response_fn: Callable[..., dict[str, object]] | None = None,
        client_info_getter: Callable[[HttpRequest], tuple[str, str]] | None = None,
        logger: logging.Logger | None = None,
    ) -> None:
        self._user_model = cast(UserModelProtocol, user_model or get_user_model())
        self._email_address_model = email_address_model or EmailAddress
        self._email_confirmation_model = email_confirmation_model or EmailConfirmation
        self._email_confirmation_hmac = email_confirmation_hmac or EmailConfirmationHMAC
        self._authenticate_fn = authenticate_fn or authenticate_counting_failures
        self._validate_password_fn = validate_password_fn or validate_password
        self._refresh_token_cls = refresh_token_cls or SignInToken
        self._jwt_settings_provider = jwt_settings_provider or get_jwt_settings
        self._set_cookie = set_cookie or set_auth_cookie
        self._blacklist_token_fn = blacklist_token_fn or blacklist_token
        self._check_token_blacklist_fn = check_token_blacklist_fn or check_token_blacklist
        self._extract_user_id_fn = extract_user_id_fn or extract_user_id_from_token
        self._build_error_response_fn = build_error_response_fn or build_error_response
        self._client_info_getter = client_info_getter or get_client_info
        self._logger = logger or logging.getLogger("cinexplorer.auth")

    @staticmethod
    def _mask_email(email: str) -> str:
        """mask email address for display in error responses.

        reveals first character of local part and full domain.
        example: "test@example.com" -> "t***@example.com"
        """
        if "@" not in email:
            return "***"
        local, domain = email.split("@", 1)
        if not local:
            return f"***@{domain}"
        return f"{local[0]}***@{domain}"

    def _generate_resend_token(self, user_id: int) -> str:
        """generate a cryptographically secure resend token and store in cache.

        token is stored as a hash in cache with the user_id as value.
        returns the plain token for inclusion in the response.
        """
        token = secrets.token_urlsafe(48)  # 64 chars base64
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        cache_key = f"{RESEND_VERIFICATION_CACHE_PREFIX}{token_hash}"
        cache.set(cache_key, user_id, timeout=RESEND_TOKEN_EXPIRY_SECONDS)
        self._logger.debug(f"Generated resend token for user_id={user_id}")
        return token

    def _validate_resend_token(self, token: str) -> int | None:
        """validate a resend token and return the user_id if valid.

        reading does not consume the token; a successful send does.
        returns None if token is invalid, expired, or already used.
        """
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        cache_key = f"{RESEND_VERIFICATION_CACHE_PREFIX}{token_hash}"
        user_id = cache.get(cache_key)
        if user_id is not None:
            self._logger.debug(f"Validated resend token for user_id={user_id}")
        return user_id

    # =========================================================================
    # registration
    # =========================================================================

    def register_user(
        self,
        request: HttpRequest,
        payload: RegisterInputSchema,
    ) -> RegisterResponseSchema:
        """register a new user and send email verification

        Raises:
            ConflictError: the username isn't allowed, or it or the address is taken
            InvalidInputError: the password was refused, with every reason
            ServiceUnavailableError: the verification email wasn't sent, so no account was
                created. allauth also holds back an email that soon follows another.
        """
        correlation_id = get_correlation_id(request) or "unknown"
        log_context = {"correlation_id": correlation_id}
        forbidden_usernames = settings.FORBIDDEN_USERNAMES
        # allauth lowercases an email before matching it at sign-in, so store it lowercase
        email = payload.email.lower()

        if payload.username.lower() in forbidden_usernames:
            self._logger.warning(
                "Registration failed: Forbidden username | "
                f"username={payload.username} | cid={correlation_id}",
                extra=log_context,
            )
            raise ConflictError(f'Username "{payload.username}" is not allowed.')

        if self._user_model.objects.filter(username=payload.username).exists():
            self._logger.warning(
                "Registration failed: Username already exists | "
                f"username={payload.username} | cid={correlation_id}",
                extra=log_context,
            )
            raise ConflictError("Username already associated with an existing account.")

        if self._user_model.objects.filter(email__iexact=email).exists():
            self._logger.warning(
                f"Registration failed: Email already exists | cid={correlation_id}",
                extra=log_context,
            )
            raise ConflictError("Email address already associated with an existing account.")

        account = {
            "username": payload.username,
            "email": email,
            "first_name": payload.first_name or "",
            "last_name": payload.last_name or "",
        }
        try:
            # the unsaved user lets the check refuse a password close to the account's own details
            self._validate_password_fn(payload.password, self._user_model(**account))
        except ValidationError as exc:
            self._logger.warning(
                "Registration failed: Weak password | "
                f"username={payload.username} | cid={correlation_id}",
                extra=log_context,
            )
            raise InvalidInputError(" ".join(exc.messages)) from None

        try:
            with transaction.atomic():
                user = self._user_model.objects.create_user(**account, password=payload.password)

                # create email address record (without sending - we'll send manually)
                email_address = self._email_address_model.objects.create(
                    user=user,
                    email=email,
                    verified=False,
                    primary=True,
                )

                # an email that isn't sent raises, which rolls the new account back
                if not send_verification_email_to_address(request, email_address, signup=True):
                    raise EmailDeliveryError("Verification email held back")
        except IntegrityError as exc:
            # a rival account took the username or address after the checks above, and the
            # database's unique constraints refused this one. the error's text quotes the
            # value, so only its type is logged.
            self._logger.warning(
                "Registration failed: Username or email taken during registration | "
                f"username={payload.username} | cid={correlation_id} | "
                f"error_type={type(exc).__name__}",
                extra=log_context,
            )
            raise ConflictError(
                "Username or email address already associated with an existing account."
            ) from None
        except EmailDeliveryError as exc:
            self._logger.error(
                f"Registration failed: Email sending error | error_type={type(exc).__name__}",
                extra={"error_type": type(exc).__name__},
            )
            raise ServiceUnavailableError(SIGN_UP_EMAIL_FAILURE_MESSAGE) from None

        self._logger.info(
            "Registration successful | "
            f"user_id={user.id} | username={payload.username} | cid={correlation_id}",
            extra=log_context,
        )
        return RegisterResponseSchema(
            message="Registration successful. Please check your email to verify your account.",
            user_id=user.id,
            email=user.email,
            email_sent=True,
        )

    # =========================================================================
    # login / logout / token management
    # =========================================================================

    def obtain_token(
        self,
        request: HttpRequest,
        response: HttpResponse,
        payload: TokenObtainInputSchema,
    ) -> tuple[int, TokenResponseSchema | dict[str, object]]:
        """authenticate user and return JWT tokens"""
        login = payload.login
        password = payload.password

        correlation_id = get_correlation_id(request) or "unknown"
        log_context = {"correlation_id": correlation_id}
        _, user_agent = self._client_info_getter(request)

        if not login or not password:
            return 400, {"error": "Username/email and password are required."}

        try:
            authenticated_user = self._authenticate_fn(
                request=request,
                username=login,
                password=password,
            )
        except ValidationError:
            self._logger.warning(
                f"Login refused: Too many wrong passwords | cid={correlation_id}",
                extra=log_context,
            )
            raise TooManyRequestsError(
                "Too many wrong passwords. Wait up to 15 minutes, or reset your password "
                "and sign in with your email address."
            ) from None

        if not authenticated_user:
            self._logger.warning(
                "Login failed: Invalid credentials | "
                f"cid={correlation_id} | user_agent={user_agent}",
                extra=log_context,
            )
            return 401, {"error": "Unable to authenticate with provided credentials."}

        # single cast after validation - user satisfies both protocol and base class
        user = cast(UserProtocol, authenticated_user)

        if not self._email_address_model.objects.filter(
            user=authenticated_user,
            verified=True,
        ).exists():
            self._logger.warning(
                f"Login failed: Email not verified | user_id={user.id} | cid={correlation_id}",
                extra=log_context,
            )
            resend_token = self._generate_resend_token(user.id)
            return 403, {
                "error": (
                    "Please verify your email address before logging in. "
                    "Check your email for the verification link."
                ),
                "email": self._mask_email(user.email),
                "resend_token": resend_token,
            }

        jwt_settings = self._jwt_settings_provider()
        # one sign-out ends every password sign-in a browser made, so a new one joins the last
        body = self.sign_in(
            response,
            user,
            remember_me=payload.remember_me,
            email_verified=True,
            earlier_sign_in=current_sign_in(
                request.COOKIES.get(jwt_settings.refresh_token_name, "")
            ),
        )

        self._logger.info(
            f"Login successful | user_id={user.id} | "
            f"cid={correlation_id} | user_agent={user_agent}",
            extra=log_context,
        )

        return 200, body

    def sign_in(
        self,
        response: HttpResponse,
        user: UserProtocol,
        *,
        remember_me: bool,
        email_verified: bool,
        earlier_sign_in: str | None = None,
    ) -> dict[str, object]:
        """issue a user's tokens, set the refresh cookie and return the token response's body.

        the caller has already decided that this user may sign in. with `earlier_sign_in`, the
        tokens join that sign-in; without it, they start one of their own.
        """
        jwt_settings = self._jwt_settings_provider()
        refresh = self._refresh_token_cls.for_user(cast(AbstractBaseUser, user), earlier_sign_in)
        refresh.payload["remember_me"] = remember_me
        access_token = str(refresh.access_token)

        self._set_cookie(
            response,
            jwt_settings.refresh_token_name,
            str(refresh),
            jwt_settings.refresh_lifetime if remember_me else None,
            jwt_settings.samesite,
        )
        return {
            "access_token": access_token,
            "user_id": user.id,
            "username": user.username,
            "first_name": user.first_name or None,
            "email_verified": email_verified,
        }

    def hybrid_refresh_token(
        self,
        request: HttpRequest,
        response: HttpResponse,
    ) -> tuple[int, HybridTokenRefreshResponseSchema | dict[str, object]]:
        """refresh access token and rotate refresh cookie (hybrid auth)"""
        try:
            jwt_settings = self._jwt_settings_provider()
            refresh_token_value = request.COOKIES.get(jwt_settings.refresh_token_name)
            if not refresh_token_value:
                return 400, {"error": "No valid refresh token found in cookies."}

            try:
                old_refresh = self._refresh_token_cls(refresh_token_value)
                revoked = self._check_token_blacklist_fn(old_refresh)
            except TokenError as exc:
                if "blacklist" not in str(exc).lower():
                    return 400, {"error": f"Invalid or expired refresh token: {exc!s}"}
                return self._refuse_revoked_refresh(request, refresh_token_value)

            if revoked:
                return self._refuse_revoked_refresh(request, refresh_token_value)

            user_id = old_refresh.payload.get("user_id")
            try:
                user = self._user_model.objects.get(id=user_id)
            except self._user_model.DoesNotExist:
                return 400, {"error": "Refresh token user could not be found."}

            if not user.is_active:
                # refused before a new token is issued; the old one isn't revoked
                correlation_id = get_correlation_id(request) or "unknown"
                self._logger.warning(
                    "Refresh refused: account inactive | "
                    f"user_id={user_id} | cid={correlation_id}",
                    extra={"correlation_id": correlation_id},
                )
                return 401, {"error": "This account is inactive."}

            account = cast(AbstractBaseUser, user)
            signed_out = has_ended(old_refresh.payload)
            if signed_out:
                # from here on the refusal doesn't depend on the record in Redis
                self._blacklist_token_fn(old_refresh)
            if signed_out or not old_refresh.matches_password_of(account):
                correlation_id = get_correlation_id(request) or "unknown"
                reason = "signed out" if signed_out else "issued under an earlier password"
                self._logger.warning(
                    f"Refresh refused: {reason} | user_id={user_id} | cid={correlation_id}",
                    extra={"correlation_id": correlation_id},
                )
                return 401, {"error": "This sign-in has ended. Please sign in again."}

            remember_me = old_refresh.payload.get("remember_me") is True
            # issue the new token only if the old one is revoked, so the old one can't renew too
            with transaction.atomic():
                sign_in = cast(str | None, old_refresh.payload.get(SIGN_IN_CLAIM))
                new_refresh = self._refresh_token_cls.for_user(account, sign_in)
                self._blacklist_token_fn(old_refresh)
            new_refresh.payload["remember_me"] = remember_me
            new_refresh_token = str(new_refresh)
            body: dict[str, object] = {
                "access_token": str(new_refresh.access_token),
                "expires_in": int(jwt_settings.access_lifetime.total_seconds()),
                "issued_at": datetime.now(UTC).isoformat(),
            }

            self._set_cookie(
                response,
                jwt_settings.refresh_token_name,
                new_refresh_token,
                jwt_settings.refresh_lifetime if remember_me else None,
                jwt_settings.samesite,
            )

            correlation_id = get_correlation_id(request) or "unknown"
            self._logger.info(
                f"Hybrid token refresh successful | user_id={user_id} | cid={correlation_id}",
                extra={"correlation_id": correlation_id},
            )
            return 200, body
        except Exception as exc:
            self._logger.error(
                "Unexpected error during hybrid token refresh | error_type=%s",
                type(exc).__name__,
                extra={"error_type": type(exc).__name__},
            )
            raise ServiceUnavailableError(
                "Couldn't renew your session. Try again shortly."
            ) from None

    def _refuse_revoked_refresh(
        self, request: HttpRequest, refresh_token_value: str
    ) -> tuple[int, dict[str, object]]:
        user_id = self._extract_user_id_fn(refresh_token_value)
        correlation_id = get_correlation_id(request) or "unknown"
        _, user_agent = self._client_info_getter(request)
        self._logger.warning(
            "SECURITY: Blacklisted token reuse attempt (hybrid auth) | "
            f"user_id={user_id} | cid={correlation_id} | user_agent={user_agent}",
            extra={"correlation_id": correlation_id},
        )
        return 401, self._build_error_response_fn(
            "Token has been revoked. Please login again.",
            debug_detail="This refresh token has already been used and is no longer valid.",
        )

    def logout(
        self, request: HttpRequest, response: HttpResponse
    ) -> tuple[int, dict[str, object]]:
        """end the browser's session, and its refresh token and cookie"""
        self.end_browser_sign_in(request)
        jwt_settings = self._jwt_settings_provider()
        response.set_cookie(
            jwt_settings.refresh_token_name,
            "",
            max_age=0,
            httponly=True,
            secure=True,
            samesite=jwt_settings.samesite,
            path="/",
            domain=None,
        )
        return 200, {"message": "Logged out successfully."}

    def end_browser_sign_in(self, request: HttpRequest) -> None:
        """end the browser's session and its password sign-in, leaving the refresh cookie.

        the answer clears that cookie or replaces it, as the caller needs.
        """
        # another tab's provider sign-in may be using a session nobody is signed in through
        if SESSION_KEY in request.session:
            end_session(request)
        jwt_settings = self._jwt_settings_provider()
        refresh_token_value = request.COOKIES.get(jwt_settings.refresh_token_name)
        if refresh_token_value:
            end_sign_in(refresh_token_value)
            try:
                refresh = self._refresh_token_cls(refresh_token_value)
            except TokenError:
                # invalid or already revoked credentials cannot renew
                pass
            else:
                # a successful sign-out must persist revocation.
                # storage errors reach the caller.
                refresh.blacklist()

    # =========================================================================
    # profile operations
    # =========================================================================

    def get_user_profile(self, user: UserProtocol) -> UserProfileSchema:
        """return user profile with computed fields"""
        profile = UserProfileSchema.model_validate(user)
        profile.email_verified = self._email_address_model.objects.filter(
            user=user,
            verified=True,
        ).exists()
        profile.full_name = f"{user.first_name} {user.last_name}".strip() or None
        profile.demo_ends_at = demo_ends_at(cast("User", user))
        return profile

    # =========================================================================
    # email verification
    # =========================================================================

    def verify_email(
        self,
        request: HttpRequest,
        payload: EmailVerificationInputSchema,
    ) -> tuple[int, EmailVerificationResponseSchema | dict[str, str]]:
        """verify email address using confirmation key"""
        try:
            confirmation = self._email_confirmation_hmac.from_key(payload.key)

            if not confirmation:
                self._logger.info("HMAC failed, trying database lookup")
                confirmation = self._email_confirmation_model.objects.get(key=payload.key)

            email_address = confirmation.email_address
            if email_address.verified:
                self._logger.warning(
                    f"Email verification skipped: user_id={email_address.user_id} already verified"
                )
                return 400, {"error": "Email address is already verified."}

            self._logger.info(f"Confirming email for user_id={email_address.user_id}")
            confirmation.confirm(request)

            # send welcome email after successful verification
            send_welcome_email(cast(UserEmailProtocol, email_address.user))

            return 200, {
                "message": "Email verified successfully.",
                "email": email_address.email,
            }
        except self._email_confirmation_model.DoesNotExist as exc:
            self._logger.error(
                "Email confirmation was not found | error_type=%s",
                type(exc).__name__,
                extra={"error_type": type(exc).__name__},
            )
            return 400, {"error": "Invalid or expired verification link."}
        except AttributeError as exc:
            self._logger.error(
                "Email verification could not read confirmation data | error_type=%s",
                type(exc).__name__,
                extra={"error_type": type(exc).__name__},
            )
            return 400, {"error": "Invalid or expired verification link."}
        except Exception as exc:
            self._logger.error(
                "Unexpected error during verification | error_type=%s",
                type(exc).__name__,
                extra={"error_type": type(exc).__name__},
            )
            return 400, {"error": "Invalid or expired verification link."}

    def resend_verification(
        self,
        request: HttpRequest,
        payload: ResendVerificationInputSchema,
    ) -> tuple[int, ResendVerificationResponseSchema | dict[str, str]]:
        """resend email verification using opaque token from login error.

        token-based approach prevents user enumeration while enabling resend
        for all login methods (email or username).

        Raises:
            InvalidInputError: the token is unknown, expired or already spent. it is random
                and issued only after a correct password, so refusing it reveals nothing
                about any account.
        """
        # read the token; keep it available until an email has been sent
        user_id = self._validate_resend_token(payload.resend_token)

        if user_id is None:
            self._logger.debug("Resend verification: invalid or expired token")
            raise InvalidInputError(RESEND_LINK_EXPIRED_MESSAGE)

        token_hash = hashlib.sha256(payload.resend_token.encode()).hexdigest()
        cache_key = f"{RESEND_VERIFICATION_CACHE_PREFIX}{token_hash}"
        try:
            user = self._user_model.objects.get(id=user_id)

            # check if already verified (edge case: verified between login and resend)
            if self._email_address_model.objects.filter(
                user=user,
                verified=True,
            ).exists():
                self._logger.info(f"Resend skipped: user_id={user_id} already verified")
                return 200, {"message": "Verification email sent successfully."}

            # send verification email
            try:
                email_address = self._email_address_model.objects.get(
                    user=user,
                    email__iexact=user.email,
                )
                email_address.send_confirmation(request)
                self._logger.info(f"Resend verification email sent to user_id={user_id}")
            except self._email_address_model.DoesNotExist:
                # create EmailAddress record if missing (shouldn't happen normally)
                self._email_address_model.objects.add_email(
                    request,
                    cast(AbstractBaseUser, user),
                    user.email,
                    confirm=True,
                )
                self._logger.info(
                    f"Created EmailAddress and sent verification for user_id={user_id}"
                )

            cache.delete(cache_key)
            return 200, {"message": "Verification email sent successfully."}

        except EmailDeliveryError:
            self._logger.error(
                "%s | endpoint=%s | user_id=%s",
                EMAIL_DELIVERY_FAILURE_MESSAGE,
                request.path,
                user_id,
            )
            cache.set(cache_key, user_id, timeout=RESEND_TOKEN_EXPIRY_SECONDS)
            raise UpstreamError(EMAIL_DELIVERY_FAILURE_MESSAGE, status_code=503) from None
        except self._user_model.DoesNotExist:
            # user deleted between token generation and resend (rare edge case)
            self._logger.warning(f"Resend verification: user_id={user_id} not found")
            return 200, {"message": "Verification email sent successfully."}


__all__ = ["AuthenticationService"]
