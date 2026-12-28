import { memo } from "react";
import { Box, Button, Text } from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import { LIST_LEAVES_OUT } from "@/components/movie/cardMark";
import LibraryGrid, {
  type LibraryGridProps,
} from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { filmSorts } from "@/components/movie/library/librarySort";
import { calendarDate } from "@/components/movie/library/calendarDate";
import type { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { pressArea, pressAreaUnder } from "@/theme/touch-target";
import type { MovieListItem } from "@/types/movie";

function renderLastWatchedDate(movie: MovieListItem) {
  const lastLoggedOn = movie.user_movie_data?.last_logged_on;
  if (!lastLoggedOn) return null;

  const date = calendarDate(lastLoggedOn, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return (
    <Text
      as="span"
      role="group"
      aria-label={`Last watched ${date}`}
      display="inline-block"
      fontSize="xs"
      color="on-muted"
      whiteSpace="nowrap"
    >
      {date}
    </Text>
  );
}

const LibraryFilms = memo(function LibraryFilms({
  read,
  params,
  sorting: { sort, value, onChange },
  id,
  aboveRef,
  emptyFocusEl,
  waitForFirstLoad,
}: {
  read: LibraryGridProps["read"];
  params: LibraryGridProps["params"];
  sorting: ReturnType<typeof useLibrarySort>;
  id: string;
  aboveRef?: LibraryGridProps["aboveRef"];
  emptyFocusEl?: LibraryGridProps["emptyFocusEl"];
  waitForFirstLoad?: boolean;
}) {
  const [searchParams, setParams] = useSearchParams();
  const { liked = false, rated = false } = params;
  function toggle(field: "liked" | "rated", enabled: boolean) {
    const next = new URLSearchParams(searchParams);
    if (enabled) next.set(field, "true");
    else next.delete(field);
    void setParams(next, { replace: true });
  }
  function clearFilters() {
    const next = new URLSearchParams(searchParams);
    next.delete("liked");
    next.delete("rated");
    void setParams(next, { replace: true });
  }
  return (
    <Box as="section" id={id} aria-label="Films" tabIndex={-1}>
      <LibraryGrid
        heading={{
          title: "Watched",
          filters: (
            <>
              <Button
                variant="subtle"
                size="sm"
                css={pressArea()}
                selected={liked}
                aria-pressed={liked}
                onClick={() => toggle("liked", !liked)}
              >
                Liked
              </Button>
              <Button
                variant="subtle"
                size="sm"
                css={pressArea()}
                selected={rated}
                aria-pressed={rated}
                onClick={() => toggle("rated", !rated)}
              >
                Rated
              </Button>
            </>
          ),
          sort: (
            <LibrarySortSelect
              options={filmSorts}
              value={value}
              onChange={onChange}
            />
          ),
        }}
        params={params}
        read={read}
        source="library"
        leftOutMarks={LIST_LEAVES_OUT.library}
        errorMessage="Couldn't load your films."
        aboveRef={aboveRef}
        emptyFocusEl={emptyFocusEl}
        waitForFirstLoad={waitForFirstLoad}
        empty={
          (liked || rated) && (
            <Box>
              <Text>No films match</Text>
              <Button
                variant="subtle"
                css={pressAreaUnder("{sizes.10}")}
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            </Box>
          )
        }
        cellFooter={sort === "watched" ? renderLastWatchedDate : undefined}
      />
    </Box>
  );
});

export default LibraryFilms;
