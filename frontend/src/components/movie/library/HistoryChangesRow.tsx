import { useSyncExternalStore } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { historyChangesQuery } from "@/lib/queries";
import {
  Box,
  Button,
  defineStyle,
  HStack,
  Spinner,
  Text,
} from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import { filmOpeningClick } from "@/components/navigation/filmOpeningNote";
import { TextLink } from "@/components/common";
import { RatingStars } from "@/components/movie/RatingStars";
import {
  onTouch,
  pressArea,
  pressAreaUnder,
  pressRoom,
} from "@/theme/touch-target";
import type {
  HistoryChanges,
  HistoryChangeFilm,
} from "@/services/userMovieDataService";
import {
  isHistoryGroupExpanded,
  subscribeHistoryExpansion,
  setHistoryGroupExpanded,
} from "./libraryScrollMemory";
import { calendarDate } from "./calendarDate";

/** the button that opens or closes a group, clear of the last film above it */
const groupButton = defineStyle({
  ...pressArea(),
  mt: `max(0px, ${pressRoom("{sizes.9}")} - {spacing.2})`,
});

const moreRoom = pressRoom("{sizes.10}");

const labels = {
  watchlist: "Added to your watchlist",
  watched: "Marked watched",
  liked: "Liked",
  rating: "Rated",
};
const groupLabels = {
  watchlist: (n: number) => `Added ${n} films to your watchlist`,
  watched: (n: number) => `Marked ${n} films watched`,
  liked: (n: number) => `Liked ${n} films`,
  rating: (n: number) => `Rated ${n} films`,
};
function TinyPoster({ film }: { film: HistoryChangeFilm }) {
  return (
    <TmdbPicture
      src={
        film.poster_path
          ? `https://image.tmdb.org/t/p/w92${film.poster_path}`
          : undefined
      }
      alt=""
      boxProps={{ w: "6", h: "9", flexShrink: 0, borderRadius: "sm" }}
      fallback={
        <PosterPlaceholder
          w="100%"
          h="100%"
          aria-hidden="true"
          focusable="false"
        />
      }
    />
  );
}
export function HistoryChangeRow({
  film,
  field,
}: {
  film: HistoryChangeFilm;
  field: HistoryChanges["field"];
}) {
  return (
    <HStack
      as="article"
      aria-label={`${labels[field]}: ${film.title}`}
      align="start"
      gap={2}
      py={2}
      color="on-muted"
      fontSize="sm"
    >
      <TinyPoster film={film} />
      <Box minW={0} flex="1">
        <Text>{labels[field]}</Text>
        <HStack columnGap={2} rowGap={0} flexWrap="wrap">
          <TextLink
            to={`/movie/${film.tmdb_id}?from=history`}
            onClick={filmOpeningClick(film)}
            color="on-muted"
            minH="24px"
            overflowWrap="anywhere"
          >
            {film.title}
          </TextLink>
          {field === "rating" && <RatingStars rating={film.rating} size="sm" />}
        </HStack>
      </Box>
    </HStack>
  );
}
export default function HistoryChangesRow({
  changes,
  showDay,
}: {
  changes: HistoryChanges;
  showDay: boolean;
}) {
  const key = `${changes.day}-${changes.field}`;
  const expanded = useSyncExternalStore(subscribeHistoryExpansion, () =>
    isHistoryGroupExpanded(key),
  );
  const setExpanded = (value: boolean) => setHistoryGroupExpanded(key, value);
  const { status } = useAuthContext() ?? {};
  const query = useInfiniteQuery({
    ...historyChangesQuery({ day: changes.day, field: changes.field }),
    enabled: expanded && status === "authenticated",
  });
  const films = [
    ...new Map(
      query.data?.pages
        .flatMap((page) => page.results)
        .map((film) => [film.tmdb_id, film]),
    ).values(),
  ];
  const retry = () => {
    if (query.isFetching) return;
    if (query.isFetchNextPageError) void query.fetchNextPage();
    else void query.refetch();
  };
  return (
    <HStack
      align="start"
      columnGap={3}
      rowGap={0}
      flexWrap="wrap"
      borderBottomWidth="1px"
      borderColor="border-subtle-01"
    >
      <Text
        w="14"
        flexShrink={0}
        color="on-muted"
        fontSize="sm"
        pt={showDay ? 2 : 0}
      >
        {showDay
          ? calendarDate(changes.day, { month: "short", day: "numeric" })
          : null}
      </Text>
      {/* the day takes a line of its own at the same width as beside a logged film */}
      <Box flex="1 1 12rem" minW={0}>
        {changes.count <= 3 ? (
          changes.films.map((film) => (
            <HistoryChangeRow
              key={film.tmdb_id}
              film={film}
              field={changes.field}
            />
          ))
        ) : (
          <Box
            role="group"
            aria-label={`${groupLabels[changes.field](changes.count)}: ${calendarDate(changes.day, { month: "short", day: "numeric", year: "numeric" })}`}
            pt={2}
            // the next row is drawn over whatever passes this one's foot
            pb={`max({spacing.2}, ${pressRoom("{sizes.9}")})`}
          >
            <Text color="on-muted" fontSize="sm">
              {groupLabels[changes.field](changes.count)}
            </Text>
            <HStack gap={1} my={2} flexWrap="wrap">
              {changes.films.slice(0, 8).map((film) => (
                <TinyPoster key={film.tmdb_id} film={film} />
              ))}
            </HStack>
            {expanded ? (
              <Box>
                {films.map((film) => (
                  <HistoryChangeRow
                    key={film.tmdb_id}
                    film={film}
                    field={changes.field}
                  />
                ))}
                {/* "Show fewer" can drop under either button, and keeps only what its own area needs past this gap */}
                <HStack
                  flexWrap="wrap"
                  gap={0}
                  css={onTouch({ rowGap: `calc(${moreRoom} + {spacing.2})` })}
                >
                  {query.isFetching && (
                    <Spinner role="status" aria-label="Loading changes" />
                  )}
                  {query.isError ? (
                    <Box w="full">
                      <Text>Couldn't load these changes.</Text>
                      <Button
                        css={pressAreaUnder("{sizes.10}")}
                        onClick={retry}
                        disabled={query.isFetching}
                      >
                        Retry
                      </Button>
                    </Box>
                  ) : (
                    query.hasNextPage && (
                      <Button
                        css={pressAreaUnder("{sizes.10}")}
                        onClick={() => {
                          if (!query.isFetching) void query.fetchNextPage();
                        }}
                        disabled={query.isFetching}
                      >
                        Show more
                      </Button>
                    )
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    css={groupButton}
                    aria-expanded={true}
                    onClick={() => setExpanded(false)}
                  >
                    Show fewer
                  </Button>
                </HStack>
              </Box>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                css={groupButton}
                aria-expanded={false}
                onClick={() => setExpanded(true)}
              >
                Show all {changes.count}
              </Button>
            )}
          </Box>
        )}
      </Box>
    </HStack>
  );
}
