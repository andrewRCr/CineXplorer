import { virtualizedMoviesKey } from "@/lib/queries";
import { useEffect, useRef, useMemo, useState } from "react";
import { Text, Box, Spinner } from "@chakra-ui/react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import MovieCard from "../MovieCard";
import MovieCardContainer from "../MovieCardContainer";
import CatalogWindowTabs from "./CatalogWindowTabs";
import { GridHeader } from "./GridHeader";
import {
  CARD_WIDTH,
  CARD_TEXT_HEIGHT,
  GAP,
  calculateColumnCount,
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

/** poster plus fixed text block; the virtualizer accounts for GAP separately */
const ROW_HEIGHT = CARD_WIDTH * 1.5 + CARD_TEXT_HEIGHT;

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
  // responsive column count
  // --------------------------------------------------------------------------

  const containerRef = useRef<HTMLDivElement>(null);
  const [columnCount, setColumnCount] = useState(4);

  // calculate column count on resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateColumnCount = () => {
      const width = container.offsetWidth;
      setColumnCount(calculateColumnCount(width));
    };

    // initial calculation
    updateColumnCount();

    // ResizeObserver for responsive updates
    const resizeObserver = new ResizeObserver(updateColumnCount);
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, []);

  // --------------------------------------------------------------------------
  // row calculation
  // --------------------------------------------------------------------------

  const rowCount = useMemo(() => {
    if (movies.length === 0) return 0;
    return Math.ceil(movies.length / columnCount);
  }, [movies.length, columnCount]);

  // --------------------------------------------------------------------------
  // scroll position persistence
  // --------------------------------------------------------------------------

  const { initialOffset } = useScrollPersistence({
    source: source ?? "discover",
    browseParams: browseParams ?? {},
    query,
    isLoading,
    hasContent: movies.length > 0,
    isError,
    loadedCount: movies.length,
    hasMore: hasNextPage,
  });

  // --------------------------------------------------------------------------
  // window virtualizer
  // --------------------------------------------------------------------------

  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => ROW_HEIGHT,
    gap: GAP,
    initialOffset,
  });

  const virtualItems = virtualizer.getVirtualItems();

  // --------------------------------------------------------------------------
  // infinite scroll (near-bottom detection)
  // --------------------------------------------------------------------------

  const fetchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // detect when scrolled near bottom and trigger fetch
  useEffect(() => {
    if (!hasNextPage || isFetching || isFetchingNextPage) return;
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
    fetchNextPage,
  ]);

  // --------------------------------------------------------------------------
  // derived state
  // --------------------------------------------------------------------------

  const isEmpty = !isLoading && movies.length === 0;
  const resultText = useInfiniteResultsText(totalResults, isLoading);
  const showHeader = movies.length > 0 || isLoading;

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
    <Box>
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
      {isError && (
        <GridErrorState error={error} onRetry={() => void refetch()} />
      )}

      {/* empty state */}
      {isEmpty && !isError && <GridEmptyState />}

      {/* grid container - always mounted for ResizeObserver stability */}
      <Box ref={containerRef}>
        {/* loading skeletons (initial load) */}
        {isLoading && <GridSkeletonLoader />}

        {/* virtualized movie grid */}
        {!isLoading && movies.length > 0 && (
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
                    transform={`translateY(${virtualRow.start}px)`}
                    display="grid"
                    gridTemplateColumns={`repeat(auto-fit, ${CARD_WIDTH}px)`}
                    gap={`${GAP}px`}
                    justifyContent="center"
                  >
                    {rowMovies.map((movie: MovieListItem) => (
                      <MovieCardContainer
                        key={movie.tmdb_id}
                        data-testid="movie-card-container"
                      >
                        <MovieCard
                          movie={movie}
                          source={source}
                          query={query}
                        />
                      </MovieCardContainer>
                    ))}
                  </Box>
                );
              })}
            </Box>
          </>
        )}
      </Box>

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

        {!hasNextPage && !isLoading && !isEmpty && (
          <Text fontSize="sm" color="on-muted">
            No more results
          </Text>
        )}
      </Box>
    </Box>
  );
};

export default VirtualizedMovieGrid;
