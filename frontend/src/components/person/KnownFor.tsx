import { useId, useMemo } from "react";
import { Box, Heading } from "@chakra-ui/react";
import { PosterRowArrows } from "@/components/movie/sections/PosterRowArrows";
import { PosterScroller } from "@/components/movie/sections/PosterScroller";
import { usePosterListRef } from "@/components/movie/sections/usePosterListRef";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";
import { useRowCardLayout } from "@/components/movie/useRowCardLayout";
import { BackStepPlace } from "@/components/navigation/useBackStepLink";
import type { PersonDetail } from "@/types/movie";
import { FilmCreditLine } from "./FilmCreditLine";
import { filmCaption, filmCaptionHeight, hasFilmCaptions } from "./filmCaption";

export function KnownFor({ person }: { person: PersonDetail }) {
  const headingId = useId();
  const { desktop, layout } = useRowCardLayout();
  const scroll = usePosterScroll(layout);
  const { listRef, attachList } = usePosterListRef(scroll.ref);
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
      <PosterRowArrows
        desktop={desktop}
        scroll={scroll}
        listRef={listRef}
        arrowTop={arrowTop}
      >
        <BackStepPlace value="known-for">
          <PosterScroller
            films={rankedFilms}
            listRef={attachList}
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
      </PosterRowArrows>
    </Box>
  );
}
