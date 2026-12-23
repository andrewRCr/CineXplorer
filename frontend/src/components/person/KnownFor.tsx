import { useCallback, useId, useMemo, useRef, type FocusEvent } from "react";
import { Box, Heading, IconButton } from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { PosterScroller } from "@/components/movie/sections/PosterScroller";
import {
  rowArrowPlace,
  rowArrowProps,
} from "@/components/movie/sections/rowArrowProps";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import {
  isWholeRowItemVisible,
  useRowItemFocus,
} from "@/components/movie/sections/useRowItemFocus";
import { useRowCardLayout } from "@/components/movie/useRowCardLayout";
import { BackStepPlace } from "@/components/navigation/useBackStepLink";
import type { PersonDetail } from "@/types/movie";
import { FilmCreditLine } from "./FilmCreditLine";
import { filmCaption, filmCaptionHeight, hasFilmCaptions } from "./filmCaption";

function posterLink(item: Element) {
  return item.querySelector<HTMLAnchorElement>("a[data-card-title]");
}

export function KnownFor({ person }: { person: PersonDetail }) {
  const headingId = useId();
  const { desktop, layout } = useRowCardLayout();
  const { ref, atStart, atEnd, previous, next, reveal } = usePosterScroll(
    layout,
    { keepsFocusInView: true },
  );
  const list = useRef<HTMLUListElement>(null);
  const listRef = useCallback(
    (element: HTMLUListElement | null) => {
      list.current = element;
      const detach = ref(element);
      return () => {
        detach?.();
        list.current = null;
      };
    },
    [ref],
  );
  const arrowFocus = useRowItemFocus(list, posterLink);
  const revealFocused = ({ target }: FocusEvent<HTMLElement>) => {
    const row = list.current;
    const item = target.closest("li");
    if (
      !row ||
      !item ||
      // a press on a card at the row's edge would move it from under the pointer
      !target.matches(":focus-visible") ||
      isWholeRowItemVisible(item, row.getBoundingClientRect())
    )
      return;
    reveal(
      Array.from(row.children).indexOf(item),
      () => document.activeElement === target,
    );
  };
  const { films, known_for: rankedIds } = person;
  const { rankedFilms, byId, roles } = useMemo(() => {
    const byId = new Map(films.map((film) => [film.tmdb_id, film]));
    return {
      byId,
      roles: new Set(films.flatMap((film) => film.roles)),
      rankedFilms: rankedIds.flatMap((id) => byId.get(id) ?? []),
    };
  }, [films, rankedIds]);

  if (!rankedFilms.length) return null;
  const hasCaptions = hasFilmCaptions(roles);
  const arrowTop = hasCaptions
    ? `calc(50% - ${filmCaptionHeight / 2}px)`
    : "50%";

  return (
    <Box as="section" aria-labelledby={headingId} mt={{ base: "7", md: "9" }}>
      <Heading as="h2" id={headingId} size="md" mb="3">
        Known for
      </Heading>
      <Box position="relative" isolation="isolate" onFocus={revealFocused}>
        {desktop && (
          <>
            <Box
              {...rowArrowPlace(atStart)}
              top={arrowTop}
              insetInlineStart="2"
            >
              <IconButton
                aria-label="Previous films"
                {...rowArrowProps(atStart)}
                {...arrowFocus}
                onClick={previous}
              >
                <LuChevronLeft />
              </IconButton>
            </Box>
            <Box {...rowArrowPlace(atEnd)} top={arrowTop} insetInlineEnd="2">
              <IconButton
                aria-label="Next films"
                {...rowArrowProps(atEnd)}
                {...arrowFocus}
                onClick={next}
              >
                <LuChevronRight />
              </IconButton>
            </Box>
          </>
        )}
        <BackStepPlace value="known-for">
          <PosterScroller
            films={rankedFilms}
            listRef={listRef}
            listLabel="Known for"
            underCard={
              hasCaptions
                ? ({ tmdb_id }) => {
                    const film = byId.get(tmdb_id);
                    return (
                      <FilmCreditLine
                        label={film ? filmCaption(roles, film) : null}
                      />
                    );
                  }
                : undefined
            }
          />
        </BackStepPlace>
      </Box>
    </Box>
  );
}
