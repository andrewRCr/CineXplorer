import type { Ref } from "react";
import { Box, Button, Container, Spinner, Text } from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import type { CollapsibleTextHandle } from "@/components/core/CollapsibleText";
import {
  DetailLoadError,
  DetailNotFound,
  DetailPageState,
} from "@/components/layout/DetailPageState";
import { pageContainerProps } from "@/components/layout/pageContainer";
import type { CardGridHandle } from "@/components/movie/collection/shared/CardGrid";
import { BackToCollectionLink } from "@/components/navigation";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import { pressArea } from "@/theme/touch-target";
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
  const [searchParams] = useSearchParams();
  if (isPending) {
    return (
      <DetailPageState minH="60vh" backLinkRef={backLinkRef}>
        <Spinner size="xl" role="status" aria-label="Loading person" />
      </DetailPageState>
    );
  }

  if (isNotFound || !person) {
    const failed = error && !isNotFound;
    return (
      <DetailPageState minH="40vh" backLinkRef={backLinkRef}>
        {failed ? (
          <DetailLoadError
            kind="person"
            onRetry={onRetry}
            retryRef={retryRef}
          />
        ) : (
          <DetailNotFound kind="person" />
        )}
      </DetailPageState>
    );
  }

  return (
    <Container {...pageContainerProps} py={4}>
      <BackToCollectionLink searchParams={searchParams} ref={backLinkRef} />
      <PersonHeader person={person} biographyRef={biographyRef} />
      <KnownFor person={person} />
      <PersonFilms films={person.films} gridRef={filmGridRef} />
      {error && (
        <Box mt={4}>
          <Text role="status" mb={3}>
            Couldn't load this person.
          </Text>
          <Button ref={retryRef} size="sm" css={pressArea()} onClick={onRetry}>
            Try again
          </Button>
        </Box>
      )}
    </Container>
  );
}
