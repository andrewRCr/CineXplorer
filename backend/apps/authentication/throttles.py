"""test-aware throttle classes for authentication endpoints.

these classes implement lazy evaluation of settings.TESTING to enable proper
test isolation with Django's @override_settings decorator. the standard approach
of checking settings at module import time prevents testing throttling behavior
because module-level evaluation happens before test settings are applied.

design pattern:
    instead of: _THROTTLE = [] if settings.TESTING else [AnonRateThrottle('5/m')]
    we use: request-time evaluation in allow_request() method

this enables:
    - normal tests bypass throttling automatically (fast test suite)
    - selective throttling tests via @pytest.mark.enable_throttling
    - production behavior remains identical (settings.TESTING always False)

References:
    - Django settings best practices: https://docs.djangoproject.com/en/5.2/topics/settings/
    - external research report: 2025-10-13 throttling testing patterns.
"""

import logging
from threading import local

from django.conf import settings
from django.http import HttpRequest
from ninja.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)


class _RequestState(local):
    key: str | None
    history: list[float]
    now: float
    counted: bool


class _RequestStateMixin(SimpleRateThrottle):
    """keep mutable state in the thread handling allow_request and wait"""

    # whether requests pass, uncounted, while Redis is unavailable. otherwise they fail.
    allow_when_unavailable = False

    def __init__(self, rate: str | None = None) -> None:
        self._request_state = _RequestState()
        super().__init__(rate)

    def allow_request(self, request: HttpRequest) -> bool:
        try:
            return super().allow_request(request)
        except RedisError as error:
            if not self.allow_when_unavailable:
                raise
            # Redis errors' text can contain connection credentials
            logger.error("Request limit unavailable: %s", type(error).__name__)  # noqa: TRY400 - credentials may appear in the traceback
            return True

    @property
    def key(self) -> str | None:
        return self._request_state.key

    @key.setter
    def key(self, value: str | None) -> None:
        self._request_state.key = value

    @property
    def history(self) -> list[float]:
        return self._request_state.history

    @history.setter
    def history(self, value: list[float]) -> None:
        self._request_state.history = value

    @property
    def now(self) -> float:
        return self._request_state.now

    @now.setter
    def now(self, value: float) -> None:
        self._request_state.now = value


class TestAwareAnonThrottle(_RequestStateMixin, AnonRateThrottle):
    """anonymous rate throttle that respects test mode configuration.

    in test mode (settings.TESTING=True), bypasses throttling unless explicitly
    enabled via request._test_enable_throttling attribute. this allows:
        - fast test execution (no Redis cache overhead)
        - selective throttling tests when needed
        - production behavior unchanged (TESTING always False)

    usage in API:
        @router.post("/login", throttle=[TestAwareAnonThrottle('5/m')])

    usage in tests:
        # default: throttling bypassed
        response = client.post('/api/login', data)

        # enable throttling for specific test
        @pytest.mark.enable_throttling
        def test_rate_limiting():
            # fixture sets request._test_enable_throttling = True
            ...
    """

    def allow_request(self, request: HttpRequest) -> bool:
        """determine if request should be throttled

        Args:
            request: Django HTTP request object

        Returns:
            True if request is allowed, False if throttled (429 response)

        behavior:
            - production (TESTING=False): always apply throttling
            - test mode (TESTING=True):
                - default: bypass throttling (return True)
                - with request._test_enable_throttling=True: apply throttling
        """
        # check settings at request time (lazy evaluation)
        if getattr(settings, "TESTING", False):
            # test mode - check if throttling explicitly enabled
            enable = getattr(request, "_test_enable_throttling", False)
            if not enable:
                return True  # bypass throttling in normal tests

        # production mode or test with throttling enabled
        return super().allow_request(request)


class TestAwareUserThrottle(_RequestStateMixin, UserRateThrottle):
    """authenticated user rate throttle that respects test mode configuration.

    identical behavior to TestAwareAnonThrottle but for authenticated endpoints.
    uses user ID as throttle key instead of IP address.

    usage in API:
        @router.post("/refresh", throttle=[TestAwareUserThrottle('10/m')])

    usage in tests:
        # default: throttling bypassed
        response = authenticated_client.post('/api/refresh', data)

        # enable throttling for specific test
        @pytest.mark.enable_throttling
        def test_refresh_rate_limiting():
            # fixture sets request._test_enable_throttling = True
            ...
    """

    def allow_request(self, request: HttpRequest) -> bool:
        """determine if request should be throttled

        Args:
            request: Django HTTP request object

        Returns:
            True if request is allowed, False if throttled (429 response)

        behavior:
            - production (TESTING=False): always apply throttling
            - test mode (TESTING=True):
                - default: bypass throttling (return True)
                - with request._test_enable_throttling=True: apply throttling
        """
        # check settings at request time (lazy evaluation)
        if getattr(settings, "TESTING", False):
            # test mode - check if throttling explicitly enabled
            enable = getattr(request, "_test_enable_throttling", False)
            if not enable:
                return True  # bypass throttling in normal tests

        # production mode or test with throttling enabled
        return super().allow_request(request)


class RegistrationThrottle(TestAwareAnonThrottle):
    """count registration attempts independently of other authentication requests"""

    scope = "auth_register"


class LoginThrottle(TestAwareAnonThrottle):
    """count password sign-in attempts independently of other authentication requests.

    sign-in fails while Redis is unavailable, since this limit guards against guessed passwords.
    """

    scope = "auth_login"


class RefreshThrottle(TestAwareUserThrottle):
    """count token refreshes, letting them through while Redis is unavailable.

    a refresh still needs a valid refresh cookie, and a failed one signs the visitor out.
    """

    allow_when_unavailable = True


class ResendVerificationThrottle(TestAwareAnonThrottle):
    """count verification resend attempts independently of other authentication requests"""

    scope = "auth_resend_verification"


class DemoThrottle(TestAwareAnonThrottle):
    """count the demos started from an address, refusing every start while Redis is unavailable.

    each start makes an account, so none is allowed uncounted.
    """

    scope = "demo"

    def allow_request(self, request: HttpRequest) -> bool:
        self._request_state.counted = True
        try:
            return super().allow_request(request)
        except RedisError as error:
            # Redis errors' text can contain connection credentials
            logger.error("Request limit unavailable: %s", type(error).__name__)  # noqa: TRY400 - credentials may appear in the traceback
            self._request_state.counted = False
            return False

    def wait(self) -> float | None:
        """how long until a start is allowed, or None when that isn't known"""
        # without a count, the history is an earlier request's, or was never set
        return super().wait() if self._request_state.counted else None
