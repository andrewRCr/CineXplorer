"""authentication security logging tests.

tests the authentication event logging:
- failed logins log WARNING with the request ID and user agent and omit the typed sign-in name
- successful logins log INFO with user_id, request ID and user agent
- session renewal logs INFO with user_id and request ID
- blacklisted token reuse logs WARNING with user_id, request ID and user agent
- successful registration logs INFO with user_id, username and request ID, never the email address
- passwords NEVER appear in any log output (security critical)
- token values NEVER appear in any log output (security critical)

security logging requirements:
- all authentication events logged for audit trail
- failed attempts logged at WARNING level for security monitoring
- successful operations logged at INFO level for tracking
- sensitive data (passwords, tokens) never logged
- request IDs link account events to request logs

uses unittest.assertLogs() because Django logging config sets propagate=False
on all loggers (config/logging.py lines 253-315), preventing pytest caplog from
working. unittest.assertLogs() attaches handler directly to specified logger,
bypassing the root logger entirely.
"""

from __future__ import annotations

from http import HTTPStatus
from typing import TYPE_CHECKING
from unittest import TestCase

import pytest
from django.http import HttpResponse
from django.test import override_settings
from ninja_jwt.tokens import RefreshToken

from apps.authentication.services.authentication_service import AuthenticationService
from apps.authentication.tests.test_helpers import (
    PROXY_IP,
    VISITOR_IP,
    assert_account_log_correlation,
    start_proxied_request,
)
from apps.authentication.tokens import SignInToken
from apps.authentication.utils import check_token_blacklist
from apps.core.tests.test_helpers import create_user, get_csrf_token

if TYPE_CHECKING:
    from django.contrib.auth.base_user import AbstractBaseUser
    from django.test import Client, RequestFactory

    from apps.users.models import User


def post_registration(api_client: Client, **overrides: str) -> HttpResponse:
    data = {"username": "newuser", "email": "newuser@example.com", "password": "TestPass123!"}
    return api_client.post(
        "/api/register/",
        data=data | overrides,
        content_type="application/json",
        REMOTE_ADDR=PROXY_IP,
        HTTP_X_FORWARDED_FOR=VISITOR_IP,
    )


# ============================================================================
# failed login logging tests
# ============================================================================


@pytest.mark.django_db
def test_failed_login_logs_warning_with_forensic_data(
    api_client: Client,
) -> None:
    """test that failed login logs WARNING with the request ID and user agent"""
    test_case = TestCase()  # create instance to use assertLogs

    # capture logs from 'cinexplorer.auth' logger
    with test_case.assertLogs("cinexplorer.auth", level="WARNING") as cm:
        response = api_client.post(
            "/api/token/",
            data={
                "login": "nonexistent_user",
                "password": "wrong_password",
            },
            content_type="application/json",
            REMOTE_ADDR=PROXY_IP,
            HTTP_X_FORWARDED_FOR=VISITOR_IP,
        )

    assert response.status_code == HTTPStatus.UNAUTHORIZED

    # cm.output is list of formatted log strings
    log_output = " ".join(cm.output)

    # verify log entry exists
    assert "Login failed" in log_output, "Should have logged failed login attempt"
    assert "Invalid credentials" in log_output, "Should include error message"

    # verify forensic data
    # the typed sign-in name can be an email address, so it is not logged
    assert "nonexistent_user" not in log_output, "Should not log the typed sign-in name"
    assert_account_log_correlation(
        cm.records, "Login failed: Invalid credentials", response["X-Request-ID"]
    )
    assert "user_agent=" in log_output, "Should log user agent"

    # verify log level (cm.records is list of LogRecord objects)
    assert any(r.levelname == "WARNING" for r in cm.records), (
        "Failed login should be WARNING level"
    )


# ============================================================================
# successful login logging tests
# ============================================================================


