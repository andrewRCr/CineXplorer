import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Box,
  Button,
  defineStyle,
  Dialog,
  Drawer,
  IconButton,
  Portal,
  Text,
  useBreakpointValue,
} from "@chakra-ui/react";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import { useMutation } from "@tanstack/react-query";
import { LuGripHorizontal, LuX } from "react-icons/lu";
import { toaster } from "@/components/core/chakra/toaster";
import {
  noticeNext,
  noticeOrigin,
  useNoticeFocus,
} from "@/components/core/useNoticeFocus";
import {
  useListMove,
  type useOrderedMovieList,
} from "@/hooks/movie/useListMove";
import { useDragOrder } from "@/hooks/movie/useDragOrder";
import { saveMutationOptions } from "@/hooks/movie/useUserMovieState";
import { createSaveToastId, getChangeCount } from "@/lib/session";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import { pressArea, pressRoom } from "@/theme/touch-target";
import type { MovieListItem } from "@/types/movie";
import { MoviePlaceInput, RankedMoviePlaceStyles } from "./MoviePlaceInput";
import {
  hasNoPlaceFocus,
  keepOverlayOpenForPlaceDraft,
  type MoviePlaceReveal,
} from "./movieListFocus";
import { useMovieListVisibility } from "./useMovieListVisibility";

const listNames = {
  next_up: "Next Up",
  favorites: "Favorites",
} satisfies Record<OrderedMovieList, string>;

// in a list this narrow the controls would leave a title 3.5rem or less beside them, so it goes above them with its
// poster, which has no room among the controls at the largest text. The list's own width decides, so every row
// changes together and keeps one height for a drag to measure.
const narrowList = "@container (max-width: 15rem)";

// the remove button and the drag handle are each 2rem wide and stand 0.5rem apart. where that puts their centers under
// 40px apart the handle keeps further off, and each one's press reaches halfway to the other.
const handleOffset = "max(0px, calc(40px - {sizes.10}))";
const halfway = "max(20px, {sizes.5})";
const rowControlPress = pressArea({ left: halfway, right: halfway });

// at small text a field's press reaches past the gap beside it, so what follows keeps further off
const besideField = "max(0px, calc(24px - {sizes.11} / 2 - {spacing.2}))";

/** the press area around a place's field, which stays on top so a tap inside it can still move the caret */
const placePress = defineStyle({
  ...pressArea(),
  isolation: "isolate",
  "& > input": { position: "relative", zIndex: "1" },
});

type ListRead = ReturnType<typeof useOrderedMovieList>;
/** hears a removal as it is pressed, with its notice's id where the keyboard pressed it */
type NoteRemoval = (id: number, keyboardNoticeId: string | null) => void;
type RevealPlace = (field: HTMLElement, focus: MoviePlaceReveal) => void;

interface ArrangeMovieListDialogProps {
  list: OrderedMovieList;
  read: ListRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocusEl: () => HTMLElement | null;
}

const retryRoom = `max({spacing.2}, ${pressRoom("{sizes.9}")})`;

export function OrderedMovieListError({
  list,
  read,
}: {
  list: OrderedMovieList;
  read: ListRead;
}) {
  if (!read.isError) return null;
  return (
    <Box
      display="flex"
      alignItems="center"
      flexWrap="wrap"
      columnGap="2"
      rowGap={retryRoom}
      py={retryRoom}
    >
      <Text role="status">Couldn't load {listNames[list]}.</Text>
      <Button
        variant="outline"
        size="sm"
        css={pressArea()}
        disabled={read.isFetching}
        onClick={() => void read.retry()}
      >
        Retry
      </Button>
    </Box>
  );
}

