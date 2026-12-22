import {
  memo,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { Box, chakra, Heading, HStack, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import type { OrderedMovieList } from "@/services/userMovieDataService";
import type { MovieListItem } from "@/types/movie";
import MovieCard from "@/components/movie/MovieCard";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import { useRowCardLayout } from "@/components/movie/useRowCardLayout";
import { LIST_LEAVES_OUT } from "@/components/movie/cardMark";
import {
  CARD_POSTER_PADDING,
  CARD_TEXT_HEIGHT,
  GAP,
  MIN_CARD_WIDTH,
} from "@/components/movie/collection/shared/gridConstants";
import { rowArrowProps } from "@/components/movie/sections/rowArrowProps";
import {
  posterFocusSpace,
  usePosterScroll,
} from "@/components/movie/sections/usePosterScroll";
import { useDragOrder } from "@/hooks/movie/useDragOrder";
import { useListMove } from "@/hooks/movie/useListMove";
import { useRowArrowFocus } from "@/hooks/movie/useRowArrowFocus";
import {
  hideableFocusRing,
  hideFocusRing,
  restoreFocusRing,
} from "./hideableFocusRing";
import { MoviePlaceInput } from "./MoviePlaceInput";
import type { MoviePlaceReveal } from "./movieListFocus";
import { useMovieListVisibility } from "./useMovieListVisibility";

const OrderedMovie = memo(function OrderedMovie({
  movie,
  index,
  length,
  source,
  list,
  reveal,
  itemProps,
  measured,
  whole,
  focusProps,
  move,
  listControl,
}: {
  movie: MovieListItem;
  index: number;
  length: number;
  source: string;
  list: OrderedMovieList;
  reveal: ReturnType<typeof usePosterScroll>["reveal"];
  itemProps: ReturnType<typeof useDragOrder>["itemProps"];
  measured: boolean;
  whole: boolean;
  focusProps: ReturnType<typeof useMovieListVisibility>["focusProps"];
  move: ReturnType<typeof useListMove>;
  listControl?: MovieCardListControl;
}) {
  const editable = list === "next_up";
  const id = movie.tmdb_id;
  const position = index + 1;
  const [editing, setEditing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const badge = useRef<HTMLButtonElement>(null);
  const restoreBadgeFocus = useRef(false);
  // the pointer that last pressed the badge, or nothing once a key is pressed on it
  const pressedWith = useRef("");
  const revealAt = useRef<{ place: number; focus: MoviePlaceReveal } | null>(
    null,
  );

  useLayoutEffect(() => {
    if (editing || !restoreBadgeFocus.current) return;
    restoreBadgeFocus.current = false;
    if (!badge.current || document.activeElement !== document.body) return;
    badge.current.focus({ preventScroll: true });
    if (pressedWith.current === "touch") hideFocusRing(badge.current);
  }, [editing]);

  useLayoutEffect(() => {
    const target = revealAt.current;
    revealAt.current = null;
    if (target?.place === position)
      reveal(position - 1, () => {
        const active = document.activeElement;
        return (
          active === badge.current ||
          active ===
            (target.focus === "focused" ? field.current : document.body)
        );
      });
  }, [position, reveal]);

  // a press can end another film's edit, whose move renumbers this film: its open field keeps its number selected, so
  // typing replaces it, and the row shows the card where it now stands
  useLayoutEffect(() => {
    const input = field.current;
    if (
      !input ||
      document.activeElement !== input ||
      input.dataset.placeDraft !== undefined
    )
      return;
    input.select();
    reveal(position - 1, () => document.activeElement === input);
  }, [position, reveal]);

  const openField = useCallback(() => {
    // focus before the press ends so a phone opens its keypad
    flushSync(() => setEditing(true));
    field.current?.focus({ preventScroll: true });
    // a card the row's edge cuts comes whole into view around its open field
    reveal(position - 1, () => document.activeElement === field.current);
  }, [position, reveal]);

  const posterControl = useMemo(
    () =>
      measured &&
      whole &&
      editable &&
      (editing ? (
        <MoviePlaceInput
          ref={field}
          title={movie.title}
          listName="Next Up"
          position={position}
          maxPosition={length}
          onPlace={(place, focus) => {
            revealAt.current = focus && { place, focus };
            move(id, list, place);
          }}
          onEditEnd={(restoreFocus) => {
            restoreBadgeFocus.current = restoreFocus;
            setEditing(false);
          }}
        />
      ) : (
        <chakra.button
          ref={badge}
          type="button"
          aria-label={`Place of ${movie.title} in Next Up: ${position}`}
          data-place-badge=""
          display="inline-flex"
          alignItems="flex-start"
          cursor="pointer"
          rounded="md"
          focusVisibleRing="outside"
          // the ring lies on the poster, so a halo of the page's color carries it clear of the artwork
          _focusVisible={{ boxShadow: "0 0 0 4px {colors.background}" }}
          {...hideableFocusRing}
          onKeyDown={(event) => {
            pressedWith.current = "";
            restoreFocusRing(event);
          }}
          onPointerDown={(event) => {
            pressedWith.current = event.pointerType;
          }}
          // a mouse opens the field as its button goes down: the press can end another film's edit, whose move takes
          // this badge from under the pointer before the click
          onMouseDown={(event) => {
            if (pressedWith.current !== "mouse" || event.button !== 0) return;
            // the browser would move focus to what was pressed, and on to the page once the badge is gone
            event.preventDefault();
            openField();
          }}
          onClick={openField}
        >
          <Box
            as="span"
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            h="6"
            minW="6"
            px="1"
            rounded="md"
            bg="primary"
            color="on-primary"
            fontSize="13px"
            fontWeight="semibold"
            fontVariantNumeric="tabular-nums"
          >
            {position}
          </Box>
        </chakra.button>
      )),
    [
      editable,
      editing,
      id,
      length,
      list,
      measured,
      move,
      movie.title,
      openField,
      position,
      whole,
    ],
  );

  return (
    <li
      {...itemProps(index, (place, onRefused) =>
        move(id, list, place, onRefused),
      )}
      {...focusProps(id)}
    >
      {editable && (
        // replace a moved card's snap area so the browser won't follow it on blur
        <span key={index} aria-hidden="true" data-snap-area="" />
      )}
      {measured && (
        <MovieCard
          movie={movie}
          source={source}
          posterLoading="lazy"
          draggable={false}
          posterControl={posterControl}
          posterOnly={!whole}
          listControl={listControl}
          leftOutMarks={
            editable ? LIST_LEAVES_OUT.nextUp : LIST_LEAVES_OUT.favorites
          }
          actionsRequireVisibleFocus
        />
      )}
    </li>
  );
});

const rowStyles = {
  "&::-webkit-scrollbar": { display: "none" },
  "& > li": {
    flex: "0 0 var(--poster-card-width, 100%)",
    minW: `${MIN_CARD_WIDTH}px`,
    scrollSnapAlign: "start",
  },
  "&[data-editable] > li": { position: "relative", scrollSnapAlign: "none" },
  "& > li[data-dragging]": { zIndex: "docked" },
  "& > li > [data-snap-area]": {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    scrollSnapAlign: "start",
  },
  // before cards mount, match their poster ratio and fixed text block
  "&[data-measuring] > li::before": {
    content: '""',
    display: "block",
    boxSizing: "content-box",
    paddingBottom: CARD_POSTER_PADDING,
    height: `${CARD_TEXT_HEIGHT}px`,
  },
} as const;

export function OrderedMovieRow({
  title,
  films,
  source,
  list,
  headerAction,
  feedback,
  empty,
  emptyFocusEl,
  listControl,
  revealFilm,
}: {
  title: string;
  films: MovieListItem[];
  source: string;
  list: OrderedMovieList;
  headerAction?: ReactNode;
  feedback?: ReactNode;
  empty?: ReactNode;
  emptyFocusEl?: () => HTMLElement | null;
  listControl?: MovieCardListControl;
  revealFilm?: { id: number } | null;
}) {
  const editNextUpPlaces = list === "next_up";
  const headingId = useId();
  const { desktop, layout } = useRowCardLayout();
  const {
    ref: scrollRef,
    atStart,
    atEnd,
    previous,
    next,
    reveal,
  } = usePosterScroll(layout);
  const listRef = useRef<HTMLUListElement>(null);
  const arrowFocus = useRowArrowFocus({
    desktop,
    atStart,
    atEnd,
    target: listRef,
  });
  const handledReveal = useRef<typeof revealFilm>(null);
  useLayoutEffect(() => {
    if (!revealFilm || handledReveal.current === revealFilm) return;
    const index = films.findIndex(({ tmdb_id }) => tmdb_id === revealFilm.id);
    if (index < 0) {
      handledReveal.current = revealFilm;
      return;
    }
    let current = true;
    reveal(index, () => {
      if (!current) return false;
      handledReveal.current = revealFilm;
      return true;
    });
    return () => {
      current = false;
    };
  }, [films, reveal, revealFilm]);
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
  const keepFocusVisible = useCallback(
    (control: HTMLElement, index: number) => {
      const port = listRef.current?.getBoundingClientRect();
      const bounds = control.getBoundingClientRect();
      if (
        port &&
        bounds.width > 0 &&
        (bounds.left < port.left || bounds.right > port.right)
      ) {
        reveal(index, () => document.activeElement === control);
      }
    },
    [reveal],
  );
  const { measured, isWhole, focusProps } = useMovieListVisibility(
    films,
    listRef,
    keepFocusVisible,
    emptyFocusEl,
  );
  const move = useListMove();
  const itemIds = useMemo(() => films.map((film) => film.tmdb_id), [films]);
  const { itemProps } = useDragOrder({
    axis: "x",
    mode: "card",
    enabled: desktop,
    itemIds,
  });
  const filmRow = (
    <Box position="relative" isolation="isolate">
      {desktop && (
        <IconButton
          aria-label="Previous films"
          {...rowArrowProps(atStart)}
          {...arrowFocus.previous}
          insetInlineStart={2}
          onClick={previous}
        >
          <LuChevronLeft />
        </IconButton>
      )}
      {desktop && (
        <IconButton
          aria-label="Next films"
          {...rowArrowProps(atEnd)}
          {...arrowFocus.next}
          insetInlineEnd={2}
          onClick={next}
        >
          <LuChevronRight />
        </IconButton>
      )}
      <Box
        as="ul"
        role="list"
        ref={attachList}
        aria-labelledby={headingId}
        tabIndex={-1}
        focusVisibleRing="outside"
        focusRingColor="ring"
        display="flex"
        gap={`${GAP}px`}
        overflowX="auto"
        scrollSnapType="x mandatory"
        scrollPaddingInline={posterFocusSpace}
        scrollbarWidth="none"
        css={rowStyles}
        data-editable={editNextUpPlaces ? "" : undefined}
        data-measuring={measured ? undefined : ""}
        listStyleType="none"
        boxSizing="content-box"
        p={posterFocusSpace}
        m={`-${posterFocusSpace}`}
        minW="0"
      >
        {films.map((movie, index) => (
          <OrderedMovie
            key={movie.tmdb_id}
            movie={movie}
            index={index}
            length={films.length}
            source={source}
            list={list}
            reveal={reveal}
            itemProps={itemProps}
            measured={measured}
            whole={isWhole(movie.tmdb_id)}
            focusProps={focusProps}
            move={move}
            listControl={listControl}
          />
        ))}
      </Box>
    </Box>
  );
  return (
    <Box as="section" aria-labelledby={headingId}>
      <HStack mb={3} minH="8" flexWrap="wrap">
        <Heading as="h2" size={{ base: "lg", lg: "xl" }} id={headingId}>
          {title}
        </Heading>
        {headerAction}
      </HStack>
      {films.length > 0 ? filmRow : empty}
      {feedback}
    </Box>
  );
}
