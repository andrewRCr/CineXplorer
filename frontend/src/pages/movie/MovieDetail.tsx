import { Spinner } from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import {
  DetailLoadError,
  DetailNotFound,
  DetailPageState,
} from "@/components/layout/DetailPageState";
import { PageTitle } from "@/components/layout/PageTitle";
import { useDetailPageState } from "@/components/layout/useDetailPageState";
import { FilmDetail } from "@/components/movie/detail/FilmDetail";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import { movieDetailQuery } from "@/lib/queries";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { filmPageTitles } from "@/utilities/pageTitle";
import { tmdbIdFrom } from "@/utilities/tmdbId";

export default function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const filmId = tmdbIdFrom(id);
  const detail = useQuery(movieDetailQuery(filmId));
  const { data: movie, error, isPending: isLoading } = detail;
  const { backLinkRef, retryRef, onRetry } = useDetailPageState(filmId, detail);

  if (isLoading) {
    return (
      <PageTitle title={filmPageTitles.loading}>
        <DetailPageState minH="60vh" backLinkRef={backLinkRef}>
          <Spinner size="xl" />
        </DetailPageState>
      </PageTitle>
    );
  }

  // an ID that isn't a number is never read
  const isNotFound =
    !Number.isSafeInteger(filmId) || getErrorStatus(error) === 404;

  if (error && !isNotFound) {
    return (
      <PageTitle title={filmPageTitles.error}>
        <DetailPageState minH="40vh" backLinkRef={backLinkRef}>
          <DetailLoadError kind="film" onRetry={onRetry} retryRef={retryRef} />
        </DetailPageState>
      </PageTitle>
    );
  }

  if (isNotFound || !movie) {
    return (
      <PageTitle title={filmPageTitles.notFound}>
        <DetailPageState minH="40vh" backLinkRef={backLinkRef}>
          <DetailNotFound kind="film" />
        </DetailPageState>
      </PageTitle>
    );
  }

  return (
    <PageTitle
      title={movie.title.trim() ? movie.title : filmPageTitles.loading}
    >
      <BackStepPageName value={movie.title}>
        <FilmDetail
          key={movie.tmdb_id}
          movie={movie}
          backLinkRef={backLinkRef}
        />
      </BackStepPageName>
    </PageTitle>
  );
}
