import { Box, Button, HStack, Text } from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import { TextLink } from "@/components/common";
import LibraryGrid, {
  type LibraryGridProps,
} from "@/components/movie/library/LibraryGrid";
import LibrarySortSelect from "@/components/movie/library/LibrarySortSelect";
import { filmSorts } from "@/components/movie/library/librarySort";
import { calendarDate } from "@/components/movie/library/calendarDate";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { LibraryLogButton } from "@/components/movie/library/LibraryLogButton";

export default function LibraryFilms({
  returnFocus,
  id,
  aboveRef,
  waitForFirstLoad,
}: {
  returnFocus: () => HTMLElement | null;
  id?: string;
  aboveRef?: LibraryGridProps["aboveRef"];
  waitForFirstLoad?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const liked = params.get("liked") === "true";
  const rated = params.get("rated") === "true";
  const { sort, direction, value, onChange } = useLibrarySort(filmSorts);
  function toggle(field: "liked" | "rated", enabled: boolean) {
    const next = new URLSearchParams(params);
    if (enabled) next.set(field, "true");
    else next.delete(field);
    void setParams(next, { replace: true });
  }
  function clearFilters() {
    const next = new URLSearchParams(params);
    next.delete("liked");
    next.delete("rated");
    void setParams(next, { replace: true });
  }
  return (
    <Box
      as="section"
      id={id}
      aria-label="Films"
      tabIndex={-1}
      scrollMarginTop="var(--chakra-sizes-layout-navbar)"
    >
      <LibraryGrid
        heading={{
          title: "Watched",
          filters: (
            <>
              <Button
                variant="subtle"
                size="sm"
                selected={liked}
                aria-pressed={liked}
                onClick={() => toggle("liked", !liked)}
              >
                Liked
              </Button>
              <Button
                variant="subtle"
                size="sm"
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
        params={{
          watched: true,
          liked: liked || undefined,
          rated: rated || undefined,
          sort,
          direction,
        }}
        source="library"
        errorMessage="Couldn't load your films."
        aboveRef={aboveRef}
        waitForFirstLoad={waitForFirstLoad}
        empty={
          liked || rated ? (
            <Box>
              <Text>No films match</Text>
              <Button variant="subtle" onClick={clearFilters}>
                Clear filters
              </Button>
            </Box>
          ) : (
            <Box>
              <Text>Your Library is empty</Text>
              <HStack gap={3} mt={2}>
                <TextLink to="/browse">Explore films</TextLink>
                <LibraryLogButton returnFocus={returnFocus} />
              </HStack>
            </Box>
          )
        }
        cellFooter={(movie) =>
          movie.user_movie_data?.last_logged_on ? (
            <Text fontSize="xs" color="on-muted" whiteSpace="nowrap">
              Last watched{" "}
              {calendarDate(movie.user_movie_data.last_logged_on, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </Text>
          ) : null
        }
      />
    </Box>
  );
}
