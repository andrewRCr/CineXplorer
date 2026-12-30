"""custom django-allauth adapters for CineXplorer.

customizes email confirmation URLs to point to the frontend application.
email sending uses the project's bounded ZeptoMail backend.
GitHub accounts retain only the provider's primary verified email.
"""

from __future__ import annotations

import logging
from collections.abc import Mapping
from typing import TYPE_CHECKING

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.models import EmailAddress
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.socialaccount.providers.base import ProviderException
from django.conf import settings
from django.contrib.sites.shortcuts import get_current_site
from django.core.exceptions import PermissionDenied
from django.http import HttpRequest, HttpResponseRedirect
from django.utils import timezone

from apps.users.models import User
from apps.users.unverified_accounts import next_deletion

if TYPE_CHECKING:
    from allauth.account.models import EmailConfirmation
    from allauth.socialaccount.models import SocialLogin
    from allauth.socialaccount.providers.base import Provider
    from django.contrib.auth.base_user import AbstractBaseUser
    from django.contrib.auth.models import AbstractUser
    from django.http.response import HttpResponseBase


EMAIL_DELIVERY_FAILURE_MESSAGE = "We couldn't send the email. Please try again in a few minutes."
logger = logging.getLogger("cinexplorer.auth")


class EmailDeliveryError(Exception):
    """raised when email delivery fails"""


