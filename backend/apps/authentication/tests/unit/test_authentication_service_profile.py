"""unit tests for AuthenticationService profile operations"""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from apps.authentication.tests.test_helpers import normalize_response_data
from apps.authentication.tests.unit.types import AuthServiceFactory
from apps.core.tests.test_helpers import create_user


@pytest.mark.django_db
def test_get_user_profile_includes_computed_fields(
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()

    user = create_user(first_name="Test", last_name="User")
    deps.email_address_model.objects.filter.return_value.exists.return_value = True

    profile = service.get_user_profile(user)

    profile_dict = normalize_response_data(profile)
    assert profile_dict["email"] == user.email
    assert profile_dict["email_verified"] is True
    assert profile_dict["full_name"] == "Test User"


@pytest.mark.django_db
def test_only_a_demos_profile_says_when_it_ends(
    auth_service_factory: AuthServiceFactory,
) -> None:
    service, deps = auth_service_factory()
    deps.email_address_model.objects.filter.return_value.exists.return_value = False
    user = create_user(email_verified=False)
    user.date_joined = datetime(2026, 12, 28, 9, tzinfo=UTC)

    assert normalize_response_data(service.get_user_profile(user))["demo_ends_at"] is None

    user.is_demo = True
    profile = service.get_user_profile(user)
    assert profile.demo_ends_at == datetime(2026, 12, 29, 10, 30, tzinfo=UTC)
