import { Box, Flex, IconButton, Skeleton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { ReactNode, Ref } from "react";
import type { MovieListItem } from "@/types/movie";
import MovieCard from "@/components/movie/MovieCard";
import {
  CardLogFocusScope,
  type PrepareCardLogReturnFocus,
} from "@/components/movie/MovieCardActions";
import type { MovieListItemFocusProps } from "@/components/movie/library/useMovieListVisibility";
import type { LeftOutMark } from "@/components/movie/cardMark";
import { posterFocusSpace, type usePosterScroll } from "./usePosterScroll";
import {
  CARD_TEXT_HEIGHT,
  GAP,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";

export function PosterScroller({
  films,
  listRef,
  count = 1,
  source,
  leftOutMarks,
  filmFocusProps,
  prepareLogReturnFocus,
  loading = false,
  underCard,
}: {
  films: MovieListItem[];
  listRef: Ref<HTMLUListElement>;
  count?: number;
  source?: string;
  leftOutMarks?: readonly LeftOutMark[];
  filmFocusProps?: (id: number) => MovieListItemFocusProps;
  prepareLogReturnFocus?: PrepareCardLogReturnFocus;
  loading?: boolean;
  underCard?: (movie: MovieListItem) => ReactNode;
}) {
  const list = (
    <Box
      as="ul"
      ref={listRef}
      aria-hidden={loading || undefined}
      display="flex"
      gap={`${GAP}px`}
      overflowX="auto"
      scrollSnapType="x mandatory"
      scrollPaddingInline={posterFocusSpace}
      scrollbarWidth="none"
      css={{ "&::-webkit-scrollbar": { display: "none" } }}
      listStyleType="none"
      boxSizing="content-box"
      p={posterFocusSpace}
      m={`-${posterFocusSpace}`}
      minW="0"
    >
      {loading
        ? Array.from({ length: count }, (_, i) => (
            <Skeleton
              as="li"
              key={i}
              flex="0 0 var(--poster-card-width, 100%)"
              minW={`${MIN_CARD_WIDTH}px`}
              bg="layer-02"
              borderRadius="md"
              boxSizing="content-box"
              aspectRatio="2 / 3"
              pb={`${CARD_TEXT_HEIGHT}px`}
            />
          ))
        : films.slice(0, 20).map((movie) => (
            <Box
              as="li"
              key={movie.tmdb_id}
              data-movie-list-id={filmFocusProps ? movie.tmdb_id : undefined}
              {...filmFocusProps?.(movie.tmdb_id)}
              flex="0 0 var(--poster-card-width, 100%)"
              minW={`${MIN_CARD_WIDTH}px`}
              scrollSnapAlign="start"
            >
              <MovieCard
                movie={movie}
                source={source}
                leftOutMarks={leftOutMarks}
              />
              {underCard?.(movie)}
            </Box>
          ))}
    </Box>
  );
  return prepareLogReturnFocus ? (
    <CardLogFocusScope prepare={prepareLogReturnFocus}>
      {list}
    </CardLogFocusScope>
  ) : (
    list
  );
}
export function PosterScrollButtons({
  scroll,
}: {
  scroll: ReturnType<typeof usePosterScroll>;
}) {
  return (
    <Flex gap={1}>
      <IconButton
        aria-label="Previous films"
        variant="outline"
        size="sm"
        disabled={scroll.atStart}
        onClick={scroll.previous}
      >
        <LuChevronLeft />
      </IconButton>
      <IconButton
        aria-label="Next films"
        variant="outline"
        size="sm"
        disabled={scroll.atEnd}
        onClick={scroll.next}
      >
        <LuChevronRight />
      </IconButton>
    </Flex>
  );
}
