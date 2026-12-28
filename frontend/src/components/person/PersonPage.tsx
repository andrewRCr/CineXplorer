import type { Ref } from "react";
import { Box } from "@chakra-ui/react";
import type { CollapsibleTextHandle } from "@/components/core/CollapsibleText";
import {
  DetailLoadError,
  DetailNotFound,
  DetailPageFrame,
  DetailPageNotice,
} from "@/components/layout/DetailPageState";
import LoadingContent from "@/components/layout/LoadingContent";
import { HeldPageContent } from "@/components/layout/PageFade";
import type { CardGridHandle } from "@/components/movie/collection/shared/CardGrid";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import type { PersonDetail } from "@/types/movie";
import { KnownFor } from "./KnownFor";
import { PersonHeader } from "./PersonHeader";
import { PersonFilms } from "./PersonFilms";

interface PersonPageProps {
  person: PersonDetail | undefined;
  error: Error | null;
  isPending: boolean;
  isNotFound: boolean;
  onRetry: () => void;
  retryRef: Ref<HTMLButtonElement>;
  backLinkRef: Ref<HTMLAnchorElement>;
  filmGridRef?: Ref<CardGridHandle>;
  biographyRef?: Ref<CollapsibleTextHandle>;
}

export function PersonPage(props: PersonPageProps) {
  return (
    <Box w="full" flex="1">
      <BackStepPageName value={props.person?.name}>
        <PersonPageContent {...props} />
      </BackStepPageName>
    </Box>
  );
}

function PersonPageContent({
  person,
  error,
  isPending,
  isNotFound,
  onRetry,
  retryRef,
  backLinkRef,
  filmGridRef,
  biographyRef,
}: PersonPageProps) {
  return (
    <DetailPageFrame backLinkRef={backLinkRef}>
      <HeldPageContent>
        {isPending ? (
          <LoadingContent message="Loading person" showMessage={false} />
        ) : error || !person ? (
          <DetailPageNotice>
            {error && !isNotFound ? (
              <DetailLoadError
                kind="person"
                onRetry={onRetry}
                retryRef={retryRef}
              />
            ) : (
              <DetailNotFound kind="person" />
            )}
          </DetailPageNotice>
        ) : (
          <>
            <PersonHeader person={person} biographyRef={biographyRef} />
            <KnownFor person={person} />
            <PersonFilms films={person.films} gridRef={filmGridRef} />
          </>
        )}
      </HeldPageContent>
    </DetailPageFrame>
  );
}
