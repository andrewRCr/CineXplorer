"""unit tests for AuthenticationService registration flow"""

from __future__ import annotations

from contextlib import nullcontext
from unittest.mock import Mock, patch

import pytest
from django.core.exceptions import ValidationError
from django.test import override_settings

from apps.authentication.adapters import EmailDeliveryError
from apps.authentication.tests.mock_paths import (
    AUTH_SERVICE_SEND_VERIFICATION_EMAIL,
    AUTH_SERVICE_TRANSACTION_ATOMIC,
)
from apps.authentication.tests.test_helpers import create_register_input
from apps.authentication.tests.unit.types import AuthServiceFactory
from apps.core.exceptions import ConflictError, InvalidInputError, ServiceUnavailableError


@patch(AUTH_SERVICE_SEND_VERIFICATION_EMAIL)
@patch(AUTH_SERVICE_TRANSACTION_ATOMIC, nullcontext)
def test_register_user_success(
    mock_send_email: Mock,
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()
    payload = create_register_input()
    request = Mock()

    deps.user_model.objects.filter.return_value.exists.return_value = False
    mock_user = Mock(id=1, email=payload.email)
    deps.user_model.objects.create_user.return_value = mock_user
    mock_email_address = Mock()
    deps.email_address_model.objects.create.return_value = mock_email_address
    mock_send_email.return_value = True  # email sent successfully

    registered = service.register_user(request, payload)

    assert registered.user_id == 1
    assert registered.email == payload.email
    assert registered.email_sent is True
    deps.email_address_model.objects.create.assert_called_once_with(
        user=mock_user,
        email=payload.email,
        verified=False,
        primary=True,
    )
    mock_send_email.assert_called_once_with(request, mock_email_address, signup=True)
    deps.logger.info.assert_called()


@override_settings(FORBIDDEN_USERNAMES={"testuser"})
def test_register_user_rejects_forbidden_username(
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()
    payload = create_register_input(username="testuser")

    with pytest.raises(ConflictError, match="not allowed"):
        service.register_user(Mock(), payload)

    deps.user_model.objects.filter.assert_not_called()
    deps.logger.warning.assert_called()


def test_register_user_rejects_existing_username(
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()
    payload = create_register_input(username="dupeuser")

    username_exists = Mock()
    username_exists.exists.return_value = True
    email_exists = Mock()
    email_exists.exists.return_value = False
    deps.user_model.objects.filter.side_effect = [username_exists, email_exists]

    with pytest.raises(ConflictError, match="Username already associated"):
        service.register_user(Mock(), payload)

    deps.logger.warning.assert_called()


def test_register_user_rejects_existing_email(
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()
    payload = create_register_input(email="dupe@example.com")

    username_exists = Mock()
    username_exists.exists.return_value = False
    email_exists = Mock()
    email_exists.exists.return_value = True
    deps.user_model.objects.filter.side_effect = [username_exists, email_exists]

    with pytest.raises(ConflictError, match="Email address already associated"):
        service.register_user(Mock(), payload)

    deps.logger.warning.assert_called()


def test_register_user_refuses_a_password_with_every_reason(
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()
    deps.user_model.objects.filter.return_value.exists.return_value = False
    deps.validate_password_fn.side_effect = ValidationError(["Too common.", "Only digits."])

    with pytest.raises(InvalidInputError, match=r"^Too common\. Only digits\.$"):
        service.register_user(Mock(), create_register_input())

    deps.user_model.objects.create_user.assert_not_called()
    deps.logger.warning.assert_called()


@pytest.mark.parametrize("failure", ["declined", "held back"])
@patch(AUTH_SERVICE_SEND_VERIFICATION_EMAIL)
@patch(AUTH_SERVICE_TRANSACTION_ATOMIC, nullcontext)
def test_register_user_says_no_account_was_created_when_the_email_fails(
    mock_send_email: Mock,
    auth_service_factory: AuthServiceFactory,
    failure: str,
) -> None:
    """the provider can decline an email, and allauth can hold one back soon after another"""
    service, deps = auth_service_factory()
    deps.user_model.objects.filter.return_value.exists.return_value = False
    if failure == "declined":
        mock_send_email.side_effect = EmailDeliveryError("not sent")
    else:
        mock_send_email.return_value = False

    with pytest.raises(ServiceUnavailableError, match="so no account was created"):
        service.register_user(Mock(), create_register_input())

    deps.logger.error.assert_called()
