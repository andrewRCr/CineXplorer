import { memo, useMemo, useRef } from "react";
import { Box, Text } from "@chakra-ui/react";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import { LIST_LEAVES_OUT } from "@/components/movie/cardMark";
import LibraryGrid, {
  type LibraryGridProps,
} from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { OrderedListPicker } from "@/components/movie/library/OrderedListPicker";
import { OrderedMovieListSection } from "@/components/movie/library/OrderedMovieListSection";
import { watchlistSorts } from "@/components/movie/library/librarySort";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { FilmPageContent, FilmPageEmpty } from "./FilmPageContent";
import { useEmptyFilmPage } from "./useEmptyFilmPage";
import { useFilmPagePicker } from "./useFilmPagePicker";

const joinNextUp = { kind: "join-next-up" } satisfies MovieCardListControl;
const poolId = "watchlist-pool";

export default function Watchlist() {
  const { status } = useAuthContext() ?? {};
  const authenticated = status === "authenticated";
  const nextUp = useOrderedMovieList("next_up", authenticated);
  const heading = useRef<HTMLHeadingElement>(null);
  const aboveRef = useRef<HTMLDivElement>(null);
  const sorting = useLibrarySort(watchlistSorts);
  const { sort, direction } = sorting;
  const params = useMemo(
    () => ({ watchlist: true, next_up: false, sort, direction }),
    [sort, direction],
  );
  const later = useLibraryGridRead(params);
  const showEmpty = useEmptyFilmPage(authenticated, nextUp, later);
  const { getAddField, getAddHandoff, openAddField, picker, revealFilm } =
    useFilmPagePicker(nextUp, later);
  const addFilm = (
    <OrderedListPicker list="next_up" read={nextUp} {...picker} alwaysOpen />
  );

  return (
    <FilmPageContent
      title="Watchlist"
      heading={heading}
      showEmpty={showEmpty}
      getAddField={getAddField}
      getAddHandoff={getAddHandoff}
      openAddField={openAddField}
      empty={
        <FilmPageEmpty title="Your watchlist is empty" action={addFilm}>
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
            picker={picker}
            getAddField={getAddField}
            revealFilm={revealFilm}
          />
        )}
      </Box>
      <WatchlistPool
        params={params}
        read={later}
        sorting={sorting}
        aboveRef={aboveRef}
        emptyFocusEl={getAddField}
        waitForFirstLoad={
          status === "resolving" || (authenticated && !nextUp.isFetched)
        }
        hasNextUp={!!nextUp.data?.results?.length}
      />
    </FilmPageContent>
  );
}

const WatchlistPool = memo(function WatchlistPool({
  params,
  read,
  sorting: { value, onChange },
  aboveRef,
  emptyFocusEl,
  waitForFirstLoad,
  hasNextUp,
}: {
  params: LibraryGridProps["params"];
  read: LibraryGridProps["read"];
  sorting: ReturnType<typeof useLibrarySort>;
  aboveRef: LibraryGridProps["aboveRef"];
  emptyFocusEl: LibraryGridProps["emptyFocusEl"];
  waitForFirstLoad: boolean;
  hasNextUp: boolean;
}) {
  return (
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
        read={read}
        source="watchlist"
        leftOutMarks={LIST_LEAVES_OUT.watchlist}
        listControl={joinNextUp}
        errorMessage="Couldn't load your watchlist."
        aboveRef={aboveRef}
        emptyFocusEl={emptyFocusEl}
        waitForFirstLoad={waitForFirstLoad}
        empty={
          hasNextUp && <Text>Films you add to your watchlist land here.</Text>
        }
      />
    </Box>
  );
});
