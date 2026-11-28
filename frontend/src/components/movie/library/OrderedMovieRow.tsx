import { useCallback, useId, useLayoutEffect, useRef } from "react";
import { Box, Heading, IconButton, useBreakpointValue } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { MovieListItem } from "@/types/movie";
import MovieCard from "@/components/movie/MovieCard";
import {
  GAP,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import { useListMove } from "@/hooks/movie/useListMove";
import { MoviePlaceInput } from "./MoviePlaceInput";
import { orderedMovieRowLayout } from "./orderedMovieRowLayout";

function NextUpPlace({
  movie,
  position,
  length,
  reveal,
}: {
  movie: MovieListItem;
  position: number;
  length: number;
  reveal: (index: number) => void;
}) {
  const move = useListMove(movie.tmdb_id);
  const revealAt = useRef<number | null>(null);

  useLayoutEffect(() => {
    const target = revealAt.current;
    revealAt.current = null;
    if (target === position) reveal(position - 1);
  }, [position, reveal]);

  return (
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
  );
}

export function OrderedMovieRow({
  title,
  films,
  source,
  editNextUpPlaces = false,
}: {
  title: string;
  films: MovieListItem[];
  source: string;
  editNextUpPlaces?: boolean;
}) {
  const headingId = useId();
  const desktop =
    useBreakpointValue({ base: false, md: true }, { ssr: false }) ?? false;
  const layout = useCallback(
    (width: number) => orderedMovieRowLayout(width, desktop),
    [desktop],
  );
  const {
    ref: listRef,
    atStart,
    atEnd,
    previous,
    next,
    reveal,
  } = usePosterScroll(layout);
  return (
    <Box as="section" aria-labelledby={headingId}>
      <Heading as="h2" id={headingId} mb={3}>
        {title}
      </Heading>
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
          ref={listRef}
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
            <Box
              as="li"
              key={movie.tmdb_id}
              flex="0 0 var(--poster-card-width, 100%)"
              minW={`${MIN_CARD_WIDTH}px`}
              position={editNextUpPlaces ? "relative" : undefined}
              scrollSnapAlign={editNextUpPlaces ? undefined : "start"}
            >
              {editNextUpPlaces && (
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
                posterControl={
                  editNextUpPlaces && (
                    <NextUpPlace
                      movie={movie}
                      position={index + 1}
                      length={films.length}
                      reveal={reveal}
                    />
                  )
                }
              />
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
