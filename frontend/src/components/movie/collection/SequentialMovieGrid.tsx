import { infiniteMoviesKey } from "@/lib/queries";
import { useState, useCallback, useMemo } from "react";
import { Box } from "@chakra-ui/react";
import MovieCard from "@/components/movie/MovieCard";
import { cardLayout } from "@/components/movie/cardLayout";
import { useMeasuredWidth } from "@/components/movie/collection/shared/useMeasuredWidth";
import { GridHeader } from "./GridHeader";
import { ResultsFooterBar } from "./ResultsFooterBar";
import {
  GAP,
  ROW_GAP,
  GridErrorState,
  GridEmptyState,
  GridSkeletonLoader,
} from "./shared";
import { useInfiniteMovies } from "@/hooks/movie/useInfiniteMovies";
import { useMovieCollectionContext } from "@/hooks/movie/useMovieCollectionContext";
import { SequentialPaginationCtrl } from "./SequentialPaginationCtrl";
import { useSequentialResultsText } from "@/hooks/movie/useResultsText";
import { type MovieListItem } from "@/types/movie";

/**
 * SequentialMovieGrid
 *
 * reference implementation used by the development-only /browse/sequential route.
 * retained as an alternative pagination approach.
 *
 * displays movies in a grid with sequential (prev/next) pagination.
 * uses the same useInfiniteMovies hook as VirtualizedMovieGrid but displays
 * discrete pages rather than accumulating all results.
 *
 * key difference from VirtualizedMovieGrid:
 * - shows one "page" of results at a time (pages[currentPageIndex])
 * - uses SequentialPaginationCtrl for navigation
 * - "Next" prefetches via fetchNextPage() if needed, then advances index
 * - "Prev" simply decrements index (data already cached by TanStack Query).
 */
const SequentialMovieGrid = () => {
  const { source, query, finalFetcher, browseParams } =
    useMovieCollectionContext({});
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const { ref: containerRef, width: containerWidth } =
    useMeasuredWidth<HTMLDivElement>();
  const { count, cardWidth } = cardLayout(containerWidth ?? 0, "grid");

  // build stable query key (same as VirtualizedMovieGrid for cache sharing)
  const queryKey = infiniteMoviesKey(source, query, browseParams);

  const {
    pages,
    pageCount,
    totalResults,
    fetchNextPage,
    hasNextPage,
    isLoading,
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

  // get current page's movies (discrete, not accumulated)
  const currentPageMovies = pages[currentPageIndex]?.results ?? [];

  // navigation handlers
  const handlePrev = useCallback(() => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex((idx) => idx - 1);
    }
  }, [currentPageIndex]);

  const handleNext = useCallback(async () => {
    const nextIndex = currentPageIndex + 1;

    // if we need to fetch the next page first
    if (nextIndex >= pageCount && hasNextPage) {
      await fetchNextPage();
    }

    // advance to next page (whether it was cached or just fetched)
    if (nextIndex < pageCount || hasNextPage) {
      setCurrentPageIndex(nextIndex);
    }
  }, [currentPageIndex, pageCount, hasNextPage, fetchNextPage]);

  // determine navigation state
  const hasPrev = currentPageIndex > 0;
  // can go next if there are more cached pages OR more pages to fetch
  const hasNext = currentPageIndex < pageCount - 1 || hasNextPage;

  // empty state check
  const isEmpty = !isLoading && currentPageMovies.length === 0;

  // pages vary in size, so count the results on the pages before this one
  const resultsBefore = pages
    .slice(0, currentPageIndex)
    .reduce((count, page) => count + (page.results?.length ?? 0), 0);

  // generate results text for header
  const resultText = useSequentialResultsText(
    resultsBefore,
    currentPageMovies.length,
    totalResults,
    isLoading,
  );
  const showHeaderFooter =
    (currentPageMovies.length > 0 || isLoading) && !isEmpty;

  // memoized pagination controls (same for header and footer)
  const paginationControls = useMemo(
    () => (
      <SequentialPaginationCtrl
        hasPrev={hasPrev}
        hasNext={hasNext}
        onPrev={handlePrev}
        onNext={() => void handleNext()}
        isLoading={isFetchingNextPage}
      />
    ),
    [hasPrev, hasNext, handlePrev, handleNext, isFetchingNextPage],
  );

  return (
    <Box ref={containerRef}>
      {/* grid header with pagination */}
      <GridHeader
        resultText={resultText}
        paginationControls={paginationControls}
        isLoading={isLoading}
        visible={showHeaderFooter}
      />

      {/* error state */}
      {isError && (
        <GridErrorState error={error} onRetry={() => void refetch()} />
      )}

      {/* empty state */}
      {isEmpty && !isError && <GridEmptyState />}

      {/* loading skeletons (initial load or page transition) */}
      {(isLoading || (isFetchingNextPage && currentPageIndex >= pageCount)) && (
        <GridSkeletonLoader />
      )}

      {/* movie grid */}
      {!isLoading &&
        !(isFetchingNextPage && currentPageIndex >= pageCount) &&
        currentPageMovies.length > 0 && (
          <Box
            display="grid"
            gridTemplateColumns={`repeat(${count}, ${cardWidth}px)`}
            columnGap={`${GAP}px`}
            rowGap={`${ROW_GAP}px`}
            mb={6}
            justifyContent="start"
          >
            {currentPageMovies.map((movie: MovieListItem) => (
              <MovieCard
                key={`${movie.tmdb_id}-${movie.title}`}
                movie={movie}
                source={source}
                query={query}
              />
            ))}
          </Box>
        )}

      {/* results footer with pagination */}
      <ResultsFooterBar
        paginationControls={paginationControls}
        visible={showHeaderFooter && !isError}
      />
    </Box>
  );
};

export default SequentialMovieGrid;
