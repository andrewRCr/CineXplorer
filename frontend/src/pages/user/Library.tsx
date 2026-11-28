import { useRef } from "react";
import { Box, Heading } from "@chakra-ui/react";
import { OrderedMovieListSection } from "@/components/movie/library/OrderedMovieListSection";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import LibraryFilms from "./LibraryFilms";

const filmsId = "library-films";

export default function Library() {
  const { status } = useAuthContext() ?? {};
  const authenticated = status === "authenticated";
  const favorites = useOrderedMovieList("favorites", authenticated);
  const heading = useRef<HTMLHeadingElement>(null);
  const aboveRef = useRef<HTMLDivElement>(null);
  return (
    <Box py={4}>
      <Box ref={aboveRef}>
        <Heading as="h1" mb={4} tabIndex={-1} ref={heading}>
          Library
        </Heading>
        {authenticated && (
          <OrderedMovieListSection
            list="favorites"
            title="Favorites"
            read={favorites}
            source="library"
            skipTargetId={filmsId}
            skipLabel="Skip to your films"
          />
        )}
      </Box>
      <LibraryFilms
        id={filmsId}
        returnFocus={() => heading.current}
        aboveRef={aboveRef}
        waitForFirstLoad={
          status === "resolving" || (authenticated && !favorites.isFetched)
        }
      />
    </Box>
  );
}
