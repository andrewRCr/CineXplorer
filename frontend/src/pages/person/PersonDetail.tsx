import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { useDetailPageState } from "@/components/layout/useDetailPageState";
import { PersonPage } from "@/components/person/PersonPage";
import { personDetailQuery } from "@/lib/queries";

export default function PersonDetail() {
  const { id } = useParams<{ id: string }>();
  const personId = Number(id);
  const detail = useQuery(personDetailQuery(personId));
  const backLinkRef = useDetailPageState(personId, detail);

  return (
    <PersonPage
      key={personId}
      person={detail.data}
      error={detail.error}
      isPending={detail.isPending}
      backLinkRef={backLinkRef}
    />
  );
}
