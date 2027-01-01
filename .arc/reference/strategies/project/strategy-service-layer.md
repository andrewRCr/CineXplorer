# Service Layer Strategy

**Version:** 1.2 | **Updated:** 2026-11-04 | **Status:** Active

## Purpose

Authoritative reference for CineXplorer's service layer architecture. Covers backend class-based services,
dependency injection patterns, ORM access and frontend service organization.
Use when implementing new services, understanding existing patterns, or onboarding to the codebase.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Backend Services](#backend-services)
   - [Class-Based Service Pattern](#class-based-service-pattern)
   - [Decision Guide: Class vs Function](#decision-guide-class-vs-function)
   - [Repository Pattern](#repository-pattern)
   - [Service Composition](#service-composition)
   - [Factory Functions](#factory-functions)
   - [Reference Implementations](#reference-implementations-backend)
3. [Frontend Services](#frontend-services)
   - [Organization](#organization)
   - [apiClient Pattern](#apiclient-pattern)
   - [httpService Pattern](#httpservice-pattern)
   - [Domain Services](#domain-services)
   - [Reference Implementations](#reference-implementations-frontend)
4. [Key Files Reference](#key-files-reference)

---

## Architecture Overview

### Layered Architecture Principle

**Business logic belongs in the service layer, NOT in API endpoints.**

```
┌─────────────────────────────────────────────────────────────┐
│ API Layer (Django Ninja routes)                             │
│ - HTTP concerns only: parse request, return response        │
│ - Parameter extraction and validation                       │
│ - Maps domain exceptions to responses (one handler)         │
│ - Delegates ALL business logic to service layer             │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│ Service Layer                                               │
│ - Business logic, calculations, filtering                   │
│ - Orchestration of multiple operations                      │
│ - Data transformation and enrichment                        │
│ - External API integration (TMDB)                           │
│ - Raises domain exceptions, never HttpError                 │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│ Data Access Layer                                           │
│ - The Django ORM, from services, or from a repository       │
│   where a query is shared                                   │
│ - API client abstraction for external data                  │
│ - Query optimization (select_related, bulk queries)         │
└─────────────────────────────────────────────────────────────┘
```

### Why This Matters

- **Testability**: Services take their external clients (TMDB) by injection, so tests replace only that
  boundary and run against the real database
- **Separation of concerns**: API layer stays thin and focused on HTTP
- **Reusability**: Service methods can be called from multiple API endpoints
- **Maintainability**: Business logic changes don't require API layer changes

---

## Backend Services

### Class-Based Service Pattern

CineXplorer uses class-based services with constructor injection for all non-trivial business logic.

**Structure:**

```python
class MyService:
    """
    Service for [domain] operations.

    Architecture:
        - Class-based with dependency injection
        - [External client] injection for testability
        - Raises domain exceptions; the API layer maps them to responses
    """

    def __init__(
        self,
        dependency: SomeDependency | None = None,
    ) -> None:
        """
        Initialize with optional dependency injection.

        Args:
            dependency: Injected dependency. If None, creates default.
        """
        if dependency is not None:
            self._dependency = dependency
        else:
            self._dependency = SomeDependency()

    def do_something(self, ...) -> ResultType:
        """Business logic method using injected dependency."""
        return self._dependency.fetch_data(...)
```

**Key characteristics:**

- Constructor accepts optional dependencies (default to production implementations)
- Private attributes (`_dependency`) for injected dependencies
- Full type annotations (no `Any` usage)
- Comprehensive docstrings with usage examples
- Raises domain exceptions from `apps/core/exceptions.py`. The handlers in `apps/core/api_errors.py` map them
  to responses. For example, `TooManyRequestsError` maps to 429 and `ServiceUnavailableError` maps to 503.
  `UpstreamError` carries the mapped status for an external service failure.

### Decision Guide: Class vs Function

Use this guide when deciding whether to implement as a class-based service or standalone function.

**Use class-based service when:**

| Criterion                                               | Example                                                  |
| ------------------------------------------------------- | -------------------------------------------------------- |
| Has external dependencies (API clients, repositories)   | MovieService needs TMDBApiClient                         |
| Wraps an external client tests replace                  | MovieService with a stub TMDB client                     |
| Has multiple related methods sharing state              | AuthenticationService with shared user model             |
| Benefits from inheritance                               | BaseTMDBService shared by MovieService, KeywordService   |
| Stateful operations (caching, connection pooling)       | Future: services with connection pools                   |

**Use standalone function when:**

| Criterion                                       | Example                                                  |
| ----------------------------------------------- | -------------------------------------------------------- |
| Pure transformation, no external dependencies   | `merge_with_preset()` filter merging                     |
| Single-purpose utility                          | `paginate_queryset()` pagination helper                  |
| No need for mocking (logic is deterministic)    | Data quality filter functions                            |
| Called from within services (helper role)       | `filter_non_visual_content` in `data_quality/filters.py` |

**Rule of thumb:** If it wraps an external client, use a class and inject the client. If the logic is pure and
deterministic, a function is fine.

### Repository Pattern

Repositories are optional: a service can use the Django ORM directly. A repository gives a query several services
share one home.

**When to use:**

- Multiple services share data access patterns
- Complex queries that should be encapsulated

Shared queries can live on a model's custom QuerySet. Services that use a repository exercise its real queries
against the test database, replacing only external clients.

### Service Composition

Services can depend on other services or repositories for complex operations.

A service can call another service when it needs that service's behavior, sharing the injected external client.
`UserMovieDataService` and `UserMovieEntryService` share the TMDB card lookup for an unstored film and use the
model's QuerySets for stored facts. `UserMovieHistoryService` pages the unified log and changes with SQL and
loads the full contents of a change group on request.
`StillAimService` finds and stores a still's subject for `MovieService`'s film page read, `UserMovieDataService`'s
saves, `store_demo_films` and the nightly `refresh_movie_cards`, and its failures never reach them;
`MovieEnrichmentService` reads the same QuerySet when attaching user state to movie responses.

**Current service dependencies:**

| Service                 | Depends On                     | Purpose                          |
| ----------------------- | ------------------------------ | -------------------------------- |
| MovieService            | TMDBApiClient, StillAimService | Catalogue reads and film details |
| StillAimService         | TMDBImageClient                | Finds a still's subject once     |
| UserMovieDataService    | TMDBApiClient, StillAimService | Record saves and Library reads   |
| UserMovieEntryService   | TMDBApiClient                  | Viewing entries and reviews      |
| UserMovieHistoryService | History queries                | Pages the log and list changes   |
| MovieEnrichmentService  | UserMovieDataQuerySet          | Enriches movies with user data   |

### Factory Functions

Factory functions provide convenient service instantiation for production code while preserving
testability through constructor injection.

**Structure:**

```python
# service_factory.py
def get_movie_service() -> MovieService:
    """
    Create MovieService with default dependencies.

    For testing, bypass this factory and inject a stub TMDB client
    into the service constructor.

    Example:
        # Production
        service = get_movie_service()

        # Testing (bypass factory)
        stub_client = StubTMDBClient()
        service = MovieService(tmdb_client=stub_client)
    """
    tmdb_client = TMDBApiClient()
    return MovieService(tmdb_client=tmdb_client)
```

**Usage pattern:**

- Production code uses factory: `service = get_movie_service()`
- Tests bypass the factory and inject a stub TMDB client: `service = MovieService(tmdb_client=stub)`

### Reference Implementations (Backend)

| Service                 | File                                                     | Pattern                              | Purpose                                         |
| ----------------------- | -------------------------------------------------------- | ------------------------------------ | ----------------------------------------------- |
| MovieService            | `movie/services/movie_service.py`                        | Class + DI, inherits BaseTMDBService | TMDB integration for discovery, search, details |
| KeywordService          | `movie/services/keyword_service.py`                      | Class + DI, inherits BaseTMDBService | TMDB keyword operations                         |
| PeopleService           | `movie/services/people_service.py`                       | Class + DI, inherits BaseTMDBService | TMDB people search, a person with their films   |
| MovieSuggestionService  | `movie/services/movie_suggestion_service.py`             | Class + DI, inherits BaseTMDBService | Cached title suggestions from TMDB              |
| StillAimService         | `movie/services/still_aim_service.py`                    | Class + DI + ORM                     | Finds and stores where a still's subject is     |
| UserMovieDataService    | `user_movie_data/services/user_movie_data_service.py`    | Class + DI + ORM                     | CRUD with TMDB integration                      |
| UserMovieEntryService   | `user_movie_data/services/user_movie_entry_service.py`   | Class + DI + ORM                     | Viewing entries and reviews                     |
| UserMovieHistoryService | `user_movie_data/services/user_movie_history_service.py` | Class + paged SQL                    | Unified log and list changes                    |
| MovieEnrichmentService  | `user_movie_data/services/movie_enrichment_service.py`   | Class + ORM                          | Enriches movies with user data                  |
| AuthenticationService   | `authentication/services/authentication_service.py`      | Class + DI (extensive)               | Security-critical auth operations               |
| DemoService             | `demo/services/demo_service.py`                          | Class + DI + ORM                     | Starts a filled demo account and signs it in    |
| BaseTMDBService         | `movie/services/base_service.py`                         | Base class                           | Shared DI pattern for TMDB services             |

---

## Frontend Services

### Organization

Frontend services are organized in `frontend/src/services/`:

```
services/
├── apiClient.ts          # Axios instance with auth interceptors
├── httpService.ts        # Generic HTTP service factory
├── movieService.ts       # Movie domain operations
├── authService.ts        # Authentication operations
├── userMovieDataService.ts  # User movie data operations
├── userMovieService.ts   # User-specific movie operations
├── paginationContext.ts  # Catalog and Home pagination isolation
├── homeRequests.ts       # Home’s quiet reads and separate section context
├── consoleCapture.ts     # Development logging
└── logger.ts             # Application logging
```

### apiClient Pattern

Central axios instance with interceptors for cross-cutting concerns.

**Responsibilities:**

```typescript
const apiClient = axios.create({
    baseURL: BASE_URL,
    withCredentials: true,  // Send cookies (session, refresh token)
});

// Request interceptor: attach auth, CSRF, pagination context
apiClient.interceptors.request.use((config) => {
    // JWT access token (if email/password auth)
    const { access_token } = getAuthTokens();
    if (access_token) {
        config.headers.Authorization = `Bearer ${access_token}`;
    }

    // whom the page shows; the server refuses to act as anyone else
    const shown = getShownUser();
    if (shown !== undefined) {
        config.headers["X-Shown-User"] = shown;
    }

    // CSRF token for unsafe methods
    if (unsafeMethods.includes(config.method)) {
        config.headers["X-CSRFToken"] = getCsrfToken();
    }

    // Catalog lists share the tab context; Home supplies its own.
    if (isMovieEndpoint(config.url) && !config.headers.has("X-Pagination-Context")) {
        config.headers["X-Pagination-Context"] = getPaginationContextId();
    }

    return config;
});

// Response interceptor: handle 401, token refresh
apiClient.interceptors.response.use(
    (response) => response,
    async (error) => {
        if (error.response?.status === 401 && !originalRequest._retry) {
            // Token refresh logic...
        }
        return Promise.reject(error);
    }
);
```

Home’s section reads pass `homeSectionOptions`: no global server-error toast and a second pagination context,
so they never reset the catalog’s record. Its watchlist, activity and featured-film reads pass `homeReadOptions`, the
toast opt-out alone, and suggestion reads pass the same opt-out. Other reads show the global toast unless they pass
their own `shouldReportServerError`, and the interceptor gives the tab’s context only to the catalog’s list routes:
browse, now playing, upcoming and search.

**Key features:**

- Centralized auth header injection
- Automatic CSRF token attachment
- Token refresh with request queuing
- Pagination context for deduplication: catalog lists share the tab context; Home carries its own

### httpService Pattern

Paginated reads accept optional `ReadOptions` (`headers` and `shouldReportServerError`) alongside query parameters.
`fetchPaginatedMovies` carries those options through unchanged; the service still owns its abort controller. Home
and the ordered-list picker use them for their pagination contexts, independently of the catalog's lists. The picker
sends its own context from `getOrderedListPickerPaginationContextId` with `GET /movies/search`.

Generic HTTP service factory for RESTful resources.

**Structure:**

```typescript
class HttpService {
    endpoint: string;

    constructor(endpoint: string) {
        this.endpoint = endpoint;
    }

    get<T>(id: string | number) {
        const controller = new AbortController();
        const request = apiClient.get<T>(`${this.endpoint}/${id}`, {
            signal: controller.signal,
        });
        return { request, cancel: () => controller.abort() };
    }

    getPaginated<T>(params?: Record<string, unknown>, options?: ReadOptions) {
        // Paginated resource fetch with cancellation
    }

    create<T>(entity: T) { ... }
    update<T>(id, entity: T) { ... }
    remove(id) { ... }
}

const create = (endpoint: string) => new HttpService(endpoint);
export default create;
```

**Usage:**

```typescript
// Create service instances
const fetchBrowseMoviesService = create("/movies/browse");
const fetchMovieGenresService = create("/genres");

// Use for operations
const { request, cancel } = fetchBrowseMoviesService.getPaginated(params);
```

### Domain Services

Domain services compose httpService with domain-specific logic.

**Pattern:**

```typescript
// movieService.ts

// Service instances for endpoints
export const fetchBrowseMoviesService = create("/movies/browse");
export const fetchSearchMoviesService = create("/movies/search");

// Type-safe wrapper functions
export const browseMovies = (params?: MovieQueryParams) => {
    return fetchPaginatedMovies(fetchBrowseMoviesService, params);
};

export const getMovieDetail = (tmdb_id: string | number) => {
    return fetchSingleMovie(fetchMovieDetail(), tmdb_id);
};
```

**Characteristics:**

- Service instances per endpoint
- Type-safe wrapper functions with domain types
- Query parameter interfaces (MovieQueryParams)
- Convenience functions for common operations

### Reference Implementations (Frontend)

| Service                | File                                 | Purpose                                                   |
| ---------------------- | ------------------------------------ | --------------------------------------------------------- |
| apiClient              | `services/apiClient.ts`              | Axios instance with auth, CSRF, pagination interceptors   |
| httpService            | `services/httpService.ts`            | Generic HTTP service factory with CRUD operations         |
| movieService           | `services/movieService.ts`           | Movie domain: browse, search, detail, genres              |
| authService            | `services/authService.ts`            | Authentication: login, logout, register, verify           |
| userMovieDataService   | `services/userMovieDataService.ts`   | User movie data CRUD                                      |
| paginationContext      | `services/paginationContext.ts`      | Multi-tab pagination isolation                            |

---

## Key Files Reference

### Backend

| File                          | Location                                 | Purpose                            |
| ----------------------------- | ---------------------------------------- | ---------------------------------- |
| `movie_service.py`            | `backend/apps/movie/services/`           | Main movie operations (TMDB)       |
| `base_service.py`             | `backend/apps/movie/services/`           | Base class for TMDB services       |
| `still_aim_service.py`        | `backend/apps/movie/services/`           | Where each still's subject is      |
| `tmdb_image_client.py`        | `backend/apps/movie/services/`           | Limited downloads of TMDB's stills |
| `service_factory.py`          | `backend/apps/movie/services/`           | Factory functions for movie domain |
| `user_movie_data_service.py`  | `backend/apps/user_movie_data/services/` | User movie data CRUD               |
| `user_movie_entry_service.py` | `backend/apps/user_movie_data/services/` | Viewing and review history         |
| `list_order.py`               | `backend/apps/user_movie_data/services/` | List membership and rank updates   |
| `mark_memory.py`              | `backend/apps/user_movie_data/services/` | Two-minute mark reversal state     |
| `movie_enrichment_service.py` | `backend/apps/user_movie_data/services/` | Enrichment with user data          |
| `authentication_service.py`   | `backend/apps/authentication/services/`  | Auth operations                    |
| `demo_service.py`             | `backend/apps/demo/services/`            | Starting a demo account            |
| `sample_writer.py`            | `backend/apps/demo/services/`            | The films a demo starts with       |

### Frontend

| File                        | Location                   | Purpose                   |
| --------------------------- | -------------------------- | ------------------------- |
| `apiClient.ts`              | `frontend/src/services/`   | Axios with interceptors   |
| `httpService.ts`            | `frontend/src/services/`   | Generic HTTP factory      |
| `movieService.ts`           | `frontend/src/services/`   | Movie domain wrapper      |
| `authService.ts`            | `frontend/src/services/`   | Auth operations           |
| `userMovieDataService.ts`   | `frontend/src/services/`   | User movie data           |
| `paginationContext.ts`      | `frontend/src/services/`   | Multi-tab isolation       |

Ordered-list hooks in `frontend/src/hooks/movie/`:

- `useListMove.ts` queues a move with the film's writes and updates the list while the move is pending.
- `useOrderedListPickerItems.ts` reads the picker's films from the user's own films or catalog search.
- `useDragOrder.ts` handles pointer dragging in the desktop row and in Arrange.

Ordered-list components in `frontend/src/components/movie/library/`:

- `OrderedMovieListSection.tsx` composes the shared list controls and row.
- `OrderedMovieRow.tsx` displays the sideways list of film cards.
- `ArrangeMovieListDialog.tsx` displays the full list with numbers, drag handles and remove buttons.
- `OrderedListPicker.tsx` adds films to Next Up or Favorites.

---

## Related Documentation

- [Pagination Strategy](strategy-pagination.md) - Buffer mechanism, deduplication, cursor pagination
- [Authentication Strategy](strategy-authentication.md) - Auth patterns, JWT, OAuth flows
- [Testing Methodology](strategy-testing-methodology.md) - Testing services against the real database
- [Type Safety Strategy](strategy-type-safety.md) - Type annotations in services

---

## Version History

- **1.2** (2026-11-04): Name the domain exceptions' module and the handlers that map them
- **1.1** (2026-11-03): Domain exceptions in place of `HttpError`; tests use the real database, not mock
  repositories
- **1.0** (2025-12-19): Initial strategy document
