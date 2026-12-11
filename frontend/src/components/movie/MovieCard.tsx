import { Card, Image, Box, Text, Icon } from "@chakra-ui/react";
import {
  useState,
  useRef,
  useEffect,
  memo,
  useMemo,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router";
import { type MovieListItem } from "@/types/movie";
import {
  MovieCardActions,
  type MovieCardListControl,
} from "./MovieCardActions";
import { RatingStars } from "./RatingStars";
import { LuEye } from "react-icons/lu";
import {
  CARD_POSTER_PADDING,
  CARD_TEXT_HEIGHT,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import MovieUserScore from "./MovieUserScore";
import { MovieCardTitle } from "./MovieCardTitle";
import { enterCardZone, leaveCardZone } from "./cardTitleTiming";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import PosterPlaceholder from "@/assets/PosterPlaceholder";

// ============================================================================
// MovieCard component
// ============================================================================
//
// displays a movie poster card with:
// - poster image with hover zoom effect, opening the film's full title above it
// - release year, score, watched mark and current rating
// - signed-in pointer controls or touch actions
//
// ============================================================================

interface MovieCardProps {
  movie: MovieListItem;
  source?: string;
  query?: string;
  showControls?: boolean;
  posterLoading?: "eager" | "lazy";
  draggable?: boolean;
  posterControl?: ReactNode;
  posterOnly?: boolean;
  listControl?: MovieCardListControl;
  actionsRequireVisibleFocus?: boolean;
}

const MovieCard = ({
  movie,
  source,
  query,
  showControls = true,
  posterLoading,
  draggable,
  posterControl,
  posterOnly = false,
  listControl,
  actionsRequireVisibleFocus,
}: MovieCardProps) => {
  // ==========================================================================
  // state & hooks
  // ==========================================================================

  const [searchParams] = useSearchParams();
  const [isCardHovered, setIsCardHovered] = useState(false);
  // the pointer on any card keeps the titles' shared timing warm
  const cardZone = useRef({});
  useEffect(() => {
    const zone = cardZone.current;
    return () => leaveCardZone(zone);
  }, []);

  // build query string preserving filter parameters (not pagination)
  const queryString = useMemo(() => {
    const params: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      // skip pagination params - infinite scroll doesn't use them
      if (key === "page" || key === "tmdb_page_start") return;
      if (value) {
        params[key] = value;
      }
    });

    // props override URL - source and query only
    if (source) {
      params.from = source;
    }
    if (query) {
      params.query = query;
    }

    const queryStr = Object.entries(params)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join("&");

    return queryStr ? `?${queryStr}` : "";
  }, [searchParams, source, query]);

  // poster image URL
  const posterUrl = useMemo(() => {
    return movie.poster_path
      ? `https://image.tmdb.org/t/p/w342${movie.poster_path}`
      : null;
  }, [movie.poster_path]);

  // ==========================================================================
  // render
  // ==========================================================================

  return (
    <Box
      className="group"
      width="100%"
      minW={`${MIN_CARD_WIDTH}px`}
      height="100%"
      position="relative"
      onMouseEnter={() => setIsCardHovered(true)}
      onMouseLeave={() => setIsCardHovered(false)}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") enterCardZone(cardZone.current);
      }}
      onPointerLeave={() => leaveCardZone(cardZone.current)}
    >
      <Card.Root
        as="article"
        aria-label={movie.title}
        color="foreground"
        bg="layer-01"
        height="100%"
        display="flex"
        flexDirection="column"
        position="relative"
        overflow="hidden"
        borderRadius={10}
        borderWidth="0"
        boxShadow={isCardHovered ? "shadow-md" : "shadow-sm"}
        transition="all 0.3s ease-in-out"
        _hover={{ bg: "layer-hover-01" }}
      >
        {/* poster image */}
        <Box position="relative">
          <MovieCardTitle
            title={movie.title}
            to={`/movie/${movie.tmdb_id}${queryString}`}
            draggable={draggable}
            posterOnly={posterOnly}
          >
            <Box
              position="relative"
              paddingBottom={CARD_POSTER_PADDING}
              overflow="hidden"
            >
              <Box
                position="absolute"
                top="0"
                left="0"
                width="100%"
                height="100%"
                transform={isCardHovered ? "scale(1.05)" : "scale(1)"}
                transition="transform 0.3s ease-in-out"
                transformOrigin="center center"
              >
                {posterUrl ? (
                  <Image
                    width="100%"
                    height="100%"
                    objectFit="cover"
                    src={posterUrl}
                    alt={movie.title}
                    loading={posterLoading}
                    draggable={draggable}
                  />
                ) : (
                  <PosterPlaceholder
                    width="100%"
                    height="100%"
                    aria-label={movie.title}
                  />
                )}
              </Box>
            </Box>
          </MovieCardTitle>
          {!posterOnly && posterControl && (
            <Box position="absolute" top="2" insetInlineStart="2">
              {posterControl}
            </Box>
          )}
        </Box>

        {posterOnly ? (
          <Box
            aria-hidden="true"
            height={`${CARD_TEXT_HEIGHT}px`}
            flex="none"
          />
        ) : (
          <MovieCardDetails
            movie={movie}
            showControls={showControls}
            listControl={listControl}
            actionsRequireVisibleFocus={actionsRequireVisibleFocus}
            isCardHovered={isCardHovered}
          />
        )}
      </Card.Root>
    </Box>
  );
};

