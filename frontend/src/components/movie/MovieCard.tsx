import { Image, Box, Text, Icon } from "@chakra-ui/react";
import {
  useRef,
  useEffect,
  useState,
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
import {
  CARD_POSTER_PADDING,
  CARD_TEXT_HEIGHT,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import MovieUserScore from "./MovieUserScore";
import { MovieCardTitle } from "./MovieCardTitle";
import { enterCardZone, leaveCardZone } from "./cardTitleTiming";
import { cardMark, type LeftOutMark } from "./cardMark";
import { markIcons } from "./markIcons";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { clearOfTheBar, ringRoom } from "@/theme/scroll-margin";

// ============================================================================
// MovieCard component
// ============================================================================
//
// displays a movie poster card with:
// - poster image with hover zoom effect, opening the film's full title above, below or overlapping it as space allows
// - release year, one visitor mark and score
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
  leftOutMarks?: readonly LeftOutMark[];
  actionsRequireVisibleFocus?: boolean;
}

const NO_LEFT_OUT_MARKS: readonly LeftOutMark[] = [];
const MARK_LABELS = {
  liked: "Liked",
  watched: "Watched",
  watchlist: "On your watchlist",
} satisfies Record<LeftOutMark, string>;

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
  leftOutMarks = NO_LEFT_OUT_MARKS,
  actionsRequireVisibleFocus,
}: MovieCardProps) => {
  // ==========================================================================
  // state & hooks
  // ==========================================================================

  const [searchParams] = useSearchParams();
  const [failedPosterPath, setFailedPosterPath] = useState<string | null>(null);
  // the pointer on any card keeps the titles' shared timing warm. the card listens on the page itself: React counts
  // the card's portaled title as inside it, and a title taken from under the pointer never tells it the pointer left.
  const cardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const zone = {};
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "touch") enterCardZone(zone);
    };
    const leave = () => leaveCardZone(zone);
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    return () => {
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
      leaveCardZone(zone);
    };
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

  const posterPath = movie.poster_path ?? null;
  const posterUrl =
    posterPath && posterPath !== failedPosterPath
      ? `https://image.tmdb.org/t/p/w342${posterPath}`
      : null;

  // ==========================================================================
  // render
  // ==========================================================================

  return (
    <Box
      as="article"
      aria-label={movie.title}
      className="group"
      color="foreground"
      width="100%"
      minW={`${MIN_CARD_WIDTH}px`}
      position="relative"
      ref={cardRef}
      // scrolled into view by focus, a card's link and controls show clear of the sticky header, their rings whole
      css={{
        "& :is(a, button, input)": {
          scrollMarginTop: clearOfTheBar,
          scrollMarginBottom: ringRoom,
        },
      }}
    >
      <Box
        position="relative"
        css={{
          "& > a": {
            borderRadius: "lg",
            _focusVisible: {
              outlineWidth: "2px",
              outlineStyle: "solid",
              outlineColor: "ring",
              outlineOffset: "2px",
            },
          },
        }}
      >
        <MovieCardTitle
          title={movie.title}
          to={`/movie/${movie.tmdb_id}${queryString}`}
          draggable={draggable}
          posterOnly={posterOnly}
        >
          <Box
            position="relative"
            paddingBottom={CARD_POSTER_PADDING}
            borderRadius="lg"
            overflow="hidden"
            isolation="isolate"
            _groupHover={{
              _after: {
                content: '""',
                position: "absolute",
                inset: "0",
                borderRadius: "inherit",
                borderWidth: "2px",
                borderStyle: "solid",
                borderColor: "tertiary",
                pointerEvents: "none",
              },
            }}
          >
            <Box
              position="absolute"
              inset="0"
              _motionSafe={{
                transition: "transform 0.3s ease-in-out",
                _groupHover: { transform: "scale(1.05)" },
              }}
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
                  onError={() => setFailedPosterPath(posterPath)}
                />
              ) : (
                <PosterPlaceholder
                  width="100%"
                  height="100%"
                  title={movie.title}
                />
              )}
            </Box>
          </Box>
        </MovieCardTitle>
        {!posterOnly && posterControl && (
          <Box
            position="absolute"
            top="1.5"
            insetInlineStart="1.5"
            display="flex"
            css={{
              "@media (hover: none)": {
                "& > *": { minW: "12", minH: "12" },
              },
            }}
          >
            {posterControl}
          </Box>
        )}
      </Box>

      {posterOnly ? (
        <Box aria-hidden="true" height={`${CARD_TEXT_HEIGHT}px`} />
      ) : (
        <MovieCardDetails
          movie={movie}
          showControls={showControls}
          listControl={listControl}
          leftOutMarks={leftOutMarks}
          actionsRequireVisibleFocus={actionsRequireVisibleFocus}
        />
      )}
    </Box>
  );
};

function MovieCardDetails({
  movie,
  showControls,
  listControl,
  leftOutMarks,
  actionsRequireVisibleFocus,
}: {
  movie: MovieListItem;
  showControls: boolean;
  listControl?: MovieCardListControl;
  leftOutMarks: readonly LeftOutMark[];
  actionsRequireVisibleFocus?: boolean;
}) {
  const { state, press, save } = useUserMovieState(
    movie.tmdb_id,
    movie.user_movie_data,
  );
  const auth = useAuthContext();
  const mark =
    auth?.status === "authenticated" ? cardMark(state, leftOutMarks) : null;
  const releaseYear = movie.release_date?.match(/^(\d{4})-\d{2}-\d{2}$/)?.[1];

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
      <Box
        display="grid"
        gridTemplateColumns="max-content 1fr max-content"
        alignItems="center"
        pt="2"
        height={`${CARD_TEXT_HEIGHT}px`}
        whiteSpace="nowrap"
      >
        <Text
          fontSize="13px"
          fontFamily="body"
          lineHeight="20px"
          color="on-muted"
          role={releaseYear ? undefined : "img"}
          aria-label={releaseYear ? undefined : "Year unknown"}
        >
          {releaseYear ?? "–"}
        </Text>
        <Box display="flex" justifyContent="center">
          {mark?.kind === "rated" && (
            <RatingStars rating={mark.rating} size="xs" />
          )}
          {mark && mark.kind !== "rated" && (
            <Icon
              as={markIcons[mark.kind].on}
              role="img"
              aria-label={MARK_LABELS[mark.kind]}
              aria-hidden={false}
              focusable="false"
              color="imdb-gold"
              boxSize="14px"
            />
          )}
        </Box>
        <MovieUserScore
          score={movie.vote_average}
          voteCount={movie.vote_count}
        />
      </Box>
    </>
  );
}

// ============================================================================
// memoization
// ============================================================================

const MemoizedMovieCard = memo(MovieCard, (prevProps, nextProps) => {
  return (
    prevProps.movie.tmdb_id === nextProps.movie.tmdb_id &&
    prevProps.movie.title === nextProps.movie.title &&
    prevProps.movie.release_date === nextProps.movie.release_date &&
    prevProps.movie.vote_average === nextProps.movie.vote_average &&
    prevProps.movie.vote_count === nextProps.movie.vote_count &&
    prevProps.movie.poster_path === nextProps.movie.poster_path &&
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
    prevProps.leftOutMarks === nextProps.leftOutMarks &&
    prevProps.actionsRequireVisibleFocus ===
      nextProps.actionsRequireVisibleFocus &&
    prevProps.posterControl === nextProps.posterControl
  );
});

MemoizedMovieCard.displayName = "MovieCard";

export default MemoizedMovieCard;
