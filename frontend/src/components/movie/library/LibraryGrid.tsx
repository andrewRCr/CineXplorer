import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Spinner,
  Text,
} from "@chakra-ui/react";
import type { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";
import type { MovieListItem } from "@/types/movie";
import type { UserMoviesQueryParams } from "@/services/userMovieService";
import { cardLayout } from "@/components/movie/cardLayout";
import MovieCard from "@/components/movie/MovieCard";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import type { LeftOutMark } from "@/components/movie/cardMark";
import {
  CARD_TEXT_HEIGHT,
  GAP,
  ROW_GAP,
} from "@/components/movie/collection/shared/gridConstants";
import { GridSkeletonLoader } from "@/components/movie/collection/shared/GridSkeletonLoader";
import { pressAreaUnder } from "@/theme/touch-target";
import { useMeasuredLibrary } from "./useMeasuredLibrary";
import { useGridCardFocus } from "./useGridCardFocus";

// the 24px date slot sits 4px below the card
const DATE_SLOT_HEIGHT = 28;

export interface LibraryGridProps {
  heading?: { title: string; sort: ReactNode; filters?: ReactNode };
  params: UserMoviesQueryParams;
  read: ReturnType<typeof useLibraryGridRead>;
  source: string;
  errorMessage: string;
  empty?: ReactNode;
  cellFooter?: (movie: MovieListItem) => ReactNode;
  listControl?: MovieCardListControl;
  leftOutMarks?: readonly LeftOutMark[];
  aboveRef?: RefObject<HTMLElement | null>;
  waitForFirstLoad?: boolean;
  emptyFocusEl?: () => HTMLElement | null;
}
export default function LibraryGrid({
  heading,
  params,
  read: query,
  source,
  errorMessage,
  empty,
  cellFooter,
  listControl,
  leftOutMarks,
  aboveRef,
  waitForFirstLoad = false,
  emptyFocusEl,
}: LibraryGridProps) {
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
  const [width, setWidth] = useState(0);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => {
      setWidth(element.offsetWidth);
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
  const { count: columns, cardWidth } = cardLayout(width, "grid");
  const rowCount = waitForFirstLoad ? 0 : Math.ceil(movies.length / columns);
  const firstError = query.isError && !query.data;
  const virtualizer = useMeasuredLibrary({
    source,
    params,
    isLoading: waitForFirstLoad || query.isLoading,
    hasContent: rowCount > 0,
    isError: !waitForFirstLoad && firstError,
    count: rowCount,
    estimateSize: () =>
      cardWidth * 1.5 + CARD_TEXT_HEIGHT + (cellFooter ? DATE_SLOT_HEIGHT : 0),
    gap: ROW_GAP,
    scrollMargin,
    overscan: 2,
  });
  const rows = virtualizer.getVirtualItems();
  const cellFocusProps = useGridCardFocus(
    !!emptyFocusEl || listControl?.kind === "join-next-up",
    movies,
    columns,
    container,
    virtualizer,
    emptyFocusEl,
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
  const loadingCards = (
    <Box role="status" aria-label="Loading films" minH="100svh">
      <GridSkeletonLoader />
    </Box>
  );
  if (waitForFirstLoad) return <Box ref={container}>{loadingCards}</Box>;
  const total = query.data?.pages[0]?.total_results;
  const content = (
    <>
      {query.isLoading && loadingCards}
      {firstError && (
        <Box>
          <Text>{errorMessage}</Text>
          <Button
            css={pressAreaUnder("{sizes.10}")}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </Box>
      )}
      {query.isSuccess && !movies.length && empty}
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
              columnGap={`${GAP}px`}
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
                        leftOutMarks={leftOutMarks}
                        actionsRequireVisibleFocus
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
            css={pressAreaUnder("{sizes.10}")}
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
        <HStack
          ref={toolbar}
          flexWrap="wrap"
          justify="flex-end"
          columnGap={{ base: 1, sm: 2 }}
          // a filter and the sort menu under it keep 48px between their middles
          rowGap="max({spacing.2}, 48px - ({sizes.9} + 32px) / 2)"
          mb={4}
          minH="9"
        >
          <HStack
            alignItems="baseline"
            gap={{ base: 1, sm: 2 }}
            me="auto"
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
          {heading.filters && (
            <HStack flexWrap="wrap" gap={{ base: 1, sm: 2 }}>
              {heading.filters}
            </HStack>
          )}
          <Flex justify="flex-end" flexBasis={{ base: "full", md: "auto" }}>
            {heading.sort}
          </Flex>
        </HStack>
      )}
      <Box ref={container}>{content}</Box>
    </>
  );
}