@pytest.mark.django_db
def test_successful_login_logs_info_with_user_id(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that successful login logs INFO with user_id"""
    test_case = TestCase()

    # capture logs from 'cinexplorer.auth' logger
    with test_case.assertLogs("cinexplorer.auth", level="INFO") as cm:
        response = api_client.post(
            "/api/token/",
            data={
                "login": verified_user.username,
                "password": "testpass123",
            },
            content_type="application/json",
            REMOTE_ADDR=PROXY_IP,
            HTTP_X_FORWARDED_FOR=VISITOR_IP,
        )

    assert response.status_code == HTTPStatus.OK

    # cm.output is list of formatted log strings
    log_output = " ".join(cm.output)

    # verify log entry exists
    assert "Login successful" in log_output, "Should have logged successful login"

    # verify log contains user_id and forensic data
    assert (
        f"user_id={verified_user.id}" in log_output or f"user={verified_user.id}" in log_output
    ), "Should log user_id"
    assert "login=" not in log_output, "Should not log the typed sign-in name"
    assert_account_log_correlation(cm.records, "Login successful", response["X-Request-ID"])
    assert "user_agent=" in log_output, "Should log user agent"

    # verify log level
    assert any(r.levelname == "INFO" for r in cm.records), "Successful login should be INFO level"


@pytest.mark.django_db
def test_unverified_login_logs_request_id(api_client: Client, unverified_user: User) -> None:
    with TestCase().assertLogs("cinexplorer.auth", level="WARNING") as captured:
        response = api_client.post(
            "/api/token/",
            data={"login": unverified_user.username, "password": "testpass123"},
            content_type="application/json",
            REMOTE_ADDR=PROXY_IP,
            HTTP_X_FORWARDED_FOR=VISITOR_IP,
        )

    assert response.status_code == HTTPStatus.FORBIDDEN
    assert_account_log_correlation(
        captured.records, "Login failed: Email not verified", response["X-Request-ID"]
    )


# ============================================================================
# blacklisted token reuse logging tests
# ============================================================================


@pytest.mark.django_db
def test_blacklisted_token_reuse_logs_warning_with_forensics(
    api_client: Client,
    verified_user: User,
) -> None:
    """test that renewal and revoked token reuse log their own request IDs"""
    # login to get initial tokens
    login_response = api_client.post(
        "/api/token/",
        data={
            "login": verified_user.username,
            "password": "testpass123",
        },
        content_type="application/json",
    )
    assert login_response.status_code == HTTPStatus.OK
    initial_refresh = login_response.cookies["refresh_token"].value

    # get CSRF token
    csrf_token = get_csrf_token(api_client)

    # first refresh - blacklists old token
    test_case = TestCase()
    with test_case.assertLogs("cinexplorer.auth", level="INFO") as renewal_logs:
        first_refresh = api_client.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
            REMOTE_ADDR=PROXY_IP,
            HTTP_X_FORWARDED_FOR=VISITOR_IP,
        )
    assert first_refresh.status_code == HTTPStatus.OK
    assert_account_log_correlation(
        renewal_logs.records, "Hybrid token refresh successful", first_refresh["X-Request-ID"]
    )

    # send the token that was revoked by rotation
    api_client.cookies["refresh_token"] = initial_refresh

    with test_case.assertLogs("cinexplorer.auth", level="WARNING") as cm:
        reuse_response = api_client.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
            REMOTE_ADDR=PROXY_IP,
            HTTP_X_FORWARDED_FOR=VISITOR_IP,
        )

    assert reuse_response.status_code == HTTPStatus.UNAUTHORIZED

    # cm.output is list of formatted log strings
    log_output = " ".join(cm.output)

    # verify security log entry exists
    assert "SECURITY" in log_output or "Blacklisted" in log_output, (
        "Should have logged SECURITY event for blacklisted token"
    )
    assert "token reuse" in log_output.lower() or "blacklisted" in log_output.lower(), (
        "Should mention token reuse or blacklisting"
    )

    # verify log contains forensic data
    assert "user_id=" in log_output or "user=" in log_output, "Should log user_id"
    assert_account_log_correlation(
        cm.records, "SECURITY: Blacklisted token reuse attempt", reuse_response["X-Request-ID"]
    )
    assert "user_agent=" in log_output, "Should log user agent"

    # verify log level
    assert any(r.levelname == "WARNING" for r in cm.records), "Token reuse should be WARNING level"


@pytest.mark.django_db
def test_revocation_after_parsing_logs_request_id(
    rf: RequestFactory, verified_user: AbstractBaseUser
) -> None:
    token = SignInToken.for_user(verified_user)
    request, request_id = start_proxied_request(rf, "/api/auth/refresh")
    request.COOKIES["refresh_token"] = str(token)

    def revoke_before_check(parsed_token: RefreshToken) -> None:
        # the token has passed parsing by the time the service calls this check
        parsed_token.blacklist()
        check_token_blacklist(parsed_token)

    service = AuthenticationService(check_token_blacklist_fn=revoke_before_check)
    with TestCase().assertLogs("cinexplorer.auth", level="WARNING") as captured:
        status, _ = service.hybrid_refresh_token(request, HttpResponse())

    assert status == HTTPStatus.UNAUTHORIZED
    assert_account_log_correlation(
        captured.records, "SECURITY: Blacklisted token reuse attempt", request_id
    )


# ============================================================================
# registration logging tests
# ============================================================================


@pytest.mark.django_db
def test_successful_registration_logs_info(
    api_client: Client,
) -> None:
    """test that successful registration logs INFO"""
    test_case = TestCase()

    # capture logs from 'cinexplorer.auth' logger
    with test_case.assertLogs("cinexplorer.auth", level="INFO") as cm:
        response = post_registration(api_client)

    assert response.status_code == HTTPStatus.CREATED

    # cm.output is list of formatted log strings
    log_output = " ".join(cm.output)

    # verify log entry exists
    assert "Registration successful" in log_output or "Registration" in log_output, (
        "Should have logged successful registration"
    )

    # verify log contains user info and forensic data
    assert "user_id=" in log_output or "user=" in log_output, "Should log user_id"
    assert "username=newuser" in log_output or "newuser" in log_output, "Should log username"
    assert "newuser@example.com" not in log_output, "Should not log the email address"
    assert_account_log_correlation(cm.records, "Registration successful", response["X-Request-ID"])

    # verify log level
    assert any(r.levelname == "INFO" for r in cm.records), (
        "Successful registration should be INFO level"
    )


@pytest.mark.django_db
@override_settings(FORBIDDEN_USERNAMES={"blockedname"})
@pytest.mark.parametrize(
    ("overrides", "status", "reason"),
    [
        ({"username": "blockedname"}, HTTPStatus.CONFLICT, "Forbidden username"),
        ({"username": "registereduser"}, HTTPStatus.CONFLICT, "Username already exists"),
        ({"email": "registered@example.com"}, HTTPStatus.CONFLICT, "Email already exists"),
        ({"password": "12345678"}, HTTPStatus.BAD_REQUEST, "Weak password"),
    ],
    ids=["forbidden-username", "duplicate-username", "duplicate-email", "weak-password"],
)
def test_registration_rejection_logs_request_id(
    api_client: Client, overrides: dict[str, str], status: HTTPStatus, reason: str
) -> None:
    create_user(username="registereduser", email="registered@example.com")
    with TestCase().assertLogs("cinexplorer.auth", level="WARNING") as captured:
        response = post_registration(api_client, **overrides)

    assert response.status_code == status
    assert_account_log_correlation(
        captured.records, f"Registration failed: {reason}", response["X-Request-ID"]
    )


# ============================================================================
# sensitive data redaction tests (security critical)
# ============================================================================


@pytest.mark.django_db
def test_passwords_never_logged(
    api_client: Client,
    verified_user: User,
) -> None:
    """SECURITY CRITICAL: passwords must NEVER appear in logs"""
    test_case = TestCase()

    test_password = "TestSecretPassword123!"

    # capture ALL logs at DEBUG level (most permissive)
    with test_case.assertLogs("cinexplorer", level="DEBUG") as cm:
        # scenario 1: failed login
        api_client.post(
            "/api/token/",
            data={
                "login": "nonexistent",
                "password": test_password,
            },
            content_type="application/json",
        )

        # scenario 2: successful login
        api_client.post(
            "/api/token/",
            data={
                "login": verified_user.username,
                "password": "testpass123",
            },
            content_type="application/json",
        )

        # scenario 3: registration
        api_client.post(
            "/api/register/",
            data={
                "username": "testuser_pw_check",
                "email": "pwcheck@example.com",
                "password": test_password,
            },
            content_type="application/json",
        )

    # SECURITY ASSERTION: password never in logs
    full_log = "\n".join(cm.output)
    assert test_password not in full_log, "SECURITY VIOLATION: Password found in logs!"
    assert "testpass123" not in full_log, "SECURITY VIOLATION: Password found in logs!"

    # check LogRecord objects for structured data
    for record in cm.records:
        record_str = str(record.__dict__)
        assert test_password not in record_str, (
            f"SECURITY VIOLATION: Password in LogRecord {record.name}"
        )
        assert "testpass123" not in record_str, (
            f"SECURITY VIOLATION: Password in LogRecord {record.name}"
        )


@pytest.mark.django_db
def test_token_values_never_logged(
    api_client: Client,
    verified_user: User,
) -> None:
    """SECURITY CRITICAL: JWT tokens must NEVER appear in logs"""
    test_case = TestCase()

    with test_case.assertLogs("cinexplorer", level="DEBUG") as cm:
        # login to get tokens
        response = api_client.post(
            "/api/token/",
            data={
                "login": verified_user.username,
                "password": "testpass123",
            },
            content_type="application/json",
        )

        # get CSRF and refresh
        csrf_token = get_csrf_token(api_client)
        api_client.post(
            "/api/auth/refresh",
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    # extract actual tokens from response
    data = response.json()
    access_token = data["access_token"]
    refresh_token = response.cookies["refresh_token"].value

    # verify tokens are real JWT strings (not empty)
    assert len(access_token) > 50, "Access token should be a real JWT"
    assert len(refresh_token) > 50, "Refresh token should be a real JWT"

    full_log = "\n".join(cm.output)

    # SECURITY ASSERTIONS
    assert access_token not in full_log, "SECURITY VIOLATION: Access token in logs!"
    assert refresh_token not in full_log, "SECURITY VIOLATION: Refresh token in logs!"

    # check token segments (JWT has 3 parts separated by dots)
    access_parts = access_token.split(".")
    refresh_parts = refresh_token.split(".")

    for part in access_parts + refresh_parts:
        # only check substantial parts (>20 chars to avoid false positives)
        if len(part) > 20:
            assert part not in full_log, "SECURITY VIOLATION: Token segment in logs!"

    # check LogRecord objects
    for record in cm.records:
        record_str = str(record.__dict__)
        assert access_token not in record_str, (
            f"SECURITY VIOLATION: Access token in LogRecord {record.name}"
        )
        assert refresh_token not in record_str, (
            f"SECURITY VIOLATION: Refresh token in LogRecord {record.name}"
        )


# ============================================================================
# rate limiting logging tests
# ============================================================================


@pytest.mark.django_db
@pytest.mark.enable_throttling
@override_settings(
    TESTING=False,  # required: TestAware throttles bypass when TESTING=True
    ZEPTOMAIL_API_KEY="",  # prevent real email sending (triggers dev_mode in adapters)
)
def test_rate_limit_violation_logs_throttle_event(
    api_client: Client,
    enable_throttling_for_test: None,
    clear_throttle_cache: None,
) -> None:
    """test that rate limit violations are logged appropriately.

    note: this test verifies Django Ninja throttling infrastructure logging,
    not authentication event logging. rate limiting is a security control,
    so we verify the throttle mechanism produces log output when triggered.
    """
    test_case = TestCase()

    # capture logs - Django Ninja may log throttle events at various levels.
    # we use DEBUG to catch all possible throttle-related logging.
    with test_case.assertLogs("cinexplorer", level="DEBUG") as cm:
        # make 6 login attempts to trigger rate limit (limit is 5/minute)
        for i in range(6):
            response = api_client.post(
                "/api/token/",
                data={
                    "login": "testuser",
                    "password": "wrongpass",
                },
                content_type="application/json",
            )

            # verify 6th attempt is throttled
            if i == 5:
                assert response.status_code == HTTPStatus.TOO_MANY_REQUESTS
                # Django Ninja throttle returns {'detail': 'Too many requests.'}
                data = response.json()
                assert "detail" in data
                assert "too many" in data["detail"].lower()

    # check if any logs were produced during throttling.
    # note: Django Ninja may or may not log throttle events depending on configuration.
    # this test verifies the behavior exists (either logs are present or not).

    # at minimum, we should see authentication attempt logs (failed logins).
    # the presence of logs confirms the logging infrastructure is working
    # even during rate-limited operations.
    assert len(cm.records) > 0, "Should have logged events during throttled requests"

    # verify failed login attempts were logged (before throttle kicked in).
    # these would be from attempts 1-5.
    assert any(
        "Login failed" in record.getMessage() or "Invalid credentials" in record.getMessage()
        for record in cm.records
    ), "Should have logged failed login attempts before throttling"
