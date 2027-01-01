"""start demo accounts"""

from __future__ import annotations

import logging
import secrets
from typing import TYPE_CHECKING

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction

from apps.authentication.services.authentication_service import AuthenticationService
from apps.core.exceptions import TooManyRequestsError
from apps.core.utils import get_client_info
from apps.demo.services.sample_writer import write_sample
from apps.users.models import User
from middleware.logging import get_correlation_id

if TYPE_CHECKING:
    from zoneinfo import ZoneInfo

    from django.http import HttpRequest, HttpResponse

logger = logging.getLogger("cinexplorer.auth")


class DemoService:
    """makes demo accounts and signs their visitors in"""

    def __init__(self, authentication: AuthenticationService | None = None) -> None:
        self._authentication = (
            authentication if authentication is not None else AuthenticationService()
        )

    def start(
        self, request: HttpRequest, response: HttpResponse, zone: ZoneInfo
    ) -> dict[str, object]:
        """make a filled demo, sign the visitor in to it and return the token response's body.

        whoever else is signed in in the browser is signed out last, so a start that fails leaves
        them signed in.

        Raises:
            TooManyRequestsError: the site holds as many demos as it may
            ServiceUnavailableError: the sample can't be written yet
        """
        # demos that have ended count until the nightly job deletes them
        if User.objects.filter(is_demo=True).count() >= settings.DEMO_LIMIT:
            raise TooManyRequestsError("The demo is busy. Try again later.")

        with transaction.atomic():
            user = User(
                username=f"demo-{secrets.token_hex(8)}",
                password=make_password(None),
                is_demo=True,
            )
            user.save()
            write_sample(user, zone)
            body = self._authentication.sign_in(
                response, user, remember_me=True, email_verified=False
            )

        self._end_earlier_sign_in(request, user)
        correlation_id = get_correlation_id(request) or "unknown"
        _, user_agent = get_client_info(request)
        logger.info(
            f"Demo started | user_id={user.pk} | cid={correlation_id} | user_agent={user_agent}",
            extra={"correlation_id": correlation_id},
        )
        return body

    def _end_earlier_sign_in(self, request: HttpRequest, user: User) -> None:
        """end the browser's other sign-in, or carry on without: the demo's cookie replaces its"""
        try:
            self._authentication.end_browser_sign_in(request)
        except Exception as error:  # noqa: BLE001 - the demo is made, and works either way
            # the error's text can quote the earlier account's data
            logger.error(  # noqa: TRY400
                "Demo started, but the earlier sign-in wasn't ended | user_id=%s | error_type=%s",
                user.pk,
                type(error).__name__,
            )
