"""centralized mock target paths for authentication app tests.

this module provides constants for commonly-mocked module paths,
eliminating string duplication across test files and ensuring
path updates only need to happen in one place.

usage:
    from apps.authentication.tests.mock_paths import AUTH_SERVICE_SEND_VERIFICATION_EMAIL

    with patch(AUTH_SERVICE_SEND_VERIFICATION_EMAIL):
        ...
"""

# =============================================================================
# authentication service paths
# =============================================================================

# email sending (registration flow)
AUTH_SERVICE_SEND_VERIFICATION_EMAIL = (
    "apps.authentication.services.authentication_service.send_verification_email_to_address"
)

# transaction management (for unit test isolation)
AUTH_SERVICE_TRANSACTION_ATOMIC = (
    "apps.authentication.services.authentication_service.transaction.atomic"
)

# schema paths
AUTH_SCHEMA_PROFILE_MODEL_VALIDATE = "apps.authentication.schemas.UserProfileSchema.model_validate"