const ArrangeFilm = memo(function ArrangeFilm({
  movie,
  list,
  index,
  count,
  itemProps,
  measured,
  whole,
  focusProps,
  move,
  handleProps,
  rankedClassName,
  reveal,
  noteRemoval,
}: {
  movie: MovieListItem;
  list: OrderedMovieList;
  index: number;
  count: number;
  itemProps: ReturnType<typeof useDragOrder>["itemProps"];
  measured: boolean;
  whole: boolean;
  focusProps: ReturnType<typeof useMovieListVisibility>["focusProps"];
  move: ReturnType<typeof useListMove>;
  handleProps: ReturnType<typeof useDragOrder>["handleProps"];
  rankedClassName: string;
  reveal: RevealPlace;
  noteRemoval: NoteRemoval;
}) {
  const id = movie.tmdb_id;
  const [removalStarted, setRemovalStarted] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const revealAt = useRef<{ place: number; focus: MoviePlaceReveal } | null>(
    null,
  );
  const moveFilm = useCallback(
    (position: number, onRefused?: () => void) =>
      move(id, list, position, onRefused),
    [id, list, move],
  );
  const onPlace = useCallback(
    (place: number, focus: MoviePlaceReveal | null) => {
      revealAt.current = focus && { place, focus };
      moveFilm(place);
    },
    [moveFilm],
  );
  useLayoutEffect(() => {
    const target = revealAt.current;
    revealAt.current = null;
    if (target?.place === index + 1 && field.current)
      reveal(field.current, target.focus);
  }, [index, reveal]);
  const year = movie.release_date?.slice(0, 4);

  return (
    <li {...itemProps(index, moveFilm)} {...focusProps(id)}>
      {measured && (
        <>
          {/* a field draws no layer of its own, so its label carries the press area and passes a press on to it */}
          <Box as="label" display="flex" me={besideField} css={placePress}>
            <MoviePlaceInput
              ref={field}
              title={movie.title}
              listName={listNames[list]}
              position={index + 1}
              maxPosition={count}
              rankedClassName={rankedClassName}
              onPlace={onPlace}
            />
          </Box>
          {movie.poster_path && (
            <TmdbPicture
              src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
              alt=""
              imageProps={{ draggable: false, loading: "lazy" }}
              boxProps={{
                w: "7",
                h: "10",
                flexShrink: "0",
                borderRadius: "sm",
                css: { [narrowList]: { order: "-1" } },
              }}
            />
          )}
          <Box
            flex="1"
            minW="0"
            css={{
              [narrowList]: {
                order: "-1",
                flexBasis: "100%",
                // leaves room for the poster, and none for a control
                "span + &": { flexBasis: "calc(100% - {sizes.10})" },
              },
            }}
          >
            <Text
              as="div"
              fontWeight="semibold"
              lineClamp={2}
              title={movie.title}
            >
              {movie.title}
            </Text>
            {whole && year && (
              <Text as="div" color="on-muted">
                {year}
              </Text>
            )}
          </Box>
          {/* keep a started removal's pending state if the row scrolls away */}
          {(whole || removalStarted) && (
            <ArrangeRemoval
              movie={movie}
              list={list}
              visible={whole}
              onStart={(keyboardNoticeId) => {
                setRemovalStarted(true);
                noteRemoval(id, keyboardNoticeId);
              }}
            />
          )}
          {whole && (
            <Box
              as="span"
              {...handleProps}
              tabIndex={undefined}
              flexShrink="0"
              ms={handleOffset}
              css={rowControlPress}
            >
              <LuGripHorizontal />
            </Box>
          )}
        </>
      )}
    </li>
  );
});

function ArrangeRemoval({
  movie,
  list,
  visible,
  onStart,
}: {
  movie: MovieListItem;
  list: OrderedMovieList;
  visible: boolean;
  onStart: (keyboardNoticeId: string | null) => void;
}) {
  const removal = useMutation(saveMutationOptions(movie.tmdb_id));
  if (!visible) return null;

  const record = movie.user_movie_data;
  const nextUp = list === "next_up";
  return (
    <IconButton
      variant="ghost"
      size="sm"
      minW="8"
      minH="8"
      css={{ ...rowControlPress, [narrowList]: { marginInlineStart: "auto" } }}
      aria-label={
        nextUp
          ? `Move ${movie.title} out of Next Up`
          : `Remove ${movie.title} from Favorites`
      }
      disabled={!record}
      aria-disabled={removal.isPending || undefined}
      tabIndex={removal.isPending ? -1 : undefined}
      onClick={(event) => {
        if (!record || removal.isPending) return;
        const noticeId = createSaveToastId();
        // a click made by a key counts no presses
        onStart(event.detail === 0 ? noticeId : null);
        removal.mutate({
          kind: "save",
          changes: nextUp ? { user_next_up: false } : { user_favorite: false },
          ...(nextUp ? {} : { press: true }),
          noticeId,
          title: movie.title,
          change: getChangeCount(),
        });
      }}
    >
      <LuX />
    </IconButton>
  );
}

