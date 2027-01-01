# Testing Methodology Strategy

**Version:** 1.6 | **Updated:** 2026-11-03 | **Status:** Active | **Scope:** Full-stack

## Purpose

Testing standards and patterns for CineXplorer's full-stack infrastructure (Django + React):

- **DRY principle** - Eliminate duplicate test utilities
- **Type safety** - Consistent helper signatures (Python + TypeScript)
- **Clear organization** - Know where to find/add utilities

## Table of Contents

1. [Common Principles](#common-principles)
2. [Test Discipline](#test-discipline)
3. [Testing Philosophy](#testing-philosophy)
   - [Coverage Targets](#coverage-targets)
   - [Quality Gates](#quality-gates)
4. [Backend Testing (Django/Ninja)](#backend-testing-djangoninja)
5. [Frontend Testing (React/Vitest)](#frontend-testing-reactvitest)
   - [Testing Patterns](#testing-patterns)
   - [Asserting Chakra Recipe Styles](#asserting-chakra-recipe-styles)
   - [Anti-Patterns](#anti-patterns)
6. [Integration Testing](#integration-testing)
   - [E2E Test Structure](#e2e-test-structure)
   - [E2E Best Practices](#e2e-best-practices)
7. [References](#references)

---

## Common Principles

**Three-tier hierarchy** for test utilities (backend + frontend):

1. **Core Shared Helpers** - Cross-cutting utilities (HTTP, models, assertions)
2. **Domain/Feature Fixtures** - Domain-specific factories and setup
3. **Inline Helpers** - Test-specific one-offs

**Locations:**

- Backend: `backend/apps/{app}/tests/`
- Frontend: `frontend/src/{feature}/__tests__/`

## Test Discipline

These hold for every test, test-first or not. The full rules are in
[testing-standards](../../methods/testing-standards.md) (CineXplorer's override names the boundaries below) and
[test-first](../../methods/test-first.md).

- **Observable behavior, not wiring.** Assert what a user or caller can observe: a response, rendered text, a saved
  row. A spy's call arguments prove only that something was called; never make them the outcome.
- **Faithful boundaries.** Mock only the boundaries (TMDB, the OAuth providers, ZeptoMail, time), at the client, with
  responses shaped like the real service's, including its error shapes. Let the database be real. A hand-built
  fixture in a shape the producer never emits passes against a fiction.
- **Every test seen failing.** Run a new test before the code that satisfies it and watch it fail for the right
  reason; a compile or import error doesn't count. If it passes first, the behavior already exists or the test is
  wrong: find out which before going on.
- **Isolated, with error paths.** No test depends on another's state or order. Cover error and boundary paths, not
  just the happy path; meaningful assertions matter more than coverage numbers.

## Testing Philosophy

### Three-Layer Testing

**Backend:**

1. **API Integration Tests** - Full request/response via Django test client
2. **Service Layer Tests** - Business logic called directly, against the real test database, with only external
   clients replaced
3. **Specialized Tests** - Edge cases, mocks, performance

**Frontend:**

1. **Component Tests** - User interactions with React Testing Library
2. **Integration Tests** - Feature flows with mocked APIs
3. **E2E Tests** - Critical paths with Playwright

### Coverage Targets

**Backend:**

- Minimum: 90% statement coverage (general application code)
- Critical paths: 90%+ statement coverage (auth, payments, data integrity)
- Security-critical: 95%+ statement coverage (token management, session handling)
- Current enforcement: CI fails below `fail_under` in `backend/pyproject.toml` (90%)
- Focus: Integration over unit tests

**Frontend:**

- Long-term target: 80% branch coverage (component/feature coverage)
- Critical-path target: 90%+ branch coverage (auth, checkout, flows)
- Current enforcement: the measured floors in `frontend/vitest.config.ts`, initially set one whole percentage point
  below each rounded-down baseline metric. These floors prevent regressions while coverage improves toward the targets.
- Scope: `src/**`, excluding `src/pages/dev/**`, `src/main.tsx` and the configuration's existing exclusions;
  unexecuted source files remain included.
- Focus: User behavior over implementation

**Rationale:** Targets align with industry consensus (Google "commendable" tier, Microsoft standard, OWASP
security guidance). 80% represents practical ROI inflection point; 90%+ for critical paths reflects
risk-based testing prioritization per industry best practices.

### Quality Gates

**Backend:** 100% pass rate, coverage at or above the floor CI enforces (`fail_under` in `backend/pyproject.toml`,
90%), zero lint/type errors
**Frontend:** 100% pass rate, zero lint/type errors, and the configured measured floors when running
`npm run test:coverage`. Frontend CI enforces the same floors and uploads a compact JSON coverage summary.

---

## Test Organization Standards

### Directory Structure

**Backend (pytest):** Use directory-based separation for test types.

```
backend/apps/{app}/
├── models.py
├── services/
├── api.py
└── tests/
    ├── conftest.py              # App-level shared fixtures
    ├── fixtures.py              # Factory functions (optional)
    ├── unit/
    │   ├── conftest.py          # Unit-specific fixtures (if needed)
    │   ├── test_models.py
    │   ├── test_services.py
    │   └── test_validators.py
    └── integration/
        ├── conftest.py          # Integration-specific fixtures (if needed)
        ├── test_api_endpoints.py
        └── test_database_queries.py
```

**Frontend (Vitest):** Co-locate tests with components, use suffixes for test types.

```
frontend/src/
├── components/
│   ├── Button/
│   │   ├── Button.tsx
│   │   └── Button.test.tsx              # Co-located unit test
│   └── MovieCard/
│       ├── MovieCard.tsx
│       ├── MovieCard.test.tsx           # Unit tests
│       └── MovieCard.integration.test.tsx  # Integration tests
├── hooks/
│   ├── useAuth.ts
│   └── useAuth.test.ts
└── __tests__/                           # Optional: cross-feature integration
    └── integration/
        └── checkout-flow.integration.test.tsx
```

**Browser smoke tests (Playwright):**

```
frontend/
├── playwright.config.ts
└── e2e/
    ├── sign-up.spec.ts
    ├── library.spec.ts
    ├── list-order.spec.ts
    ├── film-picker.spec.ts
    ├── sign-in.spec.ts
    ├── sign-out-tabs.spec.ts
    ├── two-sign-ins.spec.ts
    ├── demo.spec.ts
    ├── browse.spec.ts
    ├── movie-detail.spec.ts
    ├── back-to-results.spec.ts
    ├── phone-width.spec.ts
    ├── phone-top-bar.spec.ts
    ├── phone-bottom-bar.spec.ts
    ├── phone-notices.spec.ts
    ├── phone-fold.spec.ts
    ├── phone-fold-holds.spec.ts
    ├── background.spec.ts
    ├── axe-motion.spec.ts
    ├── legal-pages.spec.ts
    ├── footer.spec.ts
    ├── page-opening.spec.ts
    ├── film-early.spec.ts
    ├── tracking-journey.spec.ts
    ├── rating-selection.spec.ts
    ├── card-layout.spec.ts
    ├── card-touch.spec.ts
    ├── card-placeholder.spec.ts
    ├── card-title.spec.ts
    ├── card-sizes.spec.ts
    ├── home-watchlist.spec.ts
    ├── home-watchlist-panel.spec.ts
    ├── still-placement.spec.ts
    ├── page-width.spec.ts
    ├── search-suggestions.spec.ts
    ├── fixtures.ts
    ├── catalogue.ts
    ├── page-geometry.ts
    ├── target.ts
    ├── axe.ts
    ├── axe-baseline.ts
    ├── axe-reporter.ts
    └── shard-reporter.ts
```

### When to Use Each Test Type

**Unit Tests** (`tests/unit/` or `.test.tsx`):

- Isolated business logic (services, models, utilities)
- Pure functions and transformations
- Component behavior without external dependencies
- Fast execution (<100ms per test)

**Integration Tests** (`tests/integration/` or `.integration.test.tsx`):

- API endpoints (full request/response cycle)
- Database interactions (queries, transactions)
- Service layer with real dependencies
- Component interactions with mocked backend
- Slower execution (100ms-1s per test)

**E2E Tests** (`frontend/e2e/*.spec.ts`):

- Real sign-up to the check-your-email notice, and sign-in/sign-out through session cookies
- Browse pagination, movie detail with preserved filters, and Back to Results after a reload
- Browser layout and scroll restoration across the frontend, API, and database
- Where a film's still is painted in the film page's band and Home's large card, read from a screenshot
- The phone shell at 360×800, and the page background's first frame, JavaScript-off fallback and mode and palette
  changes
- Finding and opening a film from the bar's suggestions, by keyboard at desktop width and by touch at 360×800
- Editing a title in Log's film picker: the caret stays where it was put when the list opens, and Home and End move it
- axe scans on every distinct page each journey spec reaches; Chromium only, with no retries

### File Splitting Guidelines

**When to split test files:**

| File Size     | Action             | Rationale                                |
|---------------|--------------------|------------------------------------------|
| < 200 lines   | Keep together      | Manageable, easy to navigate             |
| 200-400 lines | Consider splitting | If testing multiple features/endpoints   |
| 400-800 lines | Should split       | Hard to navigate, split into 2-3 files   |
| 800+ lines    | **Must split**     | Unmaintainable, aim for 200-400 per file |

**How to split:**

1. **API integration tests:** Split by endpoint + aspect
   - Example: `test_discover_filtering.py`, `test_discover_pagination.py`, `test_search_queries.py`
   - Group related endpoint behavior together

2. **Business logic tests:** Split by domain/feature
   - Example: `test_genre_filters.py`, `test_rating_filters.py`, `test_date_filters.py`
   - Each filter type gets its own file

3. **Service tests:** Split by service method or concern
   - Example: `test_movie_service_discovery.py`, `test_movie_service_enrichment.py`
   - Group related methods together

**Naming conventions:**

```
Backend:  test_{resource}_{feature}_{aspect}.py
          test_movie_discover_filtering.py
          test_user_authentication_tokens.py

Frontend: {Component}.{type}.test.tsx
          MovieCard.test.tsx
          MovieCard.integration.test.tsx
          CheckoutFlow.integration.test.tsx
```

**When NOT to split:**

- Tests share significant setup/fixtures (refactor fixtures instead)
- Tests are tightly coupled conceptually
- File is well-organized with classes/describe blocks and <400 lines
- Splitting would create artificial separation

### Organizing Split Files

**Option 1: Subdirectories** (when splitting creates 3+ files)

```
tests/integration/api/movies/
├── conftest.py                    # Shared fixtures for movie API tests
├── test_discover_filtering.py
├── test_discover_pagination.py
├── test_discover_sorting.py
└── test_search.py
```

**Option 2: Flat structure** (when splitting creates 2-3 files)

```
tests/integration/
├── test_movie_discover_api.py
├── test_movie_search_api.py
└── test_user_profile_api.py
```

---

## Backend Testing (Django/Ninja)

### Running Tests

**Framework:** pytest with pytest-django

**Basic Commands:**

```bash
# Run all tests
pytest apps/

# Run specific app
pytest apps/authentication/tests/

# Run with verbose output
pytest apps/ -v

# Parallel execution (2-4x faster)
pytest -n auto apps/

# With coverage
pytest --cov=apps --cov-report=term-missing apps/

# Keep database between runs (faster iteration)
pytest --reuse-db apps/
```

**Directory-based execution:**

```bash
# Run only unit tests
pytest apps/{app}/tests/unit/

# Run only integration tests
pytest apps/{app}/tests/integration/

# Run all unit tests across all apps
pytest apps/*/tests/unit/

# Run all integration tests across all apps
pytest apps/*/tests/integration/
```

**Marker-based execution** (behavioral markers only - organizational markers replaced by directory structure):

```bash
# Run all except slow tests (behavioral marker)
pytest -m "not slow"

# Skip tests that need throttling enabled
pytest -m "not enable_throttling"
```

**Note:** Organizational markers (`unit`, `integration`, `api`) are intentionally not used.
Directory structure (`tests/unit/`, `tests/integration/`) provides organization.
Markers are reserved for behavioral flags (`slow`, `enable_throttling`).

**Docker Execution** (required for tests that need database/Redis):

```bash
# From repo root
docker compose -f infrastructure/docker-compose.yml exec backend pytest apps/

# With parallel execution
docker compose -f infrastructure/docker-compose.yml exec backend pytest -n auto apps/

# Specific test file
docker compose -f infrastructure/docker-compose.yml exec backend pytest apps/movie/tests/test_movie_api.py -v
```

**Quality Checks:**

```bash
# Type checking (fast)
npx pyright backend/apps/ --project backend

# Linting (with auto-fix)
.venv-backend/bin/ruff check backend/apps/ --fix

# Full run (verification, or a wider run when the affected surface calls for one)
pytest apps/  # All tests pass
npx pyright backend/apps/ --project backend  # 0 type errors
.venv-backend/bin/ruff check backend/apps/  # 0 violations
```

### pytest Patterns

**Function-based tests with fixtures:**

```python
import pytest
from django.test import Client
from http import HTTPStatus

@pytest.fixture
def authenticated_user(api_client: Client, db: None) -> tuple[Client, User]:
    """Create verified user and return authenticated client."""
    user = create_user(username="testuser", email_verified=True)
    # Authenticate via JWT
    response = json_post(api_client, "/api/token/", {
        "username": user.username,
        "password": "testpass123"
    })
    return api_client, user

def test_get_user_profile(authenticated_user: tuple[Client, User]) -> None:
    """Test authenticated user can retrieve their profile."""
    client, user = authenticated_user

    response = client.get(f"/api/users/{user.username}/")

    assert response.status_code == HTTPStatus.OK
    data = response.json()
    assert data["username"] == user.username
    assert data["email"] == user.email
```

**Parametrized tests for validation:**

```python
import pytest

@pytest.mark.parametrize("invalid_rating,expected_msg", [
    (0, "Rating must be between 1 and 10"),
    (11, "Rating must be between 1 and 10"),
    (-5, "Rating must be between 1 and 10"),
])
def test_create_rating_validation(
    authenticated_user: tuple[Client, User],
    invalid_rating: int,
    expected_msg: str
) -> None:
    """Test rating validation rejects invalid values."""
    client, user = authenticated_user
    csrf_token = get_csrf_token(client)

    response = client.patch(
        "/api/user-movie-data/550",
        json.dumps({"user_rating": invalid_rating}),
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert expected_msg in str(response.content)
```

**Database tests:**

```python
@pytest.mark.django_db
def test_user_email_normalized() -> None:
    """Test user email domain is normalized to lowercase."""
    user = User.objects.create_user(
        username="testuser",
        email="Test@EXAMPLE.COM",
        password="testpass123"
    )

    assert user.email == "Test@example.com"
```

### Test Helper Hierarchy

#### Tier 1: Core Shared Helpers (`backend/apps/core/tests/test_helpers.py`)

**Purpose:** Cross-cutting utilities for multiple domains

**Contents:**

- HTTP helpers (`json_post`, `json_patch`, `json_put`)
- CSRF helper (`get_csrf_token`)
- Status codes (re-exported `HTTPStatus`)
- Basic model creation (`create_user`)
- Authentication helpers (`create_user_and_auth_payload`)
- Generic assertions
- Cross-test type definitions (`UserParams`)

```python path=null start=null
from core.tests.test_helpers import (
    create_user,
    create_user_and_auth_payload,
    json_post,
    get_csrf_token,
    HTTPStatus
)

# Basic user creation
user = create_user(username='testuser', email='test@example.com')

# Authentication tests (DRY pattern - reduces 3 lines to 1)
user, payload = create_user_and_auth_payload(username='testuser', password='TestPass123!')
response = json_post(client, '/api/token/', payload)
assert response.status_code == HTTPStatus.OK

# Generic endpoint test
response = json_post(client, '/api/endpoint/', {'data': 'value'})
assert response.status_code == HTTPStatus.OK

# For CSRF-protected endpoints
csrf_token = get_csrf_token(client)
response = client.post('/api/mutations/', data, HTTP_X_CSRFTOKEN=csrf_token)
```

**Standards:** Type-safe `TypedDict` signatures.

#### Tier 2: Domain Fixtures

**Purpose:** Domain-specific factories and complex setup

**Contents:**

- Domain model factories with rich defaults
- Complex setup (OAuth, TMDB mocks, etc.)
- Payload creation helpers
- Mock service factories

**Examples:**

```python path=null start=null
# authentication/tests/fixtures.py
create_user(email_verified=True, **params)
create_social_app(provider='google')
create_register_payload(username='user', email='user@example.com')

# movie/tests/fixtures.py (future)
create_mock_tmdb_response(tmdb_id=550, title='Fight Club')
create_movie(tmdb_id=550, **overrides)

# user_movie_data/tests/fixtures.py (future)
create_user_movie_data(user, movie, user_watched=True, user_rating=5)
```

**Standards:** Import from core helpers, extend with domain defaults.

#### Tier 3: Inline Test Helpers

**Purpose:** Test-specific utilities that don't generalize

**Use when:**

- Used in single test file only
- Testing edge cases
- Too specific to extract

```python path=null start=null
def test_movie_api_edge_case():
    """Test movie API with malformed TMDB response."""
    def create_malformed_tmdb_response():
        return {'id': 550}  # Missing title, poster_path, etc.

    response = create_malformed_tmdb_response()
    # Test handling of malformed data...
```

### When to Use Each Tier

**Core Helpers:** 2+ domains, generic logic, no business rules
**Domain Fixtures:** Single domain, complex setup, multiple test files
**Inline Helpers:** Single test file, edge cases, specific assertions

### Type Safety Standards

```python path=null start=null
from typing import TypedDict, Unpack

class UserParams(TypedDict, total=False):
    username: str
    email: str
    password: str
    first_name: str
    last_name: str

def create_user(**params: Unpack[UserParams]) -> AbstractUser:
    # Implementation

def json_post(
    client: Client,
    url: str,
    data: dict[str, object],
    **kwargs: object
) -> HttpResponse:
    return client.post(url, json.dumps(data), content_type='application/json', **kwargs)
```

**Avoid `Any`:** Use `object` for unknown types, `dict[str, object]` for dictionaries.

**Mock Type Annotations:** Explicit type annotations on Mock variables are **optional**. `Mock()` returns type
`Mock`, not `Any` - Pyright correctly infers the type without annotations.

```python
# Both are valid - explicit annotation is optional, not required
mock_message = Mock()              # ✅ Pyright infers Mock type
mock_message: Mock = Mock()        # ✅ Also valid, but redundant

# Mock(spec=...) is about runtime safety (catching typos), not type safety
mock_response = Mock(spec=Response)  # Raises AttributeError on typos at runtime
```

**Note:** `Mock(spec=SomeType)` provides runtime attribute checking (catches typos) but doesn't improve static
type safety - Pyright sees `Mock` either way. Use `spec=` when runtime safety matters, not for type checking.

### Replacing Boundaries

Replace only what [Test Discipline](#test-discipline) names, at its client:

- **TMDB:** inject a stub client into the service, built from `movie/tests/tmdb_test_builders.py` so its responses
  and errors have TMDB's shapes. Tests of the HTTP client itself raise real `requests` exceptions.
- **Mail:** Django's test outbox (`mailoutbox` in pytest-django); the test settings already swap the backend.
- **Time:** freezegun.
- **OAuth providers:** at the provider client allauth calls.

Don't patch the project's own functions, services, repositories or `transaction.atomic`. If a test can't reach a
behavior without that, the code needs a seam: inject the dependency. The existing `mock_paths.py` files shrink as
their tests are changed; add no new paths.

### Re-exporting Stdlib Utilities

```python path=null start=null
# core/tests/test_helpers.py
from http import HTTPStatus
__all__ = ["HTTPStatus", "create_user", "json_post", "json_patch", "json_put"]
```

**Benefits:** Single import point, no DRF dependency, type-safe IntEnum.

### Current State

- ✅ Unit/integration directory structure standardized across all apps
- ✅ Parallel execution supported
- ✅ CI/CD runs all tests via `pytest apps/`

**Test Infrastructure:**

- ✅ `apps/conftest.py` - Root fixtures (api_client, user, auth_client)
- ✅ `core/tests/test_helpers.py` - HTTP helpers, CSRF, `create_user`, `HTTPStatus`
- ✅ `authentication/tests/conftest.py` - OAuth, throttling, verified_user fixtures
- ✅ `authentication/tests/fixtures.py` - Factory functions for test data
- ✅ `movie/tests/test_helpers.py` - TMDB response mock helpers
- ✅ `movie/tests/tmdb_test_builders.py` - Pydantic model builders for TMDB data
- ✅ `movie/tests/integration/api/endpoint_configs.py` - Parametrized endpoint configs

**Design Decisions:**

- Directory structure (`tests/unit/`, `tests/integration/`) for organization
- Behavioral markers (`slow`, `enable_throttling`) only - no organizational markers
- Empty `conftest.py` files kept as placeholders for future app-specific fixtures

### Anti-Patterns

**❌ Don't:**

- Copy-paste helpers between files
- Patch the project's own code (functions, services, repositories, `transaction.atomic`)
- Mock a repository in a service test
- Assert only what a mock was set up to return
- Import DRF utilities in Django Ninja tests

**✅ Do:**

- Import from shared locations
- Use Django test client and stdlib

---

## Frontend Testing (React/Vitest)

### Test Helper Hierarchy

#### Tier 1: Core Shared Helpers (`frontend/src/test/helpers/`)

**Purpose:** Cross-cutting utilities for multiple features

**Contents:**

- Render helpers (`renderWithProviders`, `renderWithRouter`)
- Mock factories (`createMockUser`, `createMockMovie`)
- Common utilities (`waitForLoadingToFinish`, `findByTestId`)
- Type definitions (`MockUserData`, `MockMovieData`)

```typescript path=null start=null
// frontend/src/test/helpers/render.ts
export function renderWithProviders(ui: React.ReactElement, options = {}) {
  return render(
    <BrowserRouter>
      <AuthContextProvider>
        {ui}
      </AuthContextProvider>
    </BrowserRouter>,
    options
  );
}
```

**Standards:** Type-safe generics, reusable factories, JSDoc comments, minimal feature logic.

#### Tier 2: Feature Test Utilities

**Purpose:** Feature-specific helpers and mocks

**Contents:**

- Feature mock factories
- Component-specific setup
- API mock responses
- Custom assertions

```typescript path=null start=null
// auth/__tests__/utils.ts
export const createMockLoginResponse = (overrides = {}) => ({
  access: 'token', refresh: 'refresh', user_id: 1, ...overrides
});

// movies/__tests__/utils.ts
export const createMockMovie = (overrides = {}) => ({
  tmdb_id: 550, title: 'Fight Club', ...overrides
});

export const mockTMDBResponse = (movies: Movie[]) => ({
  results: movies, page: 1, total_results: movies.length
});
```

#### Tier 3: Inline Test Helpers

**Use when:** Single test file, component-specific setup, edge cases

```typescript path=null start=null
describe('LoginForm', () => {
  const createInvalidFormData = () => ({
    login: '', password: 'abc' // Too short
  });
  // ...
});
```

### Type Safety Standards

```typescript path=null start=null
// frontend/src/test/types.ts
export interface MockUserData {
  id: number;
  username: string;
  email: string;
  email_verified: boolean;
}

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export function createMockUser(overrides: DeepPartial<MockUserData> = {}): MockUserData {
  return {
    id: 1, username: 'testuser', email: 'test@example.com',
    email_verified: true, ...overrides
  };
}
```

### Testing Patterns

Query elements by role and accessible name, interact with `userEvent`, and mock the network with MSW rather than
internal modules.

```typescript path=null start=null
// Component Testing
describe('LoginPage', () => {
  it('submits login form', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/username/i), 'testuser');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByText(/welcome/i)).toBeInTheDocument();
    });
  });
});

// API Mocking (MSW): override a response on the shared server for this test file.
import { http, HttpResponse } from 'msw';
import { apiBaseUrl } from '@/config/baseUrls';
import { server } from '@tests/mocks/server';

beforeEach(() => {
  server.use(
    http.get(`${apiBaseUrl}/user-movie-data/movies`, () =>
      HttpResponse.json({ page: 1, total_pages: 0, total_results: 0, results: [] }),
    ),
  );
});
```

`tests/setup.ts` starts the shared server, resets runtime handlers after each test and closes it after the suite.

### Asserting Chakra Recipe Styles

The shared renderers provide the project's default system, including its recipes. jsdom 31 resolves CSS variables
and supports cascade layers. Existing badge variant checks keep their layer-free fixture:

```tsx
import { ChakraProvider, createSystem } from "@chakra-ui/react";
import { render } from "@testing-library/react";
import { defaultSystem } from "@/theme";

const system = createSystem(defaultSystem._config, { disableLayers: true });

render(
  <ChakraProvider value={system}>
    <Button variant="secondary">Cancel</Button>
  </ChakraProvider>,
);
// Compare computed backgroundColor with the expected semantic token's resolved color.
```

Compare the rendered background with the independently expected semantic token's resolved color, rather than a
literal `var(...)` string. A class-free reference element beside the badge can resolve the expected token in the
same ancestor theme; set its background color inline with `!important` and remove it before reading the badge's
computed `backgroundColor`, so it cannot affect structural selectors. Reject empty, transparent or unresolved
reference colors. Keep the expected variant-to-token mapping independent of the recipe and component, and prove
that wrong variants, missing backgrounds and cascade overrides fail. Declaration-only checks do not establish
computed color or cascade behavior; a layer-free fixture does not verify production cascade layers.

### Current State

- ✅ Vitest + React Testing Library configured

### Anti-Patterns

**❌ Don't:**

- Test implementation details (component state)

```typescript
// Bad: pokes at internal state
expect(component.state.isLoading).toBe(false);
```

- Duplicate mock factories across files

```typescript
// auth/__tests__/Login.test.tsx
const createMockUser = () => ({ id: 1, username: 'test' });

// profile/__tests__/Profile.test.tsx
const createMockUser = () => ({ id: 1, username: 'test' }); // DUPLICATE!
```

**✅ Do:**

- Test user-visible behavior

```typescript
expect(screen.queryByText(/loading/i)).not.toBeInTheDocument();
```

- Import from shared helpers

```typescript
import { createMockUser } from '@/test/helpers/mocks';
```

---

## Integration Testing

### E2E Test Coordination

The browser suite in `frontend/e2e/` covers sign-up, sign-in and sign-out, browse pagination, Search's first row kept
drawn while any of it shows under a long query at 320px (local only), filtered movie detail,
Back to Results after reloading detail, the phone shell's top and bottom bars, the signed-in Watchlist, Library
and History journey in `library.spec.ts`, and finding a film from the bar's suggestions in
`search-suggestions.spec.ts`.
`list-order.spec.ts` uses seeded films to check Next Up and Favorites, ordering by number and dragging, mark
reversal, saved order after reload, Next Up's order on Home and a focused first poster's whole focus ring inside the
row. It scans the pages it reaches, including open
Arrange and picker states, and skips staging. Before merge, run it once each in WebKit and Firefox (ADR-056).
`demo.spec.ts` starts a demo from each place that offers one, by touch at 390px and by keyboard at 1280px. It rates and
moves films, opens a second tab, makes an account, signs out, and deletes demos to see what their open tabs do. Its starts
are real ones, against the films `seed_dev_data` stores; refusals are answered by the test. It skips staging, where each
run would leave demos behind. Before merge, run it once each in WebKit and Firefox.
`background.spec.ts` checks the page background: the first frame before React loads, the CSS fallback with JavaScript
disabled, and mode and palette changes without reloading. The CI tier runs in Chromium without test retries; navigation
and account scenarios use 1280×800. Six specs start at 360×800 and cover the phone shell; their shared steps are in
`phone-shell.ts`:

- `phone-width.spec.ts`: pages fit a phone, and their films, controls, focus and footer come clear of the bars
- `phone-top-bar.spec.ts`: inline search, the account menu, and Log's focus return, across resizes too
- `phone-bottom-bar.spec.ts`: the five links, current-page marks and return after sign-in, Home opening at its top, and
  both bars' surfaces, reduced transparency included
- `phone-notices.spec.ts`: where notices and back to top sit, with the bars open and folded, and notices in short
  windows and with large text, plus notice clearance and Back to top with the filter sheet open
- `phone-fold.spec.ts` checks folding, reopening, focus transfer, inert folded bars, grid rendering after a fold,
  a window changing size under a dialog, landscape phones, tablets and reduced motion.
- `phone-fold-holds.spec.ts` checks that Sort and search hold the bars open, that closing gives focus time in view,
  and that a scroll closes the account menu.

The top bar's and the bottom bar's also check 320px widths and enlarged text.

Explore's form specs check fit with no filters, all genres and certifications, and long values. These fit cases run
locally in Chromium with `atTextSizes`. Entries give widths in pixels, with heights of 45rem unless shown.

| Default text | Phone sheet | Tablet pop-up | Wide row |
| ------------ | ----------- | ------------- | -------- |
| 12px | 320, 390, 568×320 | 600 | 768, 1024, 1180, 1280, 1920, 1100×320 |
| 16px | 320, 390, 568×320 | 768 | 1024, 1180, 1280, 1920, 1100×320 |
| 20px | 320, 390, 768, 568×320, 1100×320 | 1024 | 1280, 1920 |
| 24px | 320, 390, 768, 1024, 568×320, 1100×320 | 1180, 1280 | 1536, 1920 |

- `filter-sheet.spec.ts` checks the sheet, its choices, focus and dismissal, a turned phone, WCAG's text spacing, the
  announced count and accessibility.
  Its pinned-page cases use Chromium with a 390×844 mobile touch context. The iPhone case sets
  `navigator.platform` to `iPhone` and `navigator.userAgentData` to `undefined`. It first checks that opening the
  sheet fixes the body at the negative scroll offset and leaves the window scroll at zero. Then it checks the
  films behind the sheet, position on close and returning to the top after a choice.
- `filter-popup.spec.ts` checks the tablet join, scrolling above the bottom bar and the fixed footer, including
  at 768×480. It covers keyboard and outside presses, bar holds and focus when changing among all three forms.
- `filter-row.spec.ts` checks the wide row's fit and folding, joined pop-ups and range lists at 1100×320. Touch
  checks use 768px and 1180px at 12px text, 1180px at 16px and 1536px at 24px. It also checks notice clearance
  and stacking against Back to top and search suggestions.

The cases on keys, focus and presses outside in all three, and the changes of form in the tablet's, are written to run in
Chromium, WebKit and Firefox. The sheet's and the tablet's specs run only on the local stack. In the wide row's, the
sized cases and the count's do, and the folding and reach cases reuse a film list.

Eight specs use the local stack for responsive layout and feedback:

- `text-size.spec.ts` checks breakpoints, wrapping, text spacing and control sizes across browser text sizes.
- `press-areas.spec.ts` presses the enlarged hit areas and checks that neighboring controls remain reachable. At 1180px
  with touch it also presses the arrows of the cast, crew and "Known for" rows.
- `footer.spec.ts` checks the footer's rows on each side of `lg`, its fit and its press areas at each text size, its edges
  and its height in every palette at the usual one, and that Back to top and notices stand clear of it at a page's end.
- `page-opening.spec.ts` holds back replies, fonts and pictures to check how pages wait, open and return. In every frame
  it reads the footer's place and which parts of the page are there, and where (`samplePageFrames` in
  `page-geometry.ts`), and the animations that reach them (`samplePageFades` and `samplePartFades`).
- `film-early.spec.ts` records the film requests the browser sends while a pointer rests on posters, passes over them and
  presses one, and answers them itself: held, answered or refused. The server's limit on early requests has backend
  tests.
- `phone-dialogs.spec.ts` checks space around small dialogs, scrolling inside them and their wider layouts.
  It also checks Arrange and the phone's film pop-up backdrops.
- `notice-fit.spec.ts` checks copy wrapping, action placement, stack height, dismissal and short-window placement.
- `notice-keyboard.spec.ts` checks Tab and Shift+Tab between dialogs and notices, Undo after keyboard removal in
  Arrange, and focus return after Escape, dismissal or a resize.

`film-log-fixture.ts` supplies a signed-in viewer, a rated film and film entries for layout checks.
`atTextSizes` in `e2e/text-size.ts` gives each size its own test using Chromium's default font size at launch.
This changes both `rem` lengths and breakpoints. Sized cases skip staging and other browsers. Set
`VITEST_EXTRA_TEXT_SIZE` to a whole number from 12 to 24 to add a size for a run. The helper supplies the launch
options for each sized case.

`tracking-journey.spec.ts` runs two logged viewings with mouse and keyboard at 1280px, and touch at 390px, checking
watchlist contents, separate entry reviews/ratings, focus restoration and persisted current rating. The touch journey
opens the film controls sheet to change Watchlist and again to verify the mark on return.
`rating-selection.spec.ts` covers first-click/tap half-star selection, whole stars, cancelled touch, clearing and
persistence. Touch runs at 390px (rating in the film controls sheet) and 1280px (the panel) find no clear button,
clear with a second tap, show the stars cleared while the save is held, and reload to verify the cleared rating; at
1280px Undo restores a cleared replacement rating. Mouse runs at 1280, 360 and 800px reveal "Clear rating" by Tab before
any hover, check its size and clear it with Enter. The focused star draws the ring token's 2px ring 2px clear, and
clearing passes focus to the first star, which hands it on to the controls button or Watched across a breakpoint, where
it settles below the bar. Under a long title, an
800×300 menu opened from the keyboard shows the focused Watched and its ring inside it, and Review or log opened from the
1280px panel and closed by Escape after narrowing to 390px returns focus to the controls button below the bar.
At 800px a notice raised from a menu open low rests just above it and its button, follows them as the page scrolls
and leaves the stars free to press. From a menu open high it rests 12px above the open bottom bar and its Undo
takes a press. At 800×460, 844×390 (also under a long title) and 800×300, ten readings during scroll compare the
observed placement with the best available one, allowing for pixel rounding. Notices protect the menu first,
then its opener, then the open positions of the two bars (one overlap before two), then the gap from the menu and
opener. At 390×205 under a long title, the modal sheet gives bar overlap no penalty, and its
stars take a press while a notice shows at the window's top.
`film-picker.spec.ts` edits a title in Log's film picker with the keyboard and mouse at 1280px: opening the list
keeps the caret where it was put, and Home and End move the caret rather than highlighting a film. It skips
staging.
`card-layout.spec.ts` uses local fixtures to measure the poster and the 28px metadata line at 194px and 138px, with
five stars, a score of 10.0 and a known or unknown year. It checks the inset hover outline and motion-safe zoom, and
separate pointer targets on hover and keyboard focus at 138px. In Next Up and the Watchlist's grid, on a card whose top
the header covers, the poster, Next Up's place badge and the list action settle below the header, ring and all, as Tab
reaches them (in Firefox, which leaves a poster where much of it shows, the badge and the list action alone do); a
focused place badge has a halo of the page's color under its ring; and a mouse press on one badge that ends another
film's edit leaves its own field open with its number selected. Run it once each in WebKit and Firefox before merge.
`card-touch.spec.ts` checks 48px touch targets for the menu and place controls, and focus and selection within the tap
that opens the place field, a card the row's edge cuts coming whole into the row as it opens, and its field staying in
the row when that tap ends an edit moving another film past it. It scans the open touch
menu with axe before and after pressing Watched on a logged film, and checks that the menu explains why the film
stays watched. At 320px the menu for a 255-character title stays inside the window. The spec also runs in WebKit
and Firefox before merge. It turns off Firefox's touch selection handles, which take taps meant for a focused field.
It skips the menu's touch targets in WebKit, where Playwright fires no click after a tap whose
`pointerdown` was cancelled, as the menu's is, the long-title menu's included. On signed-in touch Next Up and
Watchlist cards at 390px, no letter of a long placeholder title lies under the painted badge or menu button.
`card-placeholder.spec.ts` prints six titles of up to 255 characters, with long words, wide letters, capitals or
Japanese, whole on a 138px card's placeholder at 16px and at 32px default text; it too runs once each in WebKit and
Firefox before merge.
`card-title.spec.ts` checks the cold hover wait, fast handoff after a title or control tooltip, immediate keyboard
titles through scrolling, staying open across the pointer gap and blur, including a pointer resting 2px beside either
poster edge past the close delay, keyboard focus keeping a title once the pointer leaves its poster or title in either
order or crosses it and a scroll follows, and as a scroll brings posters or controls under a resting pointer, one
resting since the page loaded included, a title open under the pointer kept as Tab scrolls its poster into view, Escape,
one Escape cancelling a Next Up place while a title or a control's name shows, fades and wrapping at 320px. At 1040×460,
a 255-character title in capitals, with no room above or below its
poster, shows whole in the window, and Escape closes it under a pointer resting where it covers the poster; a press
there then opens the film, though the mouse drifts before its release.
`card-sizes.spec.ts` checks two columns at 390px in Explore, the Library and the Watchlist, matching seven-column
Explore and Library grids at 1280px, and updated Explore row pitch and total height after a same-column-count resize.
`home-watchlist.spec.ts` serves a stand-in still at 1280px (1x and 2x) and 390px (3x) and checks the panel before and
after decode; a focused first poster's whole focus ring lies inside Home's row, and Log returns focus in view in the
row when a refresh moved the next film to its end; focus Home moves, keeps or returns shows clear of the sticky
header after a lost lead and a failed read, and a refresh after Log closes brings the opener it moved back into the
row; a refresh that gives the first film its still brings a focused film it pushed past the window back into view,
and Home's greeting or hidden heading shows clear of the header as it takes keyboard focus from the last film.
After scrolling to the end, the narrow row stays on its last page as the window widens from 376px to 490px and
narrows back. At 1280px, the arrows appear on edges with more films, page by whole cards, and hand keyboard focus
to the first whole poster with its focus ring in view when Next reaches the end. `home-watchlist-panel.spec.ts` covers
balancing and fitting the panel, fitting whole genres, and preserving the label, facts and link name when long titles
clip; after a resize across 1024px that keeps the card's width, the panel matches a fresh load. These seven specs use
the local target.
`library.spec.ts`' dated Library check serves its own reads, scans the dated view and skips staging.
`axe-motion.spec.ts` checks that finite motion after the readiness check triggers a settled accessibility re-audit.
`legal-pages.spec.ts` follows both legal links from the signed-out Home footer and scans both documents with axe.
It also checks the privacy page for horizontal overflow at 360×800 and the sticky-bar offset of its section links.
Its local fixtures hold account responses until a visitor opens a legal document, then check the address and outcome.
Sign-up stops at the check-your-email notice; email-link verification, OAuth and other browsers are outside this tier.

`movie-detail.spec.ts` opens a film from filtered Browse, scans Browse and detail, and follows Back to Results
to the same filters. The local catalogue serves `fullMovieDetail` for each film ID under its own title.
`serveFilmImages` supplies decodable stand-ins for the still, poster and cast and crew photos and can hold or
fail the still request. The local film cases cover these behaviors:

- At 1280px, the still reserves its area before loading and reaches the body's edges. The poster aligns with
  the wordmark and overlaps the still. The panel sits under the poster, the credit line between the title and the year,
  and the facts to the right of the overview, level with the tagline. The credit line and the lines between rules show
  whole names as links. The longest crew name wraps in full. The panel's three marks share a row with equal widths.
  Each button has a circle above its label, and Review or log keeps its mouse height. The spec scans in dark and light
  modes and checks that the band grows at 1600px and 2560px.
- A failed desktop still disappears and leaves the back link first, above the poster.
- At 1280px and 390px the focused back link's ring rests on a halo of the page's colour and stands out from it at
  3:1, in both colour modes at 1280px. At 1.5× device scale the poster loads `w342`, and at 2× `w500`. Narrowing the
  window from 1280px to 390px with focus on the panel's Watched moves focus to the controls button, which settles in
  view. Widening a scrolled 390px page moves focus to Watched, and Escape closes an 800px menu whose button the page
  has scrolled under the bar; either way the focused control settles below the bar, its focus ring wholly in the
  window, as every check of settled focus reads it.
- Focus that a new arrangement moves stays in view: More on TMDB settles below the bar as a 390×844 window turns to
  844×390. A people row's arrow reached by Tab that goes out of reach, at the row's end or on narrowing from 1280px to
  390px, hands focus to the first person wholly in view, and the row stays where it was. At 390×720, Tab and Enter on
  Read more leave Show less focused in view, its ring drawn and whole.
- At 1280px and 390px each person in the cast and crew rows is one link and one Tab stop, brought into view with a whole
  focus ring as it takes focus. Whoever has focus stays in the row's view as the window narrows from 1280px. At 390px a
  mouse press on someone at the row's edge leaves the row still and opens that person. At 1280px a quick second click
  where an arrow has just gone, at either end of either row, leaves the page as it is.
- At 390px with a 3× device scale, the 180px band crops the `w1280` still behind the round back link and
  overlapping poster. Genres wrap within the title block and the director credit sits under the title.
  Read more expands the overview and Show less returns it to four lines. The spec checks touch target sizes,
  cast snapping, three whole cast entries and part of a fourth, and the longest crew name in full.
- The phone's controls button is centered under the overview and fits on the first screen. Its sheet rests on the
  window's foot at full width, with four marks above touch-sized stars and initial focus on Watched.
  Widening the open sheet to 800px closes it, focuses the button and leaves the page exposed and scrollable. The tablet
  checks cover the 260px band, the facts under the poster, the credits band with a writer counted and named again at
  1280px, the back link's arrow alone, the button under the overview, the open menu under its button, 360px wide and
  inside the window, with its four mark controls, the available Read more button and the cast and crew arrow sizes.
  Axe scans the phone page, the open sheet and the tablet page.
- The panel and pop-up check active and inactive mark colors, the full label and icon as one target, the Watched eye
  and its explanation for a rated film, and empty stars as outlines. The pop-up opener shows active marks in gold.
- At 390px a tagline of one long unbroken word leaves the page no wider than its body, and a tagline and overview of
  spaces leave no row above the controls button.
- At 820px and 1280px, each arrow of the cast and crew rows lies beside the portraits and over none as the row pages to
  its end, and names and jobs show whole. A row with room for everyone has no arrows and keeps no space for them. At
  390px "Cinematography" breaks with a hyphen.
- At 1280px with touch input enabled, film controls and the people rows' arrows meet the 48px minimum width and height.
  At the same width, opening a film from scrolled Browse or switching to a cached film resets the page to the top. The
  switch also resets both people rows. Choosing the same film again preserves the page position.
- At 1024px and 1280px, the credit line and band stay within the title column with a very long director name.
  At 1280px the full film's directors and its writers are too long for one line together, and an overlong pair of
  each shows its first name and +1.
  A writer named at 1280px joins the count at 800px and reappears at 1280px. Two merged-credit cases at 800px
  check that "Written and directed by" wraps with the first name whole when the label or count makes the line
  too wide. The separate writers' line is omitted.

`person-page.spec.ts` and `back-steps.spec.ts` serve their people from `person-catalogue.ts`, which works out each
person's films, roles and best-known films from the films' own casts and crews by the server's rules. Both skip staging.

- `person-page.spec.ts` goes from Explore to a film, by a name in the credit line, the credits band and each people row
  to that person's page, and by a poster to another film, scanning each page: at 1280px by mouse and by keyboard, and at
  390px, where the band isn't shown, by touch.
- At 1280px, 800px, 390px and 360px, a person with every part of the page and one with a single film, no photo and no
  biography show their sections in order, the page no wider than the window, with no empty label, row or gap. Axe scans
  both color modes at 1280px and 390px.
- The cut biography is four of its lines tall and holds no link; opened, it is taller and does.
- In "Known for", a focused film stays in the row's view as the window narrows from 1280px. At 390px Tab brings each film
  wholly into view and a mouse press leaves the row still. At 1280px a quick second click where an arrow has just gone,
  at either end, leaves the page as it is.
- A grid of 200 films at 390px holds fewer than 40 cards and draws every row in view: at the top, in the middle once a
  biography that moves the grid by more than two rows has opened, and after a role is chosen. Taking the line under each
  card away and putting it back leaves 20px between rows and changes the page's height to match.
- `back-steps.spec.ts` walks from a filtered, scrolled Explore to a film, a person by the credit line, a second film
  deep in the grid and a second person beyond the cast row's first view, then back: at 1280px by mouse and by keyboard,
  and at 390px by touch. The links are pressed at different heights, away from the middle of the window. Each "Back"
  lands on the link pressed, focused and within 2px of its old height, below a biography many lines long too, and the
  last returns to Explore with its filters and position. Separate cases return to a film beyond the first view of "Known
  for", one in an opened biography and one in a filtered grid, and return from the loading and error states.
- A refresh keeps the steps and opens at the top, a new tab leads to the collection, and the browser's own Back opens at
  the top. A phone turned on its side lands with the link in the room there is, and a poster pressed at the window's top
  or foot while a phone's bars were folded lands clear of the open ones. A name in the credits band gives way to the
  same person in the cast row at 390px. Shift+Tab up a person's page leaves each control below the bar, and a long
  "Back" label is cut at 320px with its accessible name whole. Run this spec once each in WebKit and Firefox before
  merge.

The 360px film case in `phone-width.spec.ts` runs on both targets, opening the full fixture with stand-in images
locally and the first Browse film on staging. It checks page width against the body, keeps the button and sheet
controls inside the viewport, and scans the page and open sheet with axe. A separate local case uses phone
emulation at 360px to check for three whole cast entries and part of a fourth. With browser scrollbars enabled,
`page-width.spec.ts` checks at 1280px that the cast row overflows horizontally without a scrollbar.

- **`local`** (default): the real development backend, PostgreSQL, Redis, registration, and session cookies. Browser
  fixtures answer catalogue paths beginning `/api/movies`, `/api/genres`, `/api/keywords`, and `/api/people`. An
  unhandled catalogue method/path aborts and fails the spec with its method and path; requests to another origin are
  aborted. Synthetic fixtures use generated API types and cover all score badge variants. Worktrees and CI discard
  mail through Django's dummy backend; the primary checkout's stack sends real verification mail. Tracking and rating
  specs create a temporary verified user and stored movie transactionally through the development backend container,
  inheriting the checkout's Compose project and CI overrides. They clean up only after successful setup. Their
  synthetic catalogue responses hydrate tracking fields from the real record endpoint; authentication, record/entry
  writes and watchlist reads remain real. Backend integration tests cover the catalogue-enrichment boundary separately.
  Login setup may wait for one reported Retry-After window after a 429, recording that retry without clearing cache
  or changing the throttle.
- **`staging`**: live catalogue data and an existing verified, non-staff account. Registration, the saved-film
  journey, `person-page.spec.ts`, `back-steps.spec.ts`, the film artwork and scroll navigation cases in
  `movie-detail.spec.ts`, and the cast scrollbar case in
  `page-width.spec.ts` are skipped. The cast scrollbar case is the only case in that spec that skips staging.
  The Back to Results reload scenario supplies its own browse/detail fixtures in both targets to control page height.
  `background.spec.ts` supplies Home's three reads in both targets so its console checks never depend on live TMDB.
  Both overrides serve only same-origin GETs. Tracking and rating specs skip before database setup on staging. The
  specs change none of the staging account's saved data.
  Staging answers 60 film-list reads from one address in a clock minute and refuses the rest, and every spec shares the
  runner's address. The folding and reach cases in `filter-row.spec.ts` reuse a film list with `reuseFilmLists`.
  The bars' specs, `phone-*.spec.ts`, leave staging to three tests: the film page at 360px, and the two tagged
  `@staging`, the phone's navigation signed in and the fold on Explore. The rest check layout and focus, which a deploy
  doesn't change, and would add over three minutes and more sign-ins than staging allows in one (five). A new check of
  the bars runs there only if it proves something about the deployed site.

A PATCH of an unstored movie at `/api/user-movie-data/{tmdb_id}` reaches TMDB; the tracking fixtures seed their stored
movie first so real writes stay deterministic. `seed_dev_data` stores the Library journey's two cards, and one for each
of the demo's 36 films, by title and date only. The Library journey uses its two, resets their records before each run,
and serves its own catalogue fixtures. Assertions read titles from the browse responses the page received rather than
assuming synthetic data. Each movie card has one poster link named for the film. Find it by its exact accessible name
within the card or list under test.

The pull-request job runs the development stack and is required by `ci-ok`. The staging job runs after deployment
and its health check; a failure makes the workflow red without rollback. Local failures retain a trace and screenshot
in the HTML report. Staging keeps neither and uploads no artifact, since browser artifacts can carry credentials and
cookies.

Agent-driven browser checks provide visual and development feedback, recorded with the change. They never gate a
merge or substitute for these deterministic specs.

### E2E Test Structure

Specs use the shared `test` and `expect` from `./fixtures`; the target selects catalogue interception and credentials.
Outside fixture and axe helpers, every element lookup starts with `getByRole`, `getByLabel`, or `getByText`, narrowed
only by `filter`, `first`, `last`, or `nth`. CSS and XPath selector strings, `getByTestId`, and DOM queries inside
`evaluate()` are prohibited. Reading a found element's state or `boundingBox()` is allowed. `page-geometry.ts` counts
as a fixture helper: it holds the lookups for what has no role or accessible name, such as the focused element,
decorative images, a tooltip's arrow and the Library's date slots; the reads of text lines, letters and paint inside a
found element; and the reads that reach past a found element, such as its ancestors, the page's width and scroll extent,
and the fades a tooltip starts. `phone-shell.ts` counts as one too: it holds the site's bars, found while they are
hidden, and the reads of the room they leave, their motion and the films between them.

Each journey spec scans each distinct reached page with axe after its ready check: a heading or result count, or the
first labelled field on the auth forms. The tracking journey also scans the entry dialog, and the rating spec scans
the phone's film controls sheet. `scanPage` observes finite animations across the document and waits up to five seconds
for them to settle before each audit.
If finite motion resumes before the frame after the audit, the helper discards that result and waits again. It fails
after three interrupted attempts. Infinite motion continues, and a settling timeout reports the active motion.
`background.spec.ts` scans the pages its rendered-app tests reach. Scans use
WCAG 2.0 and 2.1 A/AA rules. `axe-baseline.ts` excuses only explicit route patterns and rule IDs, each with a reason; a
new violation of that same rule on that route is also excused until the entry is removed. Other violations fail with the
route, rule, and affected elements. The reporter lists unmatched entries without failing, so focused runs and staging
can omit a baselined page. Remove an entry when its violation is fixed; staging can reveal live-content violations that
local fixture data does not show.

### E2E Best Practices

From the checkout's root, one command builds a throwaway stack, migrates it, seeds `dev` / `cinexplorer-dev`, runs the
browser suite and removes the stack; CI runs the same command:

```bash
node scripts/stack-check.mjs e2e

# Run only the flow changed by a task
node scripts/stack-check.mjs e2e e2e/movie-detail.spec.ts

# Run one spec in Playwright's WebKit or Firefox
node scripts/stack-check.mjs e2e --browser=webkit e2e/film-picker.spec.ts
```

The specs run in Chromium unless `--browser=firefox` or `--browser=webkit` names another browser; the command installs
and launch-checks the browser it runs. Keep the flag straight after `e2e`: routed checks match the start of the command
to place these runs on a machine with that browser's libraries. Playwright's WebKit is not Safari, and its Firefox is
patched, so a pass there doesn't stand in for those browsers on a phone.

Before merge, run `demo.spec.ts`, `list-order.spec.ts`, `card-layout.spec.ts`, `card-touch.spec.ts`, `card-placeholder.spec.ts`,
`back-steps.spec.ts` and `notice-keyboard.spec.ts` in all three browsers. The text-size, press-area, phone-dialog and
notice-fit specs run in Chromium.

[QUICK-REFERENCE](../../QUICK-REFERENCE.md#end-to-end-smoke-tests) lists what it needs. To iterate on one spec, bring
up a worktree's browsable stack instead; it stays up between runs, and the command migrates, seeds and prints its
address:

```bash
# Worktree root
node scripts/worktree.mjs browse

# frontend/; substitute SITE_PORT from infrastructure/.env
E2E_BASE_URL=https://localhost:{SITE_PORT} npm run test:e2e -- e2e/movie-detail.spec.ts
```

That form requires `E2E_BASE_URL`. Local credentials default to the seeded account, with `E2E_USERNAME` and
`E2E_PASSWORD` overrides available. The local target accepts the development certificate. Running sign-up against the
primary checkout sends real mail: use `stack-check` or the worktree's browsable stack.

Registration permits ten attempts per client IP per hour, refused ones included.
Repeated sign-up runs against one browsable stack can hit this limit. From the worktree root, clear only that stack's
registration history, then rerun:

```bash
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.worktree.yml exec -T redis \
  sh -c 'redis-cli --scan --pattern "*:throttle_auth_register_*" | xargs -r redis-cli del'
```

One address can start 20 demos in 24 hours, and a run of `demo.spec.ts` makes more than half of them. To run it again on
the same stack, clear the count the same way, with the pattern `*:throttle_demo_*`.

For staging, export `E2E_BASE_URL`, `E2E_USERNAME`, and `E2E_PASSWORD` in your own terminal without putting credential
values in shell history, then run `E2E_TARGET=staging npm run test:e2e` from `frontend/`. All three settings are
required. Staging validates its HTTPS certificate. CI reads the URL variable and credential secrets from the
`staging` GitHub environment. Confirm a manual staging run before merge; registration and the saved-film journey are skipped,
and its local
confirmation-notice baseline can therefore be listed as unmatched.

CI splits the suite with `--shard`, and `shard-reporter.ts` deals the tests out to the parts one at a time. A test can't
rely on another in its file having run first, or on the shared `dev` account being empty.

Keep the tier small and its run under five minutes. Backend and frontend integration tests cover detailed error and
boundary cases; a failure is diagnosed and corrected rather than retried.

#### Reproducing browser timing failures

Use the slowest runner that reproduces the timing failure. Keep the browser, fixtures, runner and throttle the
same for both runs. In a temporary copy of a Chromium spec, apply 6× CPU throttling after sign-in and before the
steps that expose the failure.

```ts
const session = await page.context().newCDPSession(page);
await session.send("Emulation.setCPUThrottlingRate", { rate: 6 });
```

Reproduce the same failure before the fix and show the spec passing after it. Record the runner, run IDs,
and number of failures and passes. Remove the temporary copy before committing and run the final spec at normal speed.

For the notice sweep, the Mac runner passed 21 checks (run `1a6d0d6f`). On the Windows desktop runner under WSL,
the sweep failed 7 of 10 times in `3d11af33` and 10 of 10 times in `11164fd3` at 6× throttling. After the fix, all
10 throttled repeats and all five normal-speed repeats passed on the desktop runner in `b0b7ebd5`.

---

## References

- [TECHNICAL-OVERVIEW.md](../../constitution/TECHNICAL-OVERVIEW.md) - `--keepdb` strategy, test database config
- [DEVELOPMENT-RULES.md](../../constitution/DEVELOPMENT-RULES.md) - Quality gates, test execution standards
- [Type Safety Strategy](./strategy-type-safety.md) - Type safety patterns for test code
- [testing-standards](../../methods/testing-standards.md) and [test-first](../../methods/test-first.md) - Test
  discipline and test-first decisions
- Task 6.0 - `tasks-api-layer-modernization-p2.md` - Test helper utilities implementation
- `notes-api-layer-modernization-p2.md` - "Test Helper Utilities Audit" section
