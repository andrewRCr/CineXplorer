import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Box, Button, Heading, HStack, Spinner, Text } from "@chakra-ui/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { libraryPagesQuery } from "@/lib/queries";
import type { MovieListItem } from "@/types/movie";
import type { UserMoviesQueryParams } from "@/services/userMovieService";
import MovieCard from "@/components/movie/MovieCard";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import { GAP } from "@/components/movie/collection/shared/gridConstants";
import { GridSkeletonLoader } from "@/components/movie/collection/shared/GridSkeletonLoader";
import { useMeasuredLibrary } from "./useMeasuredLibrary";
import { useGridCardFocus } from "./useGridCardFocus";
import { libraryColumnCount } from "./libraryGrid";

export interface LibraryGridProps {
  heading?: { title: string; sort: ReactNode; filters?: ReactNode };
  params: UserMoviesQueryParams;
  source: string;
  errorMessage: string;
  empty: ReactNode;
  cellFooter?: (movie: MovieListItem) => ReactNode;
  listControl?: MovieCardListControl;
  aboveRef?: RefObject<HTMLElement | null>;
  waitForFirstLoad?: boolean;
}
export default function LibraryGrid({
  heading,
  params,
  source,
  errorMessage,
  empty,
  cellFooter,
  listControl,
  aboveRef,
  waitForFirstLoad = false,
}: LibraryGridProps) {
  const { status } = useAuthContext() ?? {};
  const query = useInfiniteQuery({
    ...libraryPagesQuery(params),
    enabled: status === "authenticated",
  });
  const movies = useMemo(() => {
    const seen = new Set<number>();
    return (
      query.data?.pages.flatMap((page) => page.results ?? []) ?? []
    ).filter((movie) => {
      if (seen.has(movie.tmdb_id)) return false;
      seen.add(movie.tmdb_id);
      return true;
    });
  }, [query.data]);
  const hasHeading = heading !== undefined;
  const toolbar = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(1);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => {
      setColumns(libraryColumnCount(element.offsetWidth));
      setScrollMargin(element.getBoundingClientRect().top + window.scrollY);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const above = aboveRef?.current;
    if (above) observer.observe(above);
    if (toolbar.current) observer.observe(toolbar.current);
    return () => observer.disconnect();
  }, [aboveRef, waitForFirstLoad, hasHeading]);
  const rowCount = waitForFirstLoad ? 0 : Math.ceil(movies.length / columns);
  const firstError = query.isError && !query.data;
  const virtualizer = useMeasuredLibrary({
    source,
    params,
    isLoading: waitForFirstLoad || query.isLoading,
    hasContent: rowCount > 0,
    isError: !waitForFirstLoad && firstError,
    count: rowCount,
    estimateSize: () => 449,
    gap: GAP,
    scrollMargin,
    overscan: 2,
  });
  const rows = virtualizer.getVirtualItems();
  const cellFocusProps = useGridCardFocus(
    listControl?.kind === "join-next-up",
    movies,
    columns,
    container,
    virtualizer,
  );
  const lastVisible = rows.at(-1)?.index ?? -1;
  const { hasNextPage, isFetching, isError, fetchNextPage } = query;
  useEffect(() => {
    if (
      !hasNextPage ||
      isFetching ||
      isError ||
      !rowCount ||
      lastVisible < rowCount - 2
    )
      return;
    const timer = setTimeout(() => {
      void fetchNextPage();
    }, 150);
    return () => clearTimeout(timer);
  }, [hasNextPage, isFetching, isError, fetchNextPage, lastVisible, rowCount]);
  const total = query.data?.pages[0]?.total_results;
  const content = (
    <>
      {query.isLoading && (
        <Box role="status" aria-label="Loading films">
          <GridSkeletonLoader />
        </Box>
      )}
      {firstError && (
        <Box>
          <Text>{errorMessage}</Text>
          <Button
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </Box>
      )}
      {!query.isLoading && !query.isError && !movies.length && empty}
      {!!movies.length && (
        <Box
          role="grid"
          aria-label="Films"
          position="relative"
          height={`${virtualizer.getTotalSize()}px`}
        >
          {rows.map((row) => (
            <Box
              role="row"
              key={row.key}
              data-index={row.index}
              ref={virtualizer.measureElement}
              position="absolute"
              top={0}
              left={0}
              width="100%"
              transform={`translateY(${row.start - virtualizer.options.scrollMargin}px)`}
              display="grid"
              gridTemplateColumns={`repeat(${columns}, minmax(0, 1fr))`}
              gap={`${GAP}px`}
            >
              {movies
                .slice(row.index * columns, (row.index + 1) * columns)
                .map((movie) => (
                  <Box
                    role="gridcell"
                    key={movie.tmdb_id}
                    {...cellFocusProps(movie.tmdb_id)}
                    minW={0}
                    display="flex"
                    flexDirection="column"
                  >
                    <Box flex="1" minH={0}>
                      <MovieCard
                        movie={movie}
                        source={source}
                        listControl={listControl}
                      />
                    </Box>
                    {cellFooter && (
                      <Box
                        h="6"
                        mt={1}
                        flexShrink={0}
                        data-testid="film-date-slot"
                      >
                        {cellFooter(movie)}
                      </Box>
                    )}
                  </Box>
                ))}
            </Box>
          ))}
        </Box>
      )}
      {query.isFetchingNextPage && <Spinner aria-label="Loading more films" />}
      {query.isError && !!query.data && (
        <Box>
          <Text>{errorMessage}</Text>
          <Button
            disabled={query.isFetching}
            onClick={() => {
              if (query.isFetching) return;
              if (query.isFetchNextPageError) void query.fetchNextPage();
              else void query.refetch();
            }}
          >
            Retry
          </Button>
        </Box>
      )}
    </>
  );
  return (
    <>
      {heading && (
        <HStack ref={toolbar} gap={{ base: 1, sm: 2 }} mb={4} minH="9">
          <HStack
            alignItems="baseline"
            gap={{ base: 1, sm: 2 }}
            flexShrink={0}
            whiteSpace="nowrap"
          >
            <Heading as="h2" size="md">
              {heading.title}
            </Heading>
            {total !== undefined && (
              <Text color="on-muted" fontSize="sm">
                {total} {total === 1 ? "film" : "films"}
              </Text>
            )}
          </HStack>
          <HStack minW={0} ms="auto" gap={{ base: 1, sm: 2 }}>
            {heading.filters}
            {heading.sort}
          </HStack>
        </HStack>
      )}
      <Box ref={container}>{!waitForFirstLoad && content}</Box>
    </>
  );
}