const arrangeListStyles = {
  containerType: "inline-size",
  "& > li": {
    display: "flex",
    alignItems: "center",
    gap: "2",
    flexShrink: "0",
    h: "16",
    px: "2",
    position: "relative",
    bg: "layer-01",
    borderRadius: "md",
    [narrowList]: {
      flexWrap: "wrap",
      alignContent: "space-between",
      rowGap: "0",
      h: "28",
      py: "1",
    },
  },
  "& > li[data-dragging]": { zIndex: "docked", bg: "drag-active" },
} as const;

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
  const [dialog, setDialog] = useState<HTMLDivElement | null>(null);
  useNoticeFocus(dialog, visible, finalFocusEl);

  const rootProps = {
    open: visible,
    onOpenChange: ({ open }: { open: boolean }) => onOpenChange(open),
    trapFocus: false,
    restoreFocus: false,
    onEscapeKeyDown: keepOverlayOpenForPlaceDraft,
    unmountOnExit: true,
  };

  const frame = (
    <Portal>
      {/* a phone's drawers leave the page sharp, but this one covers it as a dialog does */}
      <Overlay.Backdrop backdropFilter="blur(4px)" />
      <Overlay.Positioner>
        <Overlay.Content ref={setDialog} bg="layer-02" color="foreground">
          <Overlay.Header alignItems="center" justifyContent="space-between">
            <Overlay.Title>Arrange {listNames[list]}</Overlay.Title>
            <Button
              variant="solid"
              size="sm"
              css={pressArea()}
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
  const reveal = useCallback<RevealPlace>((field, focus) => {
    // let the moved number paint before measuring and scrolling the list
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const list = listRef.current;
        const active = field.ownerDocument.activeElement;
        const canReveal =
          focus === "focused"
            ? active === field
            : hasNoPlaceFocus(field, active);
        if (!list || !field.isConnected || !canReveal) return;
        // opening scales the rectangles; scrollTop uses the list's own pixels.
        // a rounded layout height leaves a remainder; the second pass takes it.
        for (let pass = 0; pass < 2; pass++) {
          const view = list.getBoundingClientRect();
          const bounds = field.getBoundingClientRect();
          if (!view.height || !bounds.height) return;
          const height = list.offsetHeight;
          const scale = height ? view.height / height : 1;
          if (bounds.top < view.top)
            list.scrollTop += Math.floor((bounds.top - view.top) / scale);
          else if (bounds.bottom > view.bottom)
            list.scrollTop += Math.ceil((bounds.bottom - view.bottom) / scale);
          else return;
        }
      });
    });
  }, []);
  const keepFocusVisible = useCallback(
    (control: HTMLElement) => reveal(control, "focused"),
    [reveal],
  );
  // the notices of films removed by keyboard, one for each press, newest first. the newest with a button is one Tab from
  // the control that takes over from its film's: a failed removal's has none, nor has one for a film already removed.
  const removalNotices = useRef(new Map<number, string[]>());
  const noteRemoval = useCallback<NoteRemoval>((id, keyboardNoticeId) => {
    // the control pressed was next to an earlier removal's notice, and now has a removal of its own
    noticeNext.current = null;
    const notices = removalNotices.current;
    if (keyboardNoticeId)
      notices.set(id, [keyboardNoticeId, ...(notices.get(id) ?? [])]);
    else notices.delete(id);
  }, []);
  const putNoticeNext = useCallback((leftId: number, control: HTMLElement) => {
    const ids = removalNotices.current.get(leftId) ?? [];
    const withButton = toaster
      .getVisibleToasts()
      .filter(({ action }) => action)
      .map(({ id }) => id);
    const id = ids.find((id) => withButton.includes(id)) ?? ids[0];
    noticeNext.current = id ? { control, id } : null;
  }, []);
  const { measured, isWhole, focusProps } = useMovieListVisibility(
    films,
    listRef,
    keepFocusVisible,
    undefined,
    noticeOrigin,
    putNoticeNext,
  );
  const move = useListMove();
  const itemIds = useMemo(() => films.map((film) => film.tmdb_id), [films]);
  const { handleProps, itemProps } = useDragOrder({
    axis: "y",
    mode: "handle",
    itemIds,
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
      css={arrangeListStyles}
    >
      <RankedMoviePlaceStyles>
        {(rankedClassName) =>
          films.map((movie, index) => (
            <ArrangeFilm
              key={movie.tmdb_id}
              movie={movie}
              list={list}
              index={index}
              count={films.length}
              itemProps={itemProps}
              handleProps={handleProps}
              measured={measured}
              whole={isWhole(movie.tmdb_id)}
              focusProps={focusProps}
              move={move}
              rankedClassName={rankedClassName}
              reveal={reveal}
              noteRemoval={noteRemoval}
            />
          ))
        }
      </RankedMoviePlaceStyles>
    </Box>
  );
}
