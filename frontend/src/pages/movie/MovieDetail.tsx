import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useState } from "react";
import { useLocation, useNavigationType, useParams } from "react-router";
import {
  DetailLoadError,
  DetailNotFound,
  DetailPageState,
} from "@/components/layout/DetailPageState";
import { isPageReturn } from "@/components/layout/usePageFade";
import { PageTitle } from "@/components/layout/PageTitle";
import { useDetailPageState } from "@/components/layout/useDetailPageState";
import { FilmDetail } from "@/components/movie/detail/FilmDetail";
import {
  clearFilmOpening,
  readFilmOpening,
} from "@/components/navigation/filmOpeningNote";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import { movieDetailQuery } from "@/lib/queries";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { filmPageTitles } from "@/utilities/pageTitle";
import { tmdbIdFrom } from "@/utilities/tmdbId";

export default function MovieDetail() {
  const { id } = useParams<{ id: string }>();
  const filmId = tmdbIdFrom(id);
  return <MovieDetailForId key={filmId} filmId={filmId} />;
}

function MovieDetailForId({ filmId }: { filmId: number }) {
  const [note] = useState(() => readFilmOpening(filmId));
  const navigation = useNavigationType();
  const location = useLocation();
  const state: unknown = location.state;
  const [returning] = useState(() => isPageReturn(navigation, state));
  const detail = useQuery(movieDetailQuery(filmId));
  const { data: movie, error, isPending, isFetchedAfterMount } = detail;
  const { backLinkRef, retryRef, onRetry } = useDetailPageState(filmId, detail);

  useLayoutEffect(() => {
    if (movie) clearFilmOpening(filmId);
  }, [filmId, location.key, movie]);

  // a missing film is authoritative, even if an earlier read found it
  const isNotFound =
    !Number.isSafeInteger(filmId) || getErrorStatus(error) === 404;

  if (!isNotFound && (movie || isPending)) {
    const title = movie?.title ?? note?.title;
    return (
      <PageTitle title={title?.trim() ? title : filmPageTitles.loading}>
        <BackStepPageName value={title}>
          <FilmDetail
            filmId={filmId}
            note={note}
            movie={movie}
            // "Try again" keeps the page that is open, where a new press on a film whose read failed opens it afresh
            fadeOnOpen={!returning && (Boolean(movie) || !isFetchedAfterMount)}
            backLinkRef={backLinkRef}
          />
        </BackStepPageName>
      </PageTitle>
    );
  }

  return isNotFound || !error ? (
    <PageTitle title={filmPageTitles.notFound}>
      <DetailPageState backLinkRef={backLinkRef}>
        <DetailNotFound kind="film" />
      </DetailPageState>
    </PageTitle>
  ) : (
    <PageTitle title={filmPageTitles.error}>
      <DetailPageState backLinkRef={backLinkRef}>
        <DetailLoadError kind="film" onRetry={onRetry} retryRef={retryRef} />
      </DetailPageState>
    </PageTitle>
  );
}
