import { useQuery, type QueryKey } from "@tanstack/react-query";
import { useRowCardLayout } from "@/components/movie/useRowCardLayout";
import { FilmSection, type FilmQuery } from "./FilmSection";
import { PosterRowArrows } from "./PosterRowArrows";
import { PosterScroller } from "./PosterScroller";
import { usePosterListRef } from "./usePosterListRef";
import { usePosterScroll } from "./usePosterScroll";

export function PosterRowSection<Key extends QueryKey>({
  title,
  seeAll,
  query,
}: {
  title: string;
  seeAll?: string;
  query: FilmQuery<Key>;
}) {
  const result = useQuery(query);
  const films = result.data?.results ?? [];
  const { desktop, layout } = useRowCardLayout();
  const scroll = usePosterScroll(layout);
  const { listRef, attachList } = usePosterListRef(scroll.ref);
  return (
    <FilmSection
      title={title}
      seeAll={seeAll}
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
    >
      <PosterRowArrows desktop={desktop} scroll={scroll} listRef={listRef}>
        <PosterScroller
          films={films}
          listRef={attachList}
          listLabel={title}
          source="home"
        />
      </PosterRowArrows>
    </FilmSection>
  );
}
