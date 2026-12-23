# Pagination Strategy

**Version:** 1.1 | **Updated:** 2025-12-16 | **Status:** Active

## Purpose

Authoritative reference for CineXplorer's pagination architecture. Covers the buffer mechanism,
deduplication tracking, TMDB cursors, database page numbers, and frontend integration. Use when debugging
pagination issues, extending pagination features, or onboarding to the codebase.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Database-Served Lists](#database-served-lists)
3. [Buffer Mechanism](#buffer-mechanism)
4. [Deduplication Tracker](#deduplication-tracker)
5. [Cursor-Based Pagination](#cursor-based-pagination)
6. [Frontend Integration](#frontend-integration)
7. [Virtualization](#virtualization)
8. [Scroll Restoration](#scroll-restoration)
9. [Content Pool Depletion](#content-pool-depletion)
10. [Key Files Reference](#key-files-reference)

---

## Architecture Overview

### The Problem

TMDB returns 20 results per page. After our data quality filters (completeness, vote count, etc.),
some pages may have fewer than 20 "good" movies. Without compensation, users would see inconsistent
page sizes (20, then 15, then 18, etc.).

### The Solution

A **buffer mechanism** fetches additional TMDB pages to top a short page up to at least 20 results. It returns every
unique movie it read, since the next cursor starts after the last page read.
A **deduplication tracker** prevents the same movie from appearing twice across pagination requests.

```
Frontend Request: /browse?certification=R&tmdb_page_start=7
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│ Backend: fetch_with_filters_and_buffer()                    │
├─────────────────────────────────────────────────────────────┤
│ 1. Fetch TMDB page 7                    → 20 raw movies     │
│ 2. Apply data quality filters           → 14 good movies    │
│ 3. Check dedup (Redis)                  → 14 unique movies  │
│ 4. Need 6 more → Buffer pages 8, 9      → +8 good movies    │
│ 5. Return all 22 movies + next cursor   → tmdb_page_start=10│
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
Frontend: Store next cursor, display the 22 movies
```

---

## Database-Served Lists

Use page numbers through `paginate_queryset` for database QuerySets. History's mixed timeline uses a parameterized
PostgreSQL selection: one count, one ordered union page and one batched sample read for the page's change groups.
It constructs the same pagination metadata directly, since its selection is not a QuerySet. Validate page between 1 and
1,000,000 and page_size between 1 and 100 (default 20) in the query schema; invalid values answer 422 rather than
being clamped. A page past the end returns an empty result list with valid counts.

Film lists use `MovieListResponseSchema`, with next_tmdb_page_start set to null because they have no TMDB cursor.
Other database-served lists, such as the cross-film list of dated entries and the private History timeline, use
`PaginatedResponse[T]`, which has no
cursor field. In both envelopes, page, total_pages and total_results describe the page and collection, and a further
page exists while page is below total_pages.

Every ordering ends on a unique key in the requested direction, with nulls last in both directions, so unchanged
lists have deterministic, non-overlapping pages. The Library's two fixed orders are the exceptions: `sort=place` (a
ranked list's own order) and `sort=queue` (Next Up by place, then the rest of the watchlist newest first) ignore
`direction` and end on ascending movie ID. After a save or DELETE, clients refetch their loaded pages because
writes can shift page boundaries. Fetch related card rows with the page in one query; the count is a second query,
independent of collection size. The Library never calls TMDB to read a page.

---

## Buffer Mechanism

### How It Works

Located in `paginated.py:apply_buffer_if_needed()`.

```python
# Simplified logic
def apply_buffer_if_needed(filtered_movies, fetch_next_page_func, dedup_tracker, ...):
    # Start with movies that passed data quality filters
    combined_movies = deduplicate_against_session(filtered_movies)

    # If we have 20+, no buffering needed
    if len(combined_movies) >= 20:
        return combined_movies, pages_consumed=1

    # Buffer: fetch additional pages until we have at least 20 or hit limit
    pages_fetched = 0
    max_buffer_pages = 5

    while len(combined_movies) < 20 and pages_fetched < max_buffer_pages:
        next_page_movies = fetch_next_page_func(next_page)
        filtered_buffer = apply_data_quality_filters(next_page_movies)
        deduplicated_buffer = deduplicate_against_seen(filtered_buffer)
        combined_movies.extend(deduplicated_buffer)
        pages_fetched += 1

    # Every unique movie read: the next cursor skips the pages read, so none may be held back
    return combined_movies, pages_consumed=(1 + pages_fetched)
```

### Configuration

| Parameter          | Value | Rationale                              |
|--------------------|-------|----------------------------------------|
| `max_buffer_pages` | 5     | Balances API calls vs page consistency |
| Top-up target      | 20    | Matches TMDB's default, good UX        |

A topped-up response holds up to 39 movies: fewer than 20 from the first page, plus the whole of the page that took it
past 20. It holds fewer than 20 only when the buffer limit or the last TMDB page stops it first.

### When Buffer Activates

Buffer only activates when initial results < 20 after filtering. For most queries (R-rated,
popular genres), buffer rarely activates. For restrictive filters (NC-17, niche combos),
buffer activates frequently.

---

## Deduplication Tracker

### Purpose

Prevents the same movie from appearing twice across pagination requests within a session.
Without this, TMDB API instability or filter edge cases could show duplicates.

### Implementation

Located in `deduplication_tracker.py`.

```python
class DeduplicationTracker:
    def __init__(self, session_id: str, context_id: str = ""):
        self.session_id = session_id
        self.context_id = context_id
        self.redis = get_redis_connection()

    def _generate_key(self, params) -> str:
        # Unique key per session + tab + filter combination
        params_hash = hashlib.md5(str(sorted(params.items()))).hexdigest()[:8]
        return f"dedup:{self.session_id}:{self.context_id}:{params_hash}"

    def add_returned_ids(self, params, movie_ids: list[int]):
        key = self._generate_key(params)
        self.redis.sadd(key, *movie_ids)
        self.redis.expire(key, 3600)  # 1 hour TTL

    def get_returned_ids(self, params) -> set[int]:
        key = self._generate_key(params)
        return {int(id) for id in self.redis.smembers(key)}

    def clear_session(self, params):
        key = self._generate_key(params)
        self.redis.delete(key)
```

### Key Components

| Component     | Source                        | Purpose                                  |
|---------------|-------------------------------|------------------------------------------|
| `session_id`  | Django session                | Identifies user session                  |
| `context_id`  | `X-Pagination-Context` header | Multi-tab isolation                      |
| `params_hash` | MD5 of filter params          | Different filters = different dedup sets |
| TTL           | 1 hour                        | Auto-cleanup of stale sessions           |

### Session Lifecycle

```
Fresh page load (page=1, no cursor)
    → clear_session() called
    → Redis set deleted
    → Clean start

Pagination continues (tmdb_page_start=N)
    → get_returned_ids() → set of previously shown IDs
    → New results filtered against this set
    → add_returned_ids() → track newly shown IDs

After 1 hour idle
    → Redis TTL expires
    → Set auto-deleted
```

### Multi-Tab Isolation

Each browser tab generates a unique `context_id` via `crypto.randomUUID()` on page load.
This prevents Tab A's pagination from affecting Tab B's results.

```typescript
// frontend/src/services/paginationContext.ts
const paginationContextId = crypto.randomUUID();
export function getPaginationContextId(): string {
    return paginationContextId;
}
```

The catalog's movie lists share the tab context. Home's section requests generate a separate UUID once per page load
(`getHomePaginationContextId`), since Home's first-page reads must not clear the catalog's returned-ID record.

The ordered-list picker sends its own context from `getOrderedListPickerPaginationContextId` with
`GET /movies/search` to keep its searches independent of the catalog's.

The interceptor preserves an explicit `X-Pagination-Context` and adds the tab's context only when none is supplied:

```typescript
// frontend/src/services/apiClient.ts
if (!config.headers.has("X-Pagination-Context")) {
    config.headers["X-Pagination-Context"] = getPaginationContextId();
}
```

---

## Cursor-Based Pagination

### The Cursor: `next_tmdb_page_start`

Instead of traditional page numbers, we use a TMDB page cursor. This accounts for buffer
consumption - if we consumed TMDB pages 7-9 to fill one display page, the next request
should start at page 10.

### Calculation

```python
# In fetch_with_filters_and_buffer()
effective_page = tmdb_page_start if tmdb_page_start else page
pages_consumed = 1 + buffer_pages_fetched

calculated_next_page = effective_page + pages_consumed

# Return null to signal end-of-results
if calculated_next_page > tmdb_response.total_pages or len(final_movies) == 0:
    next_tmdb_page_start = None
else:
    next_tmdb_page_start = calculated_next_page
```

### End-of-Results Signal

`next_tmdb_page_start = null` signals exhaustion only for a TMDB-backed list, triggering `hasNextPage = false`
in TanStack Query. Database-served film lists keep `MovieListResponseSchema` with that field null; other
database-served lists, such as dated entries across films, use `PaginatedResponse[T]` without a TMDB cursor. Both
use page against total_pages to signal whether another page exists.

Conditions for end-of-results:

1. Calculated next page exceeds TMDB's `total_pages`
2. Zero movies returned (buffer exhausted with no unique movies)

---

## Frontend Integration

**Primary implementation:** `VirtualizedMovieGrid` (virtualized infinite scroll)
**Reference implementation:** `SequentialMovieGrid` (button-based sequential pagination)

### useInfiniteMovies Hook

Located in `frontend/src/hooks/movie/useInfiniteMovies.ts`.

```typescript
export function useInfiniteMovies({ queryKey, fetcher }) {
    return useInfiniteQuery({
        queryKey,
        queryFn: ({ pageParam }) => fetcher({ pageParam }),

        // Initial page has no cursor
        initialPageParam: undefined,

        // Extract cursor for next request
        getNextPageParam: (lastPage) => lastPage.next_tmdb_page_start ?? undefined,

        // Flatten pages into single movie array
        select: (data) => ({
            movies: data.pages.flatMap(page => page.results),
            totalResults: data.pages[0]?.total_results ?? 0,
        }),
    });
}
```

### hasNextPage Logic

TanStack Query automatically sets `hasNextPage` based on `getNextPageParam`:

- Returns `undefined` → `hasNextPage = false`
- Returns number → `hasNextPage = true`

### Infinite Scroll Pattern

`CardGrid` reports the last row it draws, and VirtualizedMovieGrid fetches the next page once that is one of the last
two:

```typescript
useEffect(() => {
    if (!hasNextPage || isFetching || isFetchingNextPage || isError || rowCount === 0) return;
    if (lastRowIndex < rowCount - 2) return;

    const timer = setTimeout(() => void fetchNextPage(), FETCH_DEBOUNCE);
    return () => clearTimeout(timer);
}, [lastRowIndex, rowCount, hasNextPage, isFetching, isFetchingNextPage, isError, fetchNextPage]);
```

---

## Virtualization

### Why Virtualization

Movie grids can contain hundreds or thousands of items. Without virtualization:

- DOM contains all movie cards (1000+ elements)
- Memory usage grows linearly with results
- Scroll performance degrades significantly

With virtualization, only visible rows are rendered (those in the window, and one more above and below).

### Implementation

**Shared part:** `CardGrid` using `@tanstack/react-virtual`. `VirtualizedMovieGrid` draws Explore's and Search's rows
through it and adds the paging; a person's page gives it all of their films at once.

```typescript
// Window-based virtualizer (scrolls with page, not internal container)
const virtualizer = useWindowVirtualizer({
    count: Math.ceil(movies.length / columns),
    estimateSize: () => rowHeight,  // computed, never measured
    gap: ROW_GAP,
    scrollMargin,  // the grid's distance from the top of the page
});

// Only render visible rows. A row's start counts from the top of the page, and its box from the top of the grid
{virtualizer.getVirtualItems().map((virtualRow) => (
    <GridRow key={virtualRow.key} style={{ transform: `translateY(${virtualRow.start - scrollMargin}px)` }}>
        {/* Render movies for this row */}
    </GridRow>
))}
```

### Configuration

| Parameter      | Value                                            | Rationale                                             |
|----------------|--------------------------------------------------|-------------------------------------------------------|
| `estimateSize` | The poster, `CARD_TEXT_HEIGHT` and any line      | Rows are never measured, so they never shift          |
|                | under the card (`underCard`)                     |                                                       |
| `gap`          | `ROW_GAP`                                        | The space between rows                                |
| `scrollMargin` | Measured again when the page changes height      | Something opening above the grid moves it             |
| `overscan`     | The library's default, 1                         | A row on each side is ready before it scrolls in      |

The virtualizer keeps the row heights it had, even when the number of rows stays the same, so `CardGrid` tells it to
measure again whenever its row height changes.

### When to Use

- **VirtualizedMovieGrid**: Browse, search, any large result set that loads by the page (primary implementation)
- **CardGrid**: A large set that arrives whole, such as a person's films
- **SequentialMovieGrid**: Reference only (button-based sequential pagination)

---

## Scroll Restoration

### The Problem

When users navigate: Browse → Movie Detail → Back, they expect to return to their scroll position
with all previously loaded movies intact.

### Solution

Three-layer approach:

1. **TanStack Query cache** - Retains all loaded pages in memory
2. **sessionStorage persistence** - Stores scroll position keyed by filter params
3. **Virtualizer initialOffset** - Restores exact scroll position on mount

### Implementation

```typescript
// Save position before navigation
const saveScrollPosition = (filterKey: string) => {
    sessionStorage.setItem(`scroll:${filterKey}`, String(window.scrollY));
};

// Restore on mount
const restoreScrollPosition = (filterKey: string): number => {
    const saved = sessionStorage.getItem(`scroll:${filterKey}`);
    return saved ? parseInt(saved, 10) : 0;
};

// Apply to virtualizer
const virtualizer = useWindowVirtualizer({
    // ... other config
    initialOffset: restoreScrollPosition(filterKey),
});
```

### Key Behaviors

| Scenario           | Expected Behavior                              |
|--------------------|------------------------------------------------|
| Back from detail   | Exact scroll position restored, all data intact|
| Filter change      | Scroll resets to top (new query)               |
| Tab refresh        | Position lost (sessionStorage per-tab)         |
| App-level setting  | `history.scrollRestoration = 'manual'`         |

### App-Level Configuration

```typescript
// main.tsx - Disable browser's native scroll restoration
if (typeof window !== 'undefined') {
    history.scrollRestoration = 'manual';
}
```

This prevents the browser from attempting scroll restoration before our data loads.

---

## Content Pool Depletion

### Definition

When the total available content (after TMDB filters + data quality filters) is smaller
than users might expect, pagination naturally ends earlier. **This is correct behavior,
not a bug.**

### Example: NC-17 Certification

| Stage                        | Count   | Notes                                 |
|------------------------------|---------|---------------------------------------|
| TMDB total (worldwide NC-17) | 208,984 | Without `certification_country`       |
| TMDB total (US NC-17 only)   | 353     | With `certification_country=US`       |
| After data quality filters   | ~231    | ~35% filtered (missing posters, etc.) |
| Display pages                | ~12     | All valid content shown               |

### Why It's Not a Bug

The system correctly:

1. Fetches all available TMDB pages
2. Applies data quality filters consistently
3. Returns `next_tmdb_page_start = null` when exhausted
4. Frontend shows "No more results"

### Affected Scenarios

Small pools are expected for:

- NC-17 certification (~350 US movies total)
- Restrictive filter combinations (G + Documentary: ~340)
- Very old release years (1920s: ~2000)
- Niche language + certification combos

---

## Key Files Reference

| File                        | Location                                           | Purpose                                    |
|-----------------------------|----------------------------------------------------|--------------------------------------------|
| `paginated.py`              | `backend/apps/movie/services/pipelines/`           | Buffer mechanism, cursor calculation       |
| `deduplication_tracker.py`  | `backend/apps/movie/services/`                     | Redis-based session tracking               |
| `useInfiniteMovies.ts`      | `frontend/src/hooks/movie/`                        | TanStack Query infinite scroll             |
| `CardGrid.tsx`              | `frontend/src/components/movie/collection/shared/` | Draws only the rows near the window        |
| `VirtualizedMovieGrid.tsx`  | `frontend/src/components/movie/collection/`        | Primary grid - virtualized infinite scroll |
| `SequentialMovieGrid.tsx`   | `frontend/src/components/movie/collection/`        | Reference - button-based pagination        |
| `scrollPersistence.ts`      | `frontend/src/components/movie/collection/shared/` | sessionStorage scroll position helpers     |
| `gridConstants.ts`          | `frontend/src/components/movie/collection/shared/` | Shared grid configuration (row height, etc)|
| `paginationContext.ts`      | `frontend/src/services/`                           | Tab, Home and picker context IDs           |
| `apiClient.ts`              | `frontend/src/services/`                           | X-Pagination-Context header                |

---

## Version History

- **1.1** (2025-12-16): Added Virtualization and Scroll Restoration sections, updated file references
- **1.0** (2025-12-15): Initial strategy document
