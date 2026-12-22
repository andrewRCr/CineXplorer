import type { Ref } from "react";
import { Box, Container, Heading, Spinner, Text } from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import type { CollapsibleTextHandle } from "@/components/core/CollapsibleText";
import { DetailPageState } from "@/components/layout/DetailPageState";
import { pageContainerProps } from "@/components/layout/pageContainer";
import type { CardGridHandle } from "@/components/movie/collection/shared/CardGrid";
import { BackToCollectionLink } from "@/components/navigation";
import { BackStepPageName } from "@/components/navigation/useBackStepLink";
import { clearOfTheBar, ringRoom } from "@/theme/scroll-margin";
import type { PersonDetail } from "@/types/movie";
import { getErrorMessage, getErrorStatus } from "@/utilities/axiosErrorUtils";
import { KnownFor } from "./KnownFor";
import { PersonHeader } from "./PersonHeader";
import { PersonFilms } from "./PersonFilms";

interface PersonPageProps {
  person: PersonDetail | undefined;
  error: Error | null;
  isPending: boolean;
  backLinkRef: Ref<HTMLAnchorElement>;
  filmGridRef?: Ref<CardGridHandle>;
  biographyRef?: Ref<CollapsibleTextHandle>;
}

export function PersonPage(props: PersonPageProps) {
  return (
    <Box
      w="full"
      flex="1"
      css={{
        "& :is(a, button, [tabindex])": {
          scrollMarginTop: clearOfTheBar,
          scrollMarginBottom: ringRoom,
        },
      }}
    >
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

  const isNotFound = getErrorStatus(error) === 404;
  if (error || !person) {
    const failed = error && !isNotFound;
    return (
      <DetailPageState minH="40vh" backLinkRef={backLinkRef}>
        <Heading as="h1" size="xl" mb={4}>
          {failed ? "Error Loading Person" : "Person Not Found"}
        </Heading>
        <Text color="on-muted">
          {failed
            ? getErrorMessage(error)
            : "The person you're looking for doesn't exist or has been removed."}
        </Text>
      </DetailPageState>
    );
  }

  return (
    <Container {...pageContainerProps} py={4}>
      <BackToCollectionLink searchParams={searchParams} ref={backLinkRef} />
      <PersonHeader person={person} biographyRef={biographyRef} />
      <KnownFor person={person} />
      <PersonFilms films={person.films} gridRef={filmGridRef} />
    </Container>
  );
}
