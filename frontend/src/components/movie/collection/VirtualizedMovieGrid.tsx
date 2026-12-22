import { virtualizedMoviesKey } from "@/lib/queries";
import { useEffect, useLayoutEffect, useRef, useMemo, useState } from "react";
import { Text, Box, Spinner } from "@chakra-ui/react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import MovieCard from "@/components/movie/MovieCard";
import { cardLayout } from "@/components/movie/cardLayout";
import { useMeasuredWidth } from "@/components/movie/collection/shared/useMeasuredWidth";
import CatalogWindowTabs from "./CatalogWindowTabs";
import { GridHeader } from "./GridHeader";
import {
  CARD_TEXT_HEIGHT,
  GAP,
  ROW_GAP,
  GridErrorState,
  GridEmptyState,
  GridSkeletonLoader,
} from "./shared";
import { useInfiniteMovies } from "@/hooks/movie/useInfiniteMovies";
import { useMovieCollectionContext } from "@/hooks/movie/useMovieCollectionContext";
import { useInfiniteResultsText } from "@/hooks/movie/useResultsText";
import { useScrollPersistence } from "@/hooks/movie/useScrollPersistence";
import { type MovieListItem } from "@/types/movie";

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
  const { source, query, finalFetcher, browseParams, title, renderPageHeader } =
    useMovieCollectionContext({});

  // build stable query key from actual filter values
  const queryKey = useMemo(
    () => virtualizedMoviesKey(source, query, browseParams),
    [source, query, browseParams],
  );

  const {
    movies,
    totalResults,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    error,
    isError,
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

  // --------------------------------------------------------------------------
  // responsive card layout
  // --------------------------------------------------------------------------

  const { ref: containerRef, width: containerWidth } =
    useMeasuredWidth<HTMLDivElement>();

  // the grid's distance from the top of the page, so each row mounts while any of it shows
  const rootRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const grid = containerRef.current;
    if (!root || !grid) return;
    const measure = () =>
      setScrollMargin(grid.getBoundingClientRect().top + window.scrollY);
    measure();
    // the heading above the grid can change height while the grid keeps its size
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    // content above the grid can move it without resizing it, as the filter bar's room does
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [containerRef]);

  // --------------------------------------------------------------------------
  // row calculation
  // --------------------------------------------------------------------------

  const { count: columnCount, cardWidth } = cardLayout(
    containerWidth ?? 0,
    "grid",
  );
  const hasMovies = movies.length > 0;
  const rowCount =
    containerWidth === null ? 0 : Math.ceil(movies.length / columnCount);

  // --------------------------------------------------------------------------
  // scroll position persistence
  // --------------------------------------------------------------------------

  const { initialOffset } = useScrollPersistence({
    source: source ?? "discover",
    browseParams: browseParams ?? {},
    query,
    isLoading: isLoading || containerWidth === null,
    hasContent: rowCount > 0,
    isError: isError && !hasMovies,
    loadedCount: movies.length,
    // a refused page ends a pending return without resetting the current position
    hasMore: hasNextPage && !isError,
  });

  // --------------------------------------------------------------------------
  // window virtualizer
  // --------------------------------------------------------------------------

  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => cardWidth * 1.5 + CARD_TEXT_HEIGHT,
    gap: ROW_GAP,
    initialOffset,
    scrollMargin,
  });

  // width can change the row height even when the row count stays the same
  useLayoutEffect(() => {
    virtualizer.measure();
  }, [containerWidth, virtualizer]);

  const virtualItems = virtualizer.getVirtualItems();

  // --------------------------------------------------------------------------
  // infinite scroll (near-bottom detection)
  // --------------------------------------------------------------------------

  const fetchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // detect when scrolled near bottom and trigger fetch
  useEffect(() => {
    if (!hasNextPage || isFetching || isFetchingNextPage || isError) return;
    if (rowCount === 0) return;

    // check if we're near the bottom (within last 2 rows)
    const lastVisibleIndex = virtualItems[virtualItems.length - 1]?.index ?? 0;
    const nearBottom = lastVisibleIndex >= rowCount - 2;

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
    virtualItems,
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

  const isEmpty = !isLoading && !hasMovies;
  const resultText = useInfiniteResultsText(totalResults, isLoading);
  const showHeader = hasMovies || isLoading;
  const errorState = isError && (
    <GridErrorState
      error={error}
      onRetry={() => {
        if (isFetching) return;
        if (isFetchNextPageError) void fetchNextPage();
        else void refetch();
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
    <Box ref={rootRef}>
      {/* grid header - includes title when PageHeader is not rendered */}
      <GridHeader
        title={!renderPageHeader ? normalizedTitle : undefined}
        resultText={resultText}
        isLoading={isLoading}
        visible={showHeader}
      >
        <CatalogWindowTabs />
      </GridHeader>

      {/* error state */}
      {!hasMovies && errorState}

      {/* empty state */}
      {isEmpty && !isError && <GridEmptyState />}

      {/* grid container - always mounted for ResizeObserver stability */}
      <Box ref={containerRef}>
        {/* loading skeletons (initial load) */}
        {isLoading && <GridSkeletonLoader />}

        {/* virtualized movie grid */}
        {!isLoading && hasMovies && (
          <>
            {/* virtualizer container - height matches total content */}
            <Box
              position="relative"
              width="100%"
              height={`${virtualizer.getTotalSize()}px`}
            >
              {/* render only visible rows */}
              {virtualItems.map((virtualRow) => {
                const rowStartIndex = virtualRow.index * columnCount;
                const rowMovies = movies.slice(
                  rowStartIndex,
                  rowStartIndex + columnCount,
                );

                return (
                  <Box
                    key={virtualRow.index}
                    position="absolute"
                    top={0}
                    left={0}
                    width="100%"
                    transform={`translateY(${virtualRow.start - scrollMargin}px)`}
                    display="grid"
                    gridTemplateColumns={`repeat(${columnCount}, ${cardWidth}px)`}
                    columnGap={`${GAP}px`}
                    justifyContent="start"
                  >
                    {rowMovies.map((movie: MovieListItem) => (
                      <MovieCard
                        key={movie.tmdb_id}
                        movie={movie}
                        source={source}
                        query={query}
                      />
                    ))}
                  </Box>
                );
              })}
            </Box>
          </>
        )}
      </Box>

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

        {!hasNextPage && !isLoading && !isEmpty && !isError && (
          <Text fontSize="sm" color="on-muted">
            No more results
          </Text>
        )}
      </Box>
    </Box>
  );
};

export default VirtualizedMovieGrid;
