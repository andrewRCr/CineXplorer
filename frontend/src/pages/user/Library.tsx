import { useMemo, useRef } from "react";
import { Box } from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import { LibraryLogButton } from "@/components/movie/library/LibraryLogButton";
import { OrderedListPicker } from "@/components/movie/library/OrderedListPicker";
import { OrderedMovieListSection } from "@/components/movie/library/OrderedMovieListSection";
import { filmSorts } from "@/components/movie/library/librarySort";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useLibraryGridRead } from "@/hooks/movie/useLibraryGridRead";
import { useLibrarySort } from "@/hooks/movie/useLibrarySort";
import { useOrderedMovieList } from "@/hooks/movie/useListMove";
import { FilmPageContent, FilmPageEmpty } from "./FilmPageContent";
import LibraryFilms from "./LibraryFilms";
import { useEmptyFilmPage } from "./useEmptyFilmPage";
import { useFilmPagePicker } from "./useFilmPagePicker";

const filmsId = "library-films";

export default function Library() {
  const { status } = useAuthContext() ?? {};
  const authenticated = status === "authenticated";
  const favorites = useOrderedMovieList("favorites", authenticated);
  const heading = useRef<HTMLHeadingElement>(null);
  const aboveRef = useRef<HTMLDivElement>(null);
  const [searchParams] = useSearchParams();
  const liked = searchParams.get("liked") === "true";
  const rated = searchParams.get("rated") === "true";
  const sorting = useLibrarySort(filmSorts);
  const { sort, direction } = sorting;
  const params = useMemo(
    () => ({
      watched: true,
      liked: liked || undefined,
      rated: rated || undefined,
      sort,
      direction,
    }),
    [direction, liked, rated, sort],
  );
  const watched = useLibraryGridRead(params);
  const showEmpty = useEmptyFilmPage(
    authenticated && !liked && !rated,
    favorites,
    watched,
  );
  const returnFocus = () => heading.current;
  const { getAddField, getAddHandoff, openAddField, picker, revealFilm } =
    useFilmPagePicker(favorites, watched);
  const addFilm = (
    <OrderedListPicker
      list="favorites"
      read={favorites}
      {...picker}
      alwaysOpen
    />
  );

  return (
    <FilmPageContent
      title="Library"
      heading={heading}
      showEmpty={showEmpty}
      getAddField={getAddField}
      getAddHandoff={getAddHandoff}
      openAddField={openAddField}
      empty={
        <FilmPageEmpty
          title="Your Library is empty"
          action={
            <>
              <LibraryLogButton returnFocus={returnFocus} />
              {addFilm}
            </>
          }
        >
          Films you watch land here. Add a favorite, log a film, or explore
          films to find one.
        </FilmPageEmpty>
      }
    >
      <Box ref={aboveRef}>
        {authenticated && (
          <OrderedMovieListSection
            list="favorites"
            title="Favorites"
            read={favorites}
            source="library"
            skipTargetId={filmsId}
            skipLabel="Skip to your films"
            picker={picker}
            getAddField={getAddField}
            revealFilm={revealFilm}
          />
        )}
      </Box>
      <LibraryFilms
        id={filmsId}
        read={watched}
        params={params}
        sorting={sorting}
        aboveRef={aboveRef}
        emptyFocusEl={getAddField}
        waitForFirstLoad={
          status === "resolving" || (authenticated && !favorites.isFetched)
        }
      />
    </FilmPageContent>
  );
}
