import type { UseQueryResult } from "@tanstack/react-query";
import type { MovieListResponse } from "@/types/movie";
import { Box } from "@chakra-ui/react";
import { useRowCardLayout } from "@/components/movie/useRowCardLayout";
import { LIST_LEAVES_OUT } from "@/components/movie/cardMark";
import { FilmSection } from "@/components/movie/sections/FilmSection";
import { LargeFilmCard } from "@/components/movie/sections/LargeFilmCard";
import {
  PosterScroller,
  PosterScrollButtons,
} from "@/components/movie/sections/PosterScroller";
import { usePosterScroll } from "@/components/movie/sections/usePosterScroll";

export function WatchlistSection({
  result,
}: {
  result: UseQueryResult<MovieListResponse>;
}) {
  const films = result.data?.results ?? [];
  const [first, ...rest] = films;
  const { layout } = useRowCardLayout();
  const scroll = usePosterScroll(layout);
  return (
    <FilmSection
      title="Your watchlist"
      seeAll="/watchlist"
      result={result}
      films={films}
      placeholder={
        <PosterScroller
          films={[]}
          listRef={scroll.ref}
          count={scroll.count}
          loading
        />
      }
      controls={
        rest.length > 0 ? <PosterScrollButtons scroll={scroll} /> : undefined
      }
    >
      {first && <LargeFilmCard film={first} />}
      {rest.length > 0 && (
        <Box mt={4}>
          <PosterScroller
            films={rest}
            source="home"
            listRef={scroll.ref}
            leftOutMarks={LIST_LEAVES_OUT.homeWatchlist}
          />
        </Box>
      )}
    </FilmSection>
  );
}
