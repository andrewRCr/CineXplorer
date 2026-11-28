import { useRef } from "react";
import { Box } from "@chakra-ui/react";
import { OrderedMovieListSection } from "@/components/movie/library/OrderedMovieListSection";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { FilmPageHeading } from "./FilmPageHeading";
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
        <FilmPageHeading ref={heading}>Library</FilmPageHeading>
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
