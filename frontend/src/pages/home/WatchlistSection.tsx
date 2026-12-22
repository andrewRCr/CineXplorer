import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { MovieListResponse } from "@/types/movie";
import { Box } from "@chakra-ui/react";
import { useRowCardLayout } from "@/components/movie/useRowCardLayout";
import { LIST_LEAVES_OUT } from "@/components/movie/cardMark";
import { FilmSection } from "@/components/movie/sections/FilmSection";
import { LargeFilmCard } from "@/components/movie/sections/LargeFilmCard";
import { PosterRowArrows } from "@/components/movie/sections/PosterRowArrows";
import { PosterScroller } from "@/components/movie/sections/PosterScroller";
import { usePosterListRef } from "@/components/movie/sections/usePosterListRef";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import {
  describeMovieListControl,
  matchingMovieListControl,
  neighborAfterRemoval,
  type MovieListControl,
} from "@/components/movie/library/movieListFocus";
import type { MovieListItemFocusProps } from "@/components/movie/library/useMovieListVisibility";
import type { PrepareCardLogReturnFocus } from "@/components/movie/MovieCardActions";
import { clearOfTheBar, ringRoom } from "@/theme/scroll-margin";
import { useSteadyWatchlist } from "./useSteadyWatchlist";

interface WatchlistOrder {
  ids: number[];
  lead: number | undefined;
}

interface FilmFocusTarget {
  id: number;
  control?: MovieListControl;
}

function focusAfterChange(
  previous: WatchlistOrder,
  current: WatchlistOrder,
  from: FilmFocusTarget | null,
): FilmFocusTarget | null {
  if (from && current.ids.includes(from.id)) {
    const moved = (previous.lead === from.id) !== (current.lead === from.id);
    return moved ? { id: from.id } : from;
  }
  if (from) {
    const neighbor = neighborAfterRemoval(previous.ids, current.ids, from.id);
    if (neighbor !== undefined) return { id: neighbor, control: from.control };
  }
  const first = current.ids[0];
  return first === undefined ? null : { id: first };
}

// the large card's link, scrolled into view by focus or the section's reveal, shows its whole focus ring, clear of the
// page's sticky header and inside the window's foot, as a film card's links and buttons do
const clearOfHeader = {
  "& :is(a, button)": {
    scrollMarginTop: clearOfTheBar,
    scrollMarginBottom: ringRoom,
  },
};

/**
 * the dialog returns focus without scrolling, and a refresh can move a focused control along the row or with it, so a
 * control comes back into view once it holds focus
 */
