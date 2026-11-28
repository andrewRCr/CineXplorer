import { useRef } from "react";
import { Box, Text } from "@chakra-ui/react";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import LibraryGrid from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { OrderedMovieListSection } from "@/components/movie/library/OrderedMovieListSection";
import { watchlistSorts } from "@/components/movie/library/librarySort";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { FilmPageContent, FilmPageEmpty } from "./FilmPageContent";
import { useEmptyFilmPage } from "./useEmptyFilmPage";

const joinNextUp = { kind: "join-next-up" } satisfies MovieCardListControl;
const poolId = "watchlist-pool";

export default function Watchlist() {
  const { status } = useAuthContext() ?? {};
  const authenticated = status === "authenticated";
  const nextUp = useOrderedMovieList("next_up", authenticated);
  const heading = useRef<HTMLHeadingElement>(null);
  const aboveRef = useRef<HTMLDivElement>(null);
  const { sort, direction, value, onChange } = useLibrarySort(watchlistSorts);
  const params = { watchlist: true, next_up: false, sort, direction };
  const later = useLibraryGridRead(params);
  const showEmpty = useEmptyFilmPage(authenticated, nextUp, later);

  return (
    <FilmPageContent
      title="Watchlist"
      heading={heading}
      showEmpty={showEmpty}
      empty={
        <FilmPageEmpty title="Your watchlist is empty">
          Add a film you want to see, or explore films to find one.
        </FilmPageEmpty>
      }
    >
      <Box ref={aboveRef}>
        {authenticated && (
          <OrderedMovieListSection
            list="next_up"
            title="Next Up"
            read={nextUp}
            source="watchlist"
            skipTargetId={poolId}
            skipLabel="Skip to the rest of your watchlist"
            returnFocus={() => heading.current}
          />
        )}
      </Box>
      <Box
        as="section"
        id={poolId}
        aria-label="Rest of your watchlist"
        tabIndex={-1}
        scrollMarginTop="var(--chakra-sizes-layout-navbar)"
      >
        <LibraryGrid
          heading={{
            title: "Later",
            sort: (
              <LibrarySortSelect
                options={watchlistSorts}
                value={value}
                onChange={onChange}
              />
            ),
          }}
          params={params}
          read={later}
          source="watchlist"
          listControl={joinNextUp}
          errorMessage="Couldn't load your watchlist."
          aboveRef={aboveRef}
          waitForFirstLoad={
            status === "resolving" || (authenticated && !nextUp.isFetched)
          }
          empty={
            !!nextUp.data?.results?.length && (
              <Text>Films you add to your watchlist land here.</Text>
            )
          }
        />
      </Box>
    </FilmPageContent>
  );
}
