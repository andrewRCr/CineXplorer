import { useCallback, useLayoutEffect, useRef } from "react";
import { Heading, Spinner, Text } from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { DetailPageState } from "@/components/layout/DetailPageState";
import { FilmDetail } from "@/components/movie/detail/FilmDetail";
import { movieDetailQuery } from "@/lib/queries";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";

export default function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const filmId = Number(id);
  const {
    data: movie,
    error,
    isPending: isLoading,
  } = useQuery(movieDetailQuery(filmId));

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [filmId]);

  // each state of the page has its own Back link; focus on one as the next state of the same film replaces it moves
  // to the next one, unless something else has taken focus since. The link's router merges refs without cleanups,
  // so the ref hears of a link leaving as null, and of every render as the same link leaving and coming back.
  const backLink = useRef<HTMLAnchorElement | null>(null);
  const heldFocusFor = useRef<number | null>(null);
  const backLinkRef = useCallback(
    (link: HTMLAnchorElement | null) => {
      if (!link) {
        heldFocusFor.current =
          document.activeElement === backLink.current ? filmId : null;
        return;
      }
      if (link === backLink.current) heldFocusFor.current = null;
      backLink.current = link;
    },
    [filmId],
  );
  useLayoutEffect(() => {
    const film = heldFocusFor.current;
    heldFocusFor.current = null;
    const focused = document.activeElement;
    if (film === filmId && (!focused || focused === document.body))
      backLink.current?.focus();
  }, [filmId, isLoading, error, movie]);

  if (isLoading) {
    return (
      <DetailPageState minH="60vh" backLinkRef={backLinkRef}>
        <Spinner size="xl" />
      </DetailPageState>
    );
  }

  // check for non-404 errors first (actual errors)
  const is404 = getErrorStatus(error) === 404;

  if (error && !is404) {
    return (
      <DetailPageState minH="40vh" backLinkRef={backLinkRef}>
        <Heading as="h1" size="xl" mb={4}>
          Error Loading Movie
        </Heading>
        <Text color="on-muted">
          {error instanceof Error ? error.message : "Failed to load movie"}
        </Text>
      </DetailPageState>
    );
  }

  // 404 or no movie data - show not found
  if (is404 || !movie) {
    return (
      <DetailPageState minH="40vh" backLinkRef={backLinkRef}>
        <Heading as="h1" size="xl" mb={4}>
          Movie Not Found
        </Heading>
        <Text color="on-muted">
          The movie you're looking for doesn't exist or has been removed.
        </Text>
      </DetailPageState>
    );
  }

  return (
    <FilmDetail key={movie.tmdb_id} movie={movie} backLinkRef={backLinkRef} />
  );
}