function revealOnceFocused(element: HTMLElement | null) {
  if (element)
    requestAnimationFrame(() => {
      if (document.activeElement === element)
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  return element;
}

export function WatchlistSection({
  result: read,
  headingRef,
}: {
  result: UseQueryResult<MovieListResponse>;
  headingRef?: RefObject<HTMLHeadingElement | null>;
}) {
  const { films, result, noteUse } = useSteadyWatchlist(read);
  const [first, ...rest] = films;
  const backdropPath = first?.backdrop_path;
  const lead = backdropPath ? first.tmdb_id : undefined;
  const [failedBackdropPath, setFailedBackdropPath] = useState<string | null>(
    null,
  );
  const rowFilms = backdropPath ? rest : films;
  const { desktop, layout } = useRowCardLayout();
  const scroll = usePosterScroll(layout);
  const { listRef, attachList } = usePosterListRef(scroll.ref);
  const largeCard = useRef<HTMLDivElement>(null);
  const order = useRef<WatchlistOrder>({ ids: [], lead: undefined });
  const focused = useRef<(FilmFocusTarget & { element: HTMLElement }) | null>(
    null,
  );
  const logFocus = useRef<{ target: FilmFocusTarget | null } | null>(null);
  const retry = useRef<HTMLButtonElement>(null);

  const focusElement = useCallback(
    (target: FilmFocusTarget | null, current: WatchlistOrder) => {
      if (!target) return headingRef?.current ?? null;
      if (target.id === current.lead)
        return (
          largeCard.current?.querySelector<HTMLAnchorElement>("a[href]") ?? null
        );
      const item = listRef.current?.querySelector(
        `[data-movie-list-id="${target.id}"]`,
      );
      if (!item) return null;
      return target.control
        ? (matchingMovieListControl(item, target.control) ?? null)
        : item.querySelector<HTMLAnchorElement>("a[href]");
    },
    [headingRef, listRef],
  );

  useLayoutEffect(() => {
    const previous = order.current;
    const current = {
      ids: films.map((film) => film.tmdb_id),
      lead,
    };
    order.current = current;
    const pending = logFocus.current;
    if (pending)
      pending.target = focusAfterChange(previous, current, pending.target);

    const from = focused.current;
    if (!from) return;
    const target = focusAfterChange(previous, current, from);
    if (target === from) {
      // a film that stays can still move: along the row, or with it as the large card comes or goes
      if (
        previous.lead !== current.lead ||
        previous.ids.indexOf(from.id) !== current.ids.indexOf(from.id)
      )
        revealOnceFocused(from.element);
      return;
    }

    focused.current = null;
    const active = document.activeElement;
    if (active !== document.body && active !== from.element) return;
    const element = focusElement(target, current);
    if (element === active && target) {
      // the large link can stay focused when its film changes
      focused.current = { ...from, id: target.id };
    } else {
      element?.focus();
    }
  }, [films, focusElement, lead]);

  const filmProps = useCallback(
    (id: number): MovieListItemFocusProps & { onClick: () => void } => ({
      // its touch menu's presses reach here too
      onClick: () => noteUse(id),
      onFocus({ currentTarget, target }) {
        focused.current = {
          id,
          element: target,
          control: describeMovieListControl(currentTarget, target),
        };
      },
      onBlur({ currentTarget, relatedTarget, target }) {
        if (currentTarget.contains(relatedTarget)) return;
        const leaving = focused.current;
        if (leaving?.element !== target) return;
        if (relatedTarget && relatedTarget !== document.body) {
          focused.current = null;
          return;
        }
        queueMicrotask(() => {
          if (focused.current === leaving && currentTarget.isConnected)
            focused.current = null;
        });
      },
    }),
    [noteUse],
  );

  // focus lost with a film when the section can't load the list goes to its Retry
  const failed = result.isError && result.fetchStatus !== "fetching";
  useLayoutEffect(() => {
    if (!failed) return;
    const from = focused.current;
    if (!from) return;
    focused.current = null;
    const active = document.activeElement;
    if (active === document.body || active === from.element)
      retry.current?.focus();
  }, [failed]);

  const prepareLogReturnFocus = useCallback<PrepareCardLogReturnFocus>(
    (id, opener) => {
      const item = opener.closest("[data-movie-list-id]");
      if (!item) return () => opener;
      const from = { id, control: describeMovieListControl(item, opener) };
      const pending: NonNullable<typeof logFocus.current> = { target: from };
      logFocus.current = pending;
      return () => {
        if (logFocus.current === pending) logFocus.current = null;
        const { target } = pending;
        const element =
          target === from
            ? opener.isConnected
              ? opener
              : focusElement({ id }, order.current)
            : focusElement(target, order.current);
        return revealOnceFocused(element ?? retry.current);
      };
    },
    [focusElement],
  );

  const title = "Your watchlist";
  return (
    <FilmSection
      title={title}
      seeAll="/watchlist"
      result={result}
      films={films}
      retryRef={retry}
      placeholder={
        <PosterScroller
          films={[]}
          listRef={scroll.ref}
          count={scroll.count}
          loading
        />
      }
    >
      {first && backdropPath && (
        <Box ref={largeCard} css={clearOfHeader} {...filmProps(first.tmdb_id)}>
          <LargeFilmCard
            film={first}
            artworkPath={
              backdropPath === failedBackdropPath ? null : backdropPath
            }
            onArtworkError={() => setFailedBackdropPath(backdropPath)}
          />
        </Box>
      )}
      {rowFilms.length > 0 && (
        <Box mt={backdropPath ? 4 : undefined}>
          <PosterRowArrows desktop={desktop} scroll={scroll} listRef={listRef}>
            <PosterScroller
              films={rowFilms}
              source="home"
              listRef={attachList}
              listLabel={title}
              leftOutMarks={LIST_LEAVES_OUT.homeWatchlist}
              filmFocusProps={filmProps}
              prepareLogReturnFocus={prepareLogReturnFocus}
            />
          </PosterRowArrows>
        </Box>
      )}
    </FilmSection>
  );
}
