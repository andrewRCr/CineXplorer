import { useRef, useState } from "react";
import { Box, Button, Heading, Separator, Text } from "@chakra-ui/react";
import { TextLink } from "@/components/common";
import type { MovieCardListControl } from "@/components/movie/MovieCardActions";
import {
  ArrangeMovieListDialog,
  OrderedMovieListError,
} from "@/components/movie/library/ArrangeMovieListDialog";
import LibraryGrid from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { MovieListSkipLink } from "@/components/movie/library/MovieListSkipLink";
import { OrderedMovieRow } from "@/components/movie/library/OrderedMovieRow";
import { watchlistSorts } from "@/components/movie/library/librarySort";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";

const joinNextUp = { kind: "join-next-up" } satisfies MovieCardListControl;
const poolId = "watchlist-pool";
const leaveNextUp = {
  kind: "leave",
  list: "next_up",
} satisfies MovieCardListControl;

function WatchlistNextUp({
  read,
}: {
  read: ReturnType<typeof useOrderedMovieList>;
}) {
  const films = read.data?.results ?? [];
  const [arranging, setArranging] = useState(false);
  const arrangeButton = useRef<HTMLButtonElement>(null);
  const feedback = <OrderedMovieListError list="next_up" read={read} />;

  return (
    <>
      {films.length > 0 ? (
        <>
          <MovieListSkipLink targetId={poolId}>
            Skip to the rest of your watchlist
          </MovieListSkipLink>
          <OrderedMovieRow
            title="Next Up"
            films={films}
            source="watchlist"
            editNextUpPlaces
            listControl={leaveNextUp}
            feedback={feedback}
            headerAction={
              films.length >= 2 && (
                <Button
                  ref={arrangeButton}
                  variant="outline"
                  size="sm"
                  aria-haspopup="dialog"
                  onClick={() => setArranging(true)}
                >
                  Arrange
                </Button>
              )
            }
          />
        </>
      ) : read.isError ? (
        <Box as="section" aria-label="Next Up">
          {feedback}
        </Box>
      ) : null}
      {(films.length > 0 || read.isError) && (
        <Separator my={4} borderColor="border-subtle-01" />
      )}
      <ArrangeMovieListDialog
        list="next_up"
        read={read}
        open={arranging}
        onOpenChange={setArranging}
        finalFocusEl={() => arrangeButton.current}
      />
    </>
  );
}

export default function Watchlist() {
  const { status } = useAuthContext() ?? {};
  const authenticated = status === "authenticated";
  const nextUp = useOrderedMovieList("next_up", authenticated);
  const aboveRef = useRef<HTMLDivElement>(null);
  const { sort, direction, value, onChange } = useLibrarySort(watchlistSorts);
  return (
    <Box py={4}>
      <Box ref={aboveRef}>
        <Heading as="h1" mb={4}>
          Watchlist
        </Heading>
        {authenticated && <WatchlistNextUp read={nextUp} />}
        <Box pb={4}>
          <LibrarySortSelect
            options={watchlistSorts}
            value={value}
            onChange={onChange}
          />
        </Box>
      </Box>
      <Box
        as="section"
        id={poolId}
        aria-label="Rest of your watchlist"
        tabIndex={-1}
        scrollMarginTop="var(--chakra-sizes-layout-navbar)"
      >
        <LibraryGrid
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
