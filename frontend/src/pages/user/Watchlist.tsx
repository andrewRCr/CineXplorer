import { useRef } from "react";
import { Box, Text } from "@chakra-ui/react";
import { TextLink } from "@/components/common";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import LibraryGrid from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { OrderedMovieListSection } from "@/components/movie/library/OrderedMovieListSection";
import { watchlistSorts } from "@/components/movie/library/librarySort";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { FilmPageHeading } from "./FilmPageHeading";

const joinNextUp = { kind: "join-next-up" } satisfies MovieCardListControl;
const poolId = "watchlist-pool";
export default function Watchlist() {
  const { status } = useAuthContext() ?? {};
  const authenticated = status === "authenticated";
  const nextUp = useOrderedMovieList("next_up", authenticated);
  const aboveRef = useRef<HTMLDivElement>(null);
  const { sort, direction, value, onChange } = useLibrarySort(watchlistSorts);
  return (
    <Box py={4}>
      <Box ref={aboveRef}>
        <FilmPageHeading>Watchlist</FilmPageHeading>
        {authenticated && (
          <OrderedMovieListSection
            list="next_up"
            title="Next Up"
            read={nextUp}
            source="watchlist"
            skipTargetId={poolId}
            skipLabel="Skip to the rest of your watchlist"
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
          params={{ watchlist: true, next_up: false, sort, direction }}
          source="watchlist"
          listControl={joinNextUp}
          errorMessage="Couldn't load your watchlist."
          aboveRef={aboveRef}
          waitForFirstLoad={
            status === "resolving" || (authenticated && !nextUp.isFetched)
          }
          empty={
            <Box>
              <Text>Your watchlist is empty</Text>
              <TextLink to="/browse">Explore films</TextLink>
            </Box>
          }
        />
      </Box>
    </Box>
  );
}
