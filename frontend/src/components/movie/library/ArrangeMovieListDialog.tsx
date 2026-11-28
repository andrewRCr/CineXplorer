import { useEffect, useRef } from "react";
import {
  Box,
  Button,
  Dialog,
  Drawer,
  IconButton,
  Image,
  Portal,
  Text,
  useBreakpointValue,
} from "@chakra-ui/react";
import { useMutation } from "@tanstack/react-query";
import { LuGripHorizontal, LuX } from "react-icons/lu";
import {
  useListMove,
  type useOrderedMovieList,
} from "@/hooks/movie/useListMove";
import { useDragOrder } from "@/hooks/movie/useDragOrder";
import { saveMutationOptions } from "@/hooks/movie/useUserMovieState";
import { getChangeCount } from "@/lib/session";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import type { MovieListItem } from "@/types/movie";
import { MoviePlaceInput } from "./MoviePlaceInput";
import {
  useMovieListVisibility,
  type MovieListItemFocusProps,
} from "./useMovieListVisibility";

const listNames = {
  next_up: "Next Up",
  favorites: "Favorites",
} satisfies Record<OrderedMovieList, string>;

type ListRead = ReturnType<typeof useOrderedMovieList>;

interface ArrangeMovieListDialogProps {
  list: OrderedMovieList;
  read: ListRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocusEl: () => HTMLElement | null;
}

export function OrderedMovieListError({
  list,
  read,
}: {
  list: OrderedMovieList;
  read: ListRead;
}) {
  if (!read.isError) return null;
  return (
    <Box display="flex" alignItems="center" flexWrap="wrap" gap="2" py="2">
      <Text role="status">Couldn't load {listNames[list]}.</Text>
      <Button
        variant="outline"
        size="sm"
        disabled={read.isFetching}
        onClick={() => void read.retry()}
      >
        Retry
      </Button>
    </Box>
  );
}

function ArrangeFilm({
  movie,
  list,
  index,
  count,
  drag,
  whole,
  focusProps,
}: {
  movie: MovieListItem;
  list: OrderedMovieList;
  index: number;
  count: number;
  drag: ReturnType<typeof useDragOrder>;
  whole: boolean;
  focusProps: MovieListItemFocusProps;
}) {
  const move = useListMove(movie.tmdb_id);
  const removal = useMutation(saveMutationOptions(movie.tmdb_id));
  const record = movie.user_movie_data;
  const onPlace = (position: number) => move(list, position);
  const nextUp = list === "next_up";
  const year = movie.release_date?.slice(0, 4);

  return (
    <Box
      as="li"
      display="flex"
      alignItems="center"
      gap="2"
      flexShrink="0"
      h="16"
      px="2"
      position="relative"
      bg="layer-01"
      borderRadius="md"
      css={{ "&[data-dragging]": { zIndex: "docked", bg: "drag-active" } }}
      {...drag.itemProps(index, onPlace)}
      {...focusProps}
    >
      <MoviePlaceInput
        title={movie.title}
        listName={listNames[list]}
        position={index + 1}
        maxPosition={count}
        onPlace={onPlace}
      />
      {movie.poster_path && (
        <Image
          src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
          alt=""
          draggable={false}
          loading="lazy"
          w="7"
          h="10"
          flexShrink="0"
          objectFit="cover"
          borderRadius="sm"
        />
      )}
      <Box flex="1" minW="0">
        <Text fontWeight="semibold" lineClamp={2} title={movie.title}>
          {movie.title}
        </Text>
        {whole && year && <Text color="on-muted">{year}</Text>}
      </Box>
      {whole && (
        <>
          <IconButton
            variant="ghost"
            size="sm"
            minW="8"
            minH="8"
            aria-label={
              nextUp
                ? `Move ${movie.title} out of Next Up`
                : `Remove ${movie.title} from Favorites`
            }
            disabled={!record}
            aria-disabled={removal.isPending || undefined}
            tabIndex={removal.isPending ? -1 : undefined}
            onClick={() => {
              if (!record || removal.isPending) return;
              removal.mutate({
                kind: "save",
                changes: nextUp
                  ? { user_next_up: false }
                  : { user_favorite: false },
                shown: record,
                change: getChangeCount(),
                silent: true,
              });
            }}
          >
            <LuX />
          </IconButton>
          <Box
            as="span"
            {...drag.handleProps}
            tabIndex={undefined}
            flexShrink="0"
          >
            <LuGripHorizontal />
          </Box>
        </>
      )}
    </Box>
  );
}

export function ArrangeMovieListDialog({
  list,
  read,
  open,
  onOpenChange,
  finalFocusEl,
}: ArrangeMovieListDialogProps) {
  const desktop = useBreakpointValue({ base: false, md: true }, { ssr: false });
  const Overlay = desktop ? Dialog : Drawer;
  const films = read.data?.results ?? [];
  const visible = open && films.length > 0;
  useEffect(() => {
    if (open && !visible) onOpenChange(false);
  }, [onOpenChange, open, visible]);

  const rootProps = {
    open: visible,
    onOpenChange: ({ open }: { open: boolean }) => onOpenChange(open),
    finalFocusEl,
    unmountOnExit: true,
  };

  const frame = (
    <Portal>
      <Overlay.Backdrop />
      <Overlay.Positioner>
        <Overlay.Content bg="layer-02" color="foreground">
          <Overlay.Header alignItems="center" justifyContent="space-between">
            <Overlay.Title>Arrange {listNames[list]}</Overlay.Title>
            <Button
              variant="solid"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          </Overlay.Header>
          <Overlay.Body
            display="flex"
            flexDirection="column"
            minH="0"
            overflow="hidden"
            pb="4"
          >
            <Overlay.Description color="on-muted" pb="2">
              Type a position, or drag the handle.
            </Overlay.Description>
            <OrderedMovieListError list={list} read={read} />
            {visible && <ArrangeFilmList list={list} films={films} />}
          </Overlay.Body>
        </Overlay.Content>
      </Overlay.Positioner>
    </Portal>
  );

  return desktop ? (
    <Dialog.Root
      {...rootProps}
      placement="center"
      size="md"
      scrollBehavior="inside"
    >
      {frame}
    </Dialog.Root>
  ) : (
    <Drawer.Root {...rootProps} placement="bottom" size="full">
      {frame}
    </Drawer.Root>
  );
}

function ArrangeFilmList({
  list,
  films,
}: {
  list: OrderedMovieList;
  films: MovieListItem[];
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const { isWhole, focusProps } = useMovieListVisibility(films, listRef);
  const drag = useDragOrder({
    axis: "y",
    mode: "handle",
    itemIds: films.map((film) => film.tmdb_id),
  });

  return (
    <Box
      as="ol"
      ref={listRef}
      role="list"
      listStyleType="none"
      display="flex"
      flexDirection="column"
      gap="1"
      overflowY="auto"
      overscrollBehaviorY="contain"
      minH="0"
      m="0"
      p="1"
    >
      {films.map((movie, index) => (
        <ArrangeFilm
          key={movie.tmdb_id}
          movie={movie}
          list={list}
          index={index}
          count={films.length}
          drag={drag}
          whole={isWhole(movie.tmdb_id)}
          focusProps={focusProps(movie.tmdb_id)}
        />
      ))}
    </Box>
  );
}
