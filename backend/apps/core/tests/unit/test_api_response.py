"""unit tests for ApiResponse utility methods.

tests the helper methods on ApiResponse dataclass that provide
convenient access to response data, headers, and error information.
"""

from apps.core.services.api_response import RATE_LIMIT_HEADER_MAPPING, ApiResponse


class TestApiResponseStatusChecks:
    """tests for status code classification methods"""

    def test_is_success_returns_true_for_200(self) -> None:
        response = ApiResponse(status_code=200)
        assert response.is_success() is True

    def test_is_success_returns_true_for_201(self) -> None:
        response = ApiResponse(status_code=201)
        assert response.is_success() is True

    def test_is_success_returns_true_for_204(self) -> None:
        response = ApiResponse(status_code=204)
        assert response.is_success() is True

    def test_is_success_returns_false_for_400(self) -> None:
        response = ApiResponse(status_code=400)
        assert response.is_success() is False

    def test_is_success_returns_false_for_500(self) -> None:
        response = ApiResponse(status_code=500)
        assert response.is_success() is False


class TestApiResponseDataAccess:
    """tests for data access methods"""

    def test_get_json_data_returns_dict_when_data_is_dict(self) -> None:
        data = {"key": "value", "nested": {"inner": 1}}
        response = ApiResponse(status_code=200, data=data)
        assert response.get_json_data() == data

    def test_get_json_data_returns_none_when_data_is_list(self) -> None:
        response = ApiResponse(status_code=200, data=[1, 2, 3])
        assert response.get_json_data() is None

    def test_get_json_data_returns_none_when_data_is_none(self) -> None:
        response = ApiResponse(status_code=200, data=None)
        assert response.get_json_data() is None


class TestApiResponseStringRepresentation:
    """tests for string representation"""

    def test_str_includes_success_for_200(self) -> None:
        response = ApiResponse(status_code=200, correlation_id="abc-123", duration_ms=150)
        result = str(response)
        assert "SUCCESS" in result
        assert "200" in result
        assert "abc-123" in result
        assert "150ms" in result

    def test_str_includes_error_for_500(self) -> None:
        response = ApiResponse(status_code=500, correlation_id="xyz-789")
        result = str(response)
        assert "ERROR" in result
        assert "500" in result


class TestRateLimitHeaderMappingConstant:
    """tests for the shared rate limit header mapping constant"""

    def test_mapping_contains_expected_keys(self) -> None:
        expected_keys = {
            "x-ratelimit-limit",
            "x-ratelimit-remaining",
            "x-ratelimit-reset",
            "retry-after",
        }
        assert set(RATE_LIMIT_HEADER_MAPPING.keys()) == expected_keys

    def test_mapping_contains_expected_values(self) -> None:
        expected_values = {"limit", "remaining", "reset", "retry_after"}
        assert set(RATE_LIMIT_HEADER_MAPPING.values()) == expected_values
