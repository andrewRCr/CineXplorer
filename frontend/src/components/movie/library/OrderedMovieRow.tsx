import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  Box,
  Heading,
  HStack,
  IconButton,
  useBreakpointValue,
} from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { MovieListItem } from "@/types/movie";
import MovieCard from "@/components/movie/MovieCard";
import {
  GAP,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import { useDragOrder } from "@/hooks/movie/useDragOrder";
import { useListMove } from "@/hooks/movie/useListMove";
import { MoviePlaceInput } from "./MoviePlaceInput";
import { orderedMovieRowLayout } from "./orderedMovieRowLayout";
import {
  useMovieListVisibility,
  type MovieListItemFocusProps,
} from "./useMovieListVisibility";

function OrderedMovie({
  movie,
  index,
  length,
  source,
  editable,
  reveal,
  itemProps,
  whole,
  focusProps,
}: {
  movie: MovieListItem;
  index: number;
  length: number;
  source: string;
  editable: boolean;
  reveal: (index: number) => void;
  itemProps: ReturnType<typeof useDragOrder>["itemProps"];
  whole: boolean;
  focusProps: MovieListItemFocusProps;
}) {
  const move = useListMove(movie.tmdb_id);
  const position = index + 1;
  const revealAt = useRef<number | null>(null);

  useLayoutEffect(() => {
    const target = revealAt.current;
    revealAt.current = null;
    if (target === position) reveal(position - 1);
  }, [position, reveal]);

  const posterControl = useMemo(
    () =>
      editable && (
        <MoviePlaceInput
          title={movie.title}
          listName="Next Up"
          position={position}
          maxPosition={length}
          onPlace={(place, trigger) => {
            revealAt.current = trigger === "enter" ? place : null;
            move("next_up", place);
          }}
        />
      ),
    [editable, length, move, movie.title, position],
  );

  return (
    <Box
      as="li"
      flex="0 0 var(--poster-card-width, 100%)"
      minW={`${MIN_CARD_WIDTH}px`}
      position={editable ? "relative" : undefined}
      scrollSnapAlign={editable ? undefined : "start"}
      css={{ "&[data-dragging]": { zIndex: "docked" } }}
      {...itemProps(index, (place) => move("next_up", place))}
      {...focusProps}
    >
      {editable && (
        // Replace a moved card's snap area so the browser won't follow it on blur.
        <Box
          key={index}
          aria-hidden="true"
          position="absolute"
          inset="0"
          pointerEvents="none"
          scrollSnapAlign="start"
        />
      )}
      <MovieCard
        movie={movie}
        source={source}
        posterLoading="lazy"
        draggable={false}
        posterControl={posterControl}
        posterOnly={!whole}
      />
    </Box>
  );
}

export function OrderedMovieRow({
  title,
  films,
  source,
  editNextUpPlaces = false,
  headerAction,
}: {
  title: string;
  films: MovieListItem[];
  source: string;
  editNextUpPlaces?: boolean;
  headerAction?: ReactNode;
}) {
  const headingId = useId();
  const desktop =
    useBreakpointValue({ base: false, md: true }, { ssr: false }) ?? false;
  const layout = useCallback(
    (width: number) => orderedMovieRowLayout(width, desktop),
    [desktop],
  );
  const {
    ref: scrollRef,
    atStart,
    atEnd,
    previous,
    next,
    reveal,
  } = usePosterScroll(layout);
  const listRef = useRef<HTMLUListElement>(null);
  const attachList = useCallback(
    (list: HTMLUListElement | null) => {
      listRef.current = list;
      const detachScroll = scrollRef(list);
      return () => {
        detachScroll?.();
        listRef.current = null;
      };
    },
    [scrollRef],
  );
  const { isWhole, focusProps } = useMovieListVisibility(films, listRef);
  const { itemProps } = useDragOrder({
    axis: "x",
    mode: "card",
    enabled: desktop && editNextUpPlaces,
    itemIds: films.map((film) => film.tmdb_id),
  });
  return (
    <Box as="section" aria-labelledby={headingId}>
      <HStack mb={3}>
        <Heading as="h2" id={headingId}>
          {title}
        </Heading>
        {headerAction}
      </HStack>
      <Box position="relative" isolation="isolate">
        {desktop && !atStart && (
          <IconButton
            aria-label="Previous films"
            variant="solid"
            size="xl"
            rounded="full"
            position="absolute"
            insetInlineStart={2}
            top="50%"
            transform="translateY(-50%)"
            zIndex="docked"
            onClick={previous}
          >
            <LuChevronLeft />
          </IconButton>
        )}
        {desktop && !atEnd && (
          <IconButton
            aria-label="Next films"
            variant="solid"
            size="xl"
            rounded="full"
            position="absolute"
            insetInlineEnd={2}
            top="50%"
            transform="translateY(-50%)"
            zIndex="docked"
            onClick={next}
          >
            <LuChevronRight />
          </IconButton>
        )}
        <Box
          as="ul"
          role="list"
          ref={attachList}
          display="flex"
          gap={`${GAP}px`}
          overflowX="auto"
          scrollSnapType="x mandatory"
          scrollbarWidth="none"
          css={{ "&::-webkit-scrollbar": { display: "none" } }}
          listStyleType="none"
          p={0}
          m={0}
          minW="0"
        >
          {films.map((movie, index) => (
            <OrderedMovie
              key={movie.tmdb_id}
              movie={movie}
              index={index}
              length={films.length}
              source={source}
              editable={editNextUpPlaces}
              reveal={reveal}
              itemProps={itemProps}
              whole={isWhole(movie.tmdb_id)}
              focusProps={focusProps(movie.tmdb_id)}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
