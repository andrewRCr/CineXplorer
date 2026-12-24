import { useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import type { CollapsibleTextHandle } from "@/components/core/CollapsibleText";
import type { PrepareLanding } from "@/components/layout/useDetailLanding";
import { PageTitle } from "@/components/layout/PageTitle";
import { useDetailPageState } from "@/components/layout/useDetailPageState";
import type { CardGridHandle } from "@/components/movie/collection/shared/CardGrid";
import { PersonPage } from "@/components/person/PersonPage";
import { personDetailQuery } from "@/lib/queries";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { personPageTitles } from "@/utilities/pageTitle";

export default function PersonDetail() {
  const { id } = useParams<{ id: string }>();
  // Number would read other forms, such as "0x1" or a blank, as somebody's ID
  const personId = /^\d+$/.test(id ?? "") ? Number(id) : NaN;
  const detail = useQuery(personDetailQuery(personId));
  const filmGrid = useRef<CardGridHandle>(null);
  const biography = useRef<CollapsibleTextHandle>(null);
  const prepareLanding = useCallback<PrepareLanding>((place, id, top) => {
    if (place === "biography")
      return biography.current?.openIfClamped() ?? false;
    return (
      place === "films" && (filmGrid.current?.scrollToFilm(id, top) ?? false)
    );
  }, []);
  const { backLinkRef, retryRef, onRetry } = useDetailPageState(
    personId,
    detail,
    prepareLanding,
  );
  const { data: person, error, isPending } = detail;
  // an ID that isn't a number is never read
  const isNotFound =
    !Number.isSafeInteger(personId) || getErrorStatus(error) === 404;
  let title = personPageTitles.loading;
  if (!isPending) {
    if (error) {
      title = isNotFound ? personPageTitles.notFound : personPageTitles.error;
    } else {
      title = person?.name ?? personPageTitles.notFound;
    }
  }

  return (
    <PageTitle title={title}>
      <PersonPage
        key={personId}
        person={person}
        error={error}
        isPending={isPending}
        isNotFound={isNotFound}
        onRetry={onRetry}
        retryRef={retryRef}
        backLinkRef={backLinkRef}
        filmGridRef={filmGrid}
        biographyRef={biography}
      />
    </PageTitle>
  );
}