function MovieCardDetails({
  movie,
  showControls,
  listControl,
  actionsRequireVisibleFocus,
  isCardHovered,
}: {
  movie: MovieListItem;
  showControls: boolean;
  listControl?: MovieCardListControl;
  actionsRequireVisibleFocus?: boolean;
  isCardHovered: boolean;
}) {
  const { state, press, save } = useUserMovieState(
    movie.tmdb_id,
    movie.user_movie_data,
  );
  const releaseYear =
    movie.release_date?.match(/^(\d{4})-\d{2}-\d{2}$/)?.[1] ?? "Year unknown";

  return (
    <>
      {showControls && (
        <Box
          position="absolute"
          top="0"
          insetInline="0"
          paddingBottom={CARD_POSTER_PADDING}
          pointerEvents="none"
          css={{ "& > *": { pointerEvents: "auto" } }}
        >
          <MovieCardActions
            movie={movie}
            state={state}
            press={press}
            save={save}
            listControl={listControl}
            actionsRequireVisibleFocus={actionsRequireVisibleFocus}
          />
        </Box>
      )}
      {/* fixed year, score and stars block */}
      <Box flex="1" display="flex" flexDirection="column">
        <Card.Body
          display="flex"
          flexDirection="column"
          p={3}
          height={`${CARD_TEXT_HEIGHT}px`}
          flex="none"
        >
          {/* year, score and watched mark */}
          <Box>
            <Box
              display="flex"
              justifyContent="space-between"
              alignItems="center"
              gap={1}
            >
              <Text
                fontSize="sm"
                fontFamily="body"
                color="on-muted"
                minW="0"
                truncate
              >
                {releaseYear}
              </Text>
              <MovieUserScore
                score={movie.vote_average}
                voteCount={movie.vote_count}
              />
              {state.user_watched && (
                <Icon
                  as={LuEye}
                  role="img"
                  aria-label="Watched"
                  aria-hidden={false}
                  boxSize="14px"
                  flexShrink={0}
                />
              )}
            </Box>
          </Box>
          <Box minH="5" mt="1">
            <RatingStars rating={state.user_rating} />
          </Box>
        </Card.Body>
      </Box>

      {/* animated accent line */}
      <Box
        position="absolute"
        bottom="0"
        left="0"
        width={isCardHovered ? "100%" : "0%"}
        height="3px"
        backgroundColor="tertiary"
        transition="width 0.3s ease-in-out"
        zIndex="1"
      />
    </>
  );
}

// ============================================================================
// memoization
// ============================================================================

const MemoizedMovieCard = memo(MovieCard, (prevProps, nextProps) => {
  return (
    prevProps.movie.tmdb_id === nextProps.movie.tmdb_id &&
    prevProps.movie.user_movie_data?.user_on_watchlist ===
      nextProps.movie.user_movie_data?.user_on_watchlist &&
    prevProps.movie.user_movie_data?.user_watched ===
      nextProps.movie.user_movie_data?.user_watched &&
    prevProps.movie.user_movie_data?.user_liked ===
      nextProps.movie.user_movie_data?.user_liked &&
    prevProps.movie.user_movie_data?.user_next_up ===
      nextProps.movie.user_movie_data?.user_next_up &&
    prevProps.movie.user_movie_data?.user_favorite ===
      nextProps.movie.user_movie_data?.user_favorite &&
    prevProps.movie.user_movie_data?.user_rating ===
      nextProps.movie.user_movie_data?.user_rating &&
    prevProps.movie.user_movie_data?.has_entries ===
      nextProps.movie.user_movie_data?.has_entries &&
    prevProps.showControls === nextProps.showControls &&
    prevProps.source === nextProps.source &&
    prevProps.query === nextProps.query &&
    prevProps.posterLoading === nextProps.posterLoading &&
    prevProps.draggable === nextProps.draggable &&
    prevProps.posterOnly === nextProps.posterOnly &&
    prevProps.listControl === nextProps.listControl &&
    prevProps.actionsRequireVisibleFocus ===
      nextProps.actionsRequireVisibleFocus &&
    prevProps.posterControl === nextProps.posterControl
  );
});

MemoizedMovieCard.displayName = "MovieCard";

export default MemoizedMovieCard;
