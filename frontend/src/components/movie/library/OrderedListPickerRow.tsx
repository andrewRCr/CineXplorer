import { useLayoutEffect, useRef, useState } from "react";
import { Box, Button, Image, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import type { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { useUserMovieState } from "@/hooks/movie/useUserMovieState";
import type {
  OrderedMovieList,
  UserMovieState,
} from "@/services/userMovieDataService";
import type { MovieListItem } from "@/types/movie";
import { OrderedMovieListError } from "./ArrangeMovieListDialog";
import { MoviePlaceInput } from "./MoviePlaceInput";

const listNames = { next_up: "Next Up", favorites: "Favorites" } as const;

function filmStatus(
  state: UserMovieState,
  list: OrderedMovieList,
  search: boolean,
) {
  if (list === "next_up" && state.user_on_watchlist)
    return search ? "On your watchlist" : "";
  return state.user_watched && (search || list === "next_up") ? "Watched" : "";
}

interface OrderedListPickerRowProps {
  film: MovieListItem;
  list: OrderedMovieList;
  search: boolean;
  read: ReturnType<typeof useOrderedMovieList>;
  position: number | null;
  onPlace: (place: number) => void;
  onKeep: () => void;
  onAdd?: (added: Promise<number | undefined>) => void;
}

export function OrderedListPickerRow({
  film,
  list,
  search,
  read,
  position,
  onPlace,
  onKeep,
  onAdd,
}: OrderedListPickerRowProps) {
  const [join, setJoin] = useState<"pending" | "confirmed" | null>(null);
  const [watchlistSave, setWatchlistSave] = useState(false);
  const { state, save, saveWithResult, saveStatus } = useUserMovieState(
    film.tmdb_id,
    film.user_movie_data,
  );
  const line = useRef<HTMLParagraphElement>(null);
  const joinButton = useRef<HTMLButtonElement>(null);
  const nextUp = list === "next_up";
  const name = listNames[list];

  if (join === "pending") {
    if (saveStatus === "error") setJoin(null);
    if (saveStatus === "success" && read.isCurrent()) setJoin("confirmed");
  }
  if (watchlistSave && (saveStatus === "success" || saveStatus === "error"))
    setWatchlistSave(false);

  const joining = join === "pending";
  const marked = nextUp ? state.user_next_up : state.user_favorite;
  const confirmedOrder =
    read.isSuccess && (!read.isFetching || join === "confirmed");
  // A failed refresh can still have a place from the last successful read.
  const member = position !== null || (!confirmedOrder && marked);
  const editable =
    nextUp &&
    join === "confirmed" &&
    member &&
    position !== null &&
    !read.isError;
  const status = joining
    ? `Added to ${name}`
    : member
      ? position === null || read.isError
        ? `In ${name}`
        : editable
          ? `In ${name} at`
          : `In ${name} at #${position}`
      : filmStatus(state, list, search);

  const addToWatchlist =
    nextUp && !joining && !member && !state.user_on_watchlist && !watchlistSave;
  const addToList = !joining && !member;
  const year = film.release_date?.slice(0, 4);
  useLayoutEffect(() => {
    if (!status && document.activeElement === line.current)
      joinButton.current?.focus();
  }, [status]);

  return (
    <Box
      as="li"
      display="flex"
      alignItems="start"
      gap="2"
      p="2"
      bg="layer-01"
      borderRadius="md"
    >
      {film.poster_path ? (
        <Image
          src={`https://image.tmdb.org/t/p/w92${film.poster_path}`}
          alt=""
          draggable={false}
          loading="lazy"
          w="8"
          h="12"
          flexShrink="0"
          objectFit="cover"
          borderRadius="sm"
        />
      ) : (
        <PosterPlaceholder aria-hidden="true" w="8" h="12" flexShrink="0" />
      )}
      <Box flex="1" minW="0">
        <Text fontWeight="semibold">{film.title}</Text>
        {year && (
          <Text fontSize="sm" color="on-muted">
            {year}
          </Text>
        )}
        <Box display="flex" flexWrap="wrap" alignItems="center" columnGap="2">
          <Text
            ref={line}
            tabIndex={-1}
            fontSize="sm"
            color="on-muted"
            aria-live="polite"
          >
            {status}
          </Text>
          {editable && (
            <MoviePlaceInput
              title={film.title}
              listName={name}
              position={position}
              maxPosition={read.data?.results?.length}
              onPlace={onPlace}
            />
          )}
        </Box>
        {!joining && member && (
          <OrderedMovieListError list={list} read={read} />
        )}
        {(addToWatchlist || addToList) && (
          <Box display="flex" flexWrap="wrap" gap="2" mt="1">
            {addToWatchlist && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Add to watchlist, ${film.title}`}
                onClick={() => {
                  joinButton.current?.focus();
                  onKeep();
                  setWatchlistSave(true);
                  save({ user_on_watchlist: true });
                }}
              >
                Add to watchlist
              </Button>
            )}
            {addToList && (
              <Button
                ref={joinButton}
                type="button"
                size="sm"
                variant="solid"
                aria-label={`Add to ${name}, ${film.title}`}
                onClick={() => {
                  line.current?.focus();
                  onKeep();
                  setJoin("pending");
                  const mark = nextUp ? "user_next_up" : "user_favorite";
                  const saved = saveWithResult(
                    { [mark]: true },
                    nextUp ? undefined : true,
                  );
                  onAdd?.(
                    saved.then((record) =>
                      record?.[mark] && !record.before[mark]
                        ? film.tmdb_id
                        : undefined,
                    ),
                  );
                }}
              >
                Add to {name}
              </Button>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
}
