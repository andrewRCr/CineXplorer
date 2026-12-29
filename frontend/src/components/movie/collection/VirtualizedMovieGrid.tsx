import { virtualizedMoviesKey } from "@/lib/queries";
import { useEffect, useRef, useMemo, useState } from "react";
import { hashKey } from "@tanstack/react-query";
import { Text, Box, Spinner } from "@chakra-ui/react";
import {
  CardGrid,
  GridErrorState,
  GridEmptyState,
  GridSkeletonLoader,
  type CardGridRows,
} from "@/components/movie/collection/shared";
import { useInfiniteMovies } from "@/hooks/movie/useInfiniteMovies";
import { useMovieCollectionContext } from "@/hooks/movie/useMovieCollectionContext";
import { useInfiniteResultsText } from "@/hooks/movie/useResultsText";
import { useScrollPersistence } from "@/hooks/movie/useScrollPersistence";
import CatalogWindowTabs from "./CatalogWindowTabs";
import { GridHeader } from "./GridHeader";
import type { ShownFilms } from "./shownFilms";

// ============================================================================
// virtualization-specific constants
// ============================================================================

/** debounce delay for fetchNextPage calls (ms) */
const FETCH_DEBOUNCE = 150;

// ============================================================================
// VirtualizedMovieGrid component
// ============================================================================

/**
 * VirtualizedMovieGrid
 *
 * high-performance movie grid using window-level virtualization.
 * only renders visible rows, enabling smooth scrolling through large lists.
 *
 * features:
 * - window-level virtualization via @tanstack/react-virtual
 * - responsive column count based on container width
 * - scroll position persistence for back-navigation UX
 * - automatic loading when scrolling near bottom (infinite scroll)
 * - skeleton loading state for initial load
 * - error handling with retry capability
 * - empty state for no results.
 */
const VirtualizedMovieGrid = () => {
  const {
    source,
    query,
    finalFetcher,
    browseParams,
    title,
    renderPageHeader,
    reportShown,
  } = useMovieCollectionContext({});

  // build stable query key from actual filter values
  const queryKey = useMemo(
    () => virtualizedMoviesKey(source, query, browseParams),
    [source, query, browseParams],
  );
  const list = useMemo(() => hashKey(queryKey), [queryKey]);

  const {
    movies,
    totalResults,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    isError,
    isSuccess,
    refetch,
  } = useInfiniteMovies({
    queryKey,
    fetcher: ({ pageParam }) => {
      if (!finalFetcher) {
        return Promise.resolve({
          page: 1,
          results: [],
          total_pages: 0,
          total_results: 0,
        });
      }
      return finalFetcher(1, pageParam).request.then((res) => res.data);
    },
  });

  const [rows, setRows] = useState<CardGridRows | null>(null);
  const hasMovies = movies.length > 0;
  const rowCount = rows?.rowCount ?? 0;
  const lastRowIndex = rows?.lastRowIndex ?? 0;

  // --------------------------------------------------------------------------
  // scroll position persistence
  // --------------------------------------------------------------------------

  const { initialOffset } = useScrollPersistence({
    source: source ?? "discover",
    browseParams: browseParams ?? {},
    query,
    isLoading,
    hasContent: hasMovies && rowCount > 0,
    isError: isError && !hasMovies,
    loadedCount: movies.length,
    // a refused page ends a pending return without resetting the current position
    hasMore: hasNextPage && !isError,
  });

  // --------------------------------------------------------------------------
  // infinite scroll (near-bottom detection)
  // --------------------------------------------------------------------------

  const fetchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // detect when scrolled near bottom and trigger fetch
  useEffect(() => {
    if (!hasNextPage || isFetching || isFetchingNextPage || isError) return;
    if (rowCount === 0) return;

    // check if we're near the bottom (within last 2 rows)
    const nearBottom = lastRowIndex >= rowCount - 2;

    if (nearBottom) {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
      fetchTimeoutRef.current = setTimeout(() => {
        void fetchNextPage();
      }, FETCH_DEBOUNCE);
    }

    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, [
    lastRowIndex,
    rowCount,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    isError,
    fetchNextPage,
  ]);

  // --------------------------------------------------------------------------
  // derived state
  // --------------------------------------------------------------------------

  const state: ShownFilms["state"] = hasMovies
    ? "films"
    : isError
      ? "failed"
      : isSuccess
        ? "empty"
        : "loading";
  const total = hasMovies ? totalResults : undefined;
  const [retriesByList, setRetriesByList] = useState<Record<string, number>>(
    {},
  );
  const retries = retriesByList[list] ?? 0;
  useEffect(() => {
    reportShown?.({ state, total, list, retries });
  }, [reportShown, state, total, list, retries]);
  useEffect(() => () => reportShown?.(undefined), [reportShown]);

  const resultText = useInfiniteResultsText(totalResults, isLoading);
  const showHeader = hasMovies || isLoading;
  const errorState = isError && (
    <GridErrorState
      onRetry={() => {
        if (isFetching) return;
        const retry = isFetchNextPageError ? fetchNextPage() : refetch();
        if (!hasMovies && reportShown) {
          void retry.then(() =>
            setRetriesByList((previous) => ({
              ...previous,
              [list]: (previous[list] ?? 0) + 1,
            })),
          );
        }
      }}
    />
  );

  // normalize title to string (can be string or {main, secondary} object from routeConfigHelper)
  const normalizedTitle = useMemo(() => {
    if (!title) return undefined;
    if (typeof title === "string") return title;
    // object with main/secondary - combine them
    const titleObj = title;
    return titleObj.secondary
      ? `${titleObj.main}${titleObj.secondary}`
      : titleObj.main;
  }, [title]);

  // --------------------------------------------------------------------------
  // render
  // --------------------------------------------------------------------------

  return (
    <Box minH={isLoading ? "100svh" : undefined}>
      {/* grid header - includes title when PageHeader is not rendered */}
      <GridHeader
        title={!renderPageHeader ? normalizedTitle : undefined}
        resultText={resultText}
        visible={showHeader}
      >
        <CatalogWindowTabs />
      </GridHeader>

      {/* error state */}
      {!hasMovies && errorState}

      {/* empty state */}
      {state === "empty" && <GridEmptyState searchedFor={query} />}

      <CardGrid
        movies={movies}
        source={source}
        query={query}
        loading={isLoading ? <GridSkeletonLoader /> : undefined}
        initialOffset={initialOffset}
        onRowsChange={setRows}
      />

      {hasMovies && errorState}

      {/* loading more indicator */}
      <Box h="20px" mt={4} textAlign="center">
        {isFetchingNextPage && (
          <Box
            display="flex"
            justifyContent="center"
            alignItems="center"
            gap={2}
            data-testid="loading-more"
          >
            <Spinner size="sm" color="on-muted" />
            <Text fontSize="sm" color="on-muted">
              Loading more...
            </Text>
          </Box>
        )}

        {!hasNextPage && state === "films" && !isError && (
          <Text fontSize="sm" color="on-muted">
            No more results
          </Text>
        )}
      </Box>
    </Box>
  );
};

export default VirtualizedMovieGrid;
