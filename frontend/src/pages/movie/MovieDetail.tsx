import { Heading, Spinner, Text } from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { DetailPageState } from "@/components/layout/DetailPageState";
import { useDetailPageState } from "@/components/layout/useDetailPageState";
import { FilmDetail } from "@/components/movie/detail/FilmDetail";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import { movieDetailQuery } from "@/lib/queries";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";

export default function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const filmId = Number(id);
  const detail = useQuery(movieDetailQuery(filmId));
  const { data: movie, error, isPending: isLoading } = detail;
  const backLinkRef = useDetailPageState(filmId, detail);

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
    <BackStepPageName value={movie.title}>
      <FilmDetail key={movie.tmdb_id} movie={movie} backLinkRef={backLinkRef} />
    </BackStepPageName>
  );
}
