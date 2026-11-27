import { useCallback, useId } from "react";
import { Box, Heading, IconButton, useBreakpointValue } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { MovieListItem } from "@/types/movie";
import MovieCard from "@/components/movie/MovieCard";
import {
  GAP,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import { orderedMovieRowLayout } from "./orderedMovieRowLayout";

export function OrderedMovieRow({
  title,
  films,
  source,
}: {
  title: string;
  films: MovieListItem[];
  source: string;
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
          {films.map((movie) => (
            <Box
              as="li"
              key={movie.tmdb_id}
              flex="0 0 var(--poster-card-width, 100%)"
              minW={`${MIN_CARD_WIDTH}px`}
              scrollSnapAlign="start"
            >
              <MovieCard
                movie={movie}
                source={source}
                posterLoading="lazy"
                draggable={false}
              />
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
