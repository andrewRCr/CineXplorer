import { Box, Heading, Separator, Text } from "@chakra-ui/react";
import { TextLink } from "@/components/common";
import LibraryGrid from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { OrderedMovieRow } from "@/components/movie/library/OrderedMovieRow";
import { watchlistSorts } from "@/components/movie/library/librarySort";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";

function WatchlistNextUp() {
  const { data } = useOrderedMovieList("next_up");
  const films = data?.results ?? [];
  if (!films.length) return null;
  return (
    <>
      <OrderedMovieRow
        title="Next Up"
        films={films}
        source="watchlist"
        editNextUpPlaces
      />
      <Separator my={4} borderColor="border-subtle-01" />
    </>
  );
}

export default function Watchlist() {
  const { status } = useAuthContext() ?? {};
  const { sort, direction, value, onChange } = useLibrarySort(watchlistSorts);
  return (
    <Box py={4}>
      <Heading as="h1" mb={4}>
        Watchlist
      </Heading>
      {status === "authenticated" && <WatchlistNextUp />}
      <Box mb={4}>
        <LibrarySortSelect
          options={watchlistSorts}
          value={value}
          onChange={onChange}
        />
      </Box>
      <LibraryGrid
        params={{ watchlist: true, next_up: false, sort, direction }}
        source="watchlist"
        errorMessage="Couldn't load your watchlist."
        empty={
          <Box>
            <Text>Your watchlist is empty</Text>
            <TextLink to="/browse">Explore films</TextLink>
          </Box>
        }
      />
    </Box>
  );
}
