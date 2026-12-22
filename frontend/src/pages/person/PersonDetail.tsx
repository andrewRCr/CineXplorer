import { useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import type { PrepareLanding } from "@/components/layout/useDetailLanding";
import type { CardGridHandle } from "@/components/movie/collection/shared/CardGrid";
import { useDetailPageState } from "@/components/layout/useDetailPageState";
import { PersonPage } from "@/components/person/PersonPage";
import { personDetailQuery } from "@/lib/queries";

export default function PersonDetail() {
  const { id } = useParams<{ id: string }>();
  const personId = Number(id);
  const detail = useQuery(personDetailQuery(personId));
  const filmGrid = useRef<CardGridHandle>(null);
  const prepareLanding = useCallback<PrepareLanding>(
    (place, id, top) =>
      place === "films" && (filmGrid.current?.scrollToFilm(id, top) ?? false),
    [],
  );
  const backLinkRef = useDetailPageState(personId, detail, prepareLanding);

  return (
    <PersonPage
      key={personId}
      person={detail.data}
      error={detail.error}
      isPending={detail.isPending}
      backLinkRef={backLinkRef}
      filmGridRef={filmGrid}
    />
  );
}