class CustomAccountAdapter(DefaultAccountAdapter):
    """custom allauth adapter for frontend URL customization and email verification.

    overrides:
    - get_email_confirmation_url(): points verification links to frontend
    - send_mail(): verifies email was actually sent, raises on failure
    - send_notification_mail(): tells an account's owner about a password reset, and nothing else
    - send_account_already_exists_mail(): uses the OAuth error flow for failed Google notices
    - respond_email_verification_sent(): returns the Google token flow to Login
    - add_message(): skips flash notices the frontend does not display

    email delivery is handled by Django's email backend configured in
    settings.py (the project ZeptoMailEmailBackend, locmem for tests).
    """

    def add_message(
        self,
        request: HttpRequest,
        level: int,
        message_template: str | None = None,
        message_context: Mapping[str, object] | None = None,
        extra_tags: str = "",
        message: str | None = None,
    ) -> None:
        """skip flash notices because the frontend displays account outcomes itself"""

    def send_mail(self, template_prefix: str, email: str, context: dict[str, object]) -> None:
        """send email and verify delivery.

        overrides default to check msg.send() return value and raise
        EmailDeliveryError if the email backend reports failure.

        also injects expiry_days into context for email templates that display
        the verification link expiration period, and deletion_date for those that say when
        an account that stays unverified is deleted.

        Raises:
            EmailDeliveryError: if email backend returns 0 (not sent)
        """
        request = self.request
        mail_context = {
            "request": request,
            "email": email,
            "current_site": get_current_site(request),
            **context,
            "expiry_days": getattr(settings, "EMAIL_VERIFICATION_EXPIRY_DAYS", 3),
        }
        user = context.get("user")
        if template_prefix.startswith("account/email/email_confirmation") and isinstance(
            user, User
        ):
            mail_context["deletion_date"] = next_deletion(user, timezone.now())

        msg = self.render_mail(template_prefix, email, mail_context)
        sent_count = msg.send()
        if sent_count == 0:
            # name the template and the user, never the address: this text reaches the logs
            detail = f"template: {template_prefix}"
            user_id = getattr(context.get("user"), "pk", None)
            if user_id is not None:
                detail += f", user ID: {user_id}"
            raise EmailDeliveryError(f"Email delivery failed ({detail})")

    def send_notification_mail(
        self,
        template_prefix: str,
        user: AbstractBaseUser,
        context: dict[str, object] | None = None,
        email: str | None = None,
    ) -> None:
        """tell an account's owner that a reset changed their password.

        allauth would also write about a linked provider, and give the visitor's IP address and
        browser each time. the password has changed by now, so a failed send is only logged.
        """
        if template_prefix != "account/email/password_reset":
            return
        address = email or EmailAddress.objects.get_primary_email(user)
        if not address:
            return
        reset_url = settings.HEADLESS_FRONTEND_URLS["account_reset_password"]
        try:
            self.send_mail(template_prefix, address, {"user": user, "reset_url": reset_url})
        except EmailDeliveryError:
            logger.error("Password reset notice not sent | user_id=%s", user.pk)  # noqa: TRY400 - the detail is in the mail backend's log

    def send_account_already_exists_mail(self, email: str) -> None:
        try:
            super().send_account_already_exists_mail(email)
        except EmailDeliveryError:
            request = self.request
            if (
                request is None
                or request.resolver_match is None
                or request.resolver_match.url_name
                not in {"google_callback", "google_login_by_token"}
            ):
                raise
            logger.error("%s | endpoint=%s", EMAIL_DELIVERY_FAILURE_MESSAGE, request.path)  # noqa: TRY400 - OAuth tracebacks can contain private data
            if request.resolver_match.url_name == "google_login_by_token":
                # the token view renders its generic sign-in error for permission errors
                raise PermissionDenied from None
            # the OAuth callback still has the validated state and returns to its destination
            raise ProviderException from None

    def respond_email_verification_sent(
        self, request: HttpRequest, user: AbstractBaseUser | None
    ) -> HttpResponseBase:
        if (
            request.resolver_match is not None
            and request.resolver_match.url_name == "google_login_by_token"
        ):
            # the token view returns this directly. headless mode disables the verification page.
            redirect_url = settings.HEADLESS_FRONTEND_URLS["socialaccount_login_error"]
            return HttpResponseRedirect(redirect_url)
        return super().respond_email_verification_sent(request, user)

    def get_email_confirmation_url(
        self, request: HttpRequest | None, emailconfirmation: EmailConfirmation
    ) -> str:
        """construct the email confirmation URL for the frontend.

        overrides default to use FRONTEND_URL instead of backend URL,
        allowing the React frontend to handle email verification flow.

        uses /login?verify=TOKEN pattern instead of dedicated /verify-email/:token route.
        this consolidates verification into the login page and uses a button safeguard
        to prevent email client link scanning from consuming single-use tokens.

        Args:
            request: HTTP request object (may be None)
            emailconfirmation: EmailConfirmation instance with verification key

        Returns:
            full URL for email confirmation (e.g., https://localhost:8444/login?verify={key})
        """
        frontend_url = getattr(settings, "FRONTEND_URL", "https://localhost:8444").rstrip("/")
        key = emailconfirmation.key
        return f"{frontend_url}/login?verify={key}"


class CustomSocialAccountAdapter(DefaultSocialAccountAdapter):
    """restrict GitHub email intake before account matching or persistence"""

    def is_open_for_signup(self, request: HttpRequest, sociallogin: SocialLogin) -> bool:
        """refuse a GitHub sign-up without a verified primary address before storing it"""
        if sociallogin.account.provider == "github" and not sociallogin.email_addresses:
            return False
        return super().is_open_for_signup(request, sociallogin)

    def is_email_verified(self, provider: Provider, email: str) -> bool:
        """for GitHub, trust verification from its email response only"""
        if provider.id == "github":
            return False
        return super().is_email_verified(provider, email)

    def populate_user(
        self, request: HttpRequest, sociallogin: SocialLogin, data: dict[str, object]
    ) -> AbstractUser:
        if sociallogin.account.provider == "github":
            sociallogin.email_addresses = [
                address
                for address in sociallogin.email_addresses
                if address.primary and address.verified
            ]
            email = sociallogin.email_addresses[0].email if sociallogin.email_addresses else ""
            data = {**data, "email": email}
            # GitHub's public profile email can differ from its primary address
            profile = sociallogin.account.extra_data
            if isinstance(profile, dict):
                profile["email"] = email or None
        return super().populate_user(request, sociallogin, data)
