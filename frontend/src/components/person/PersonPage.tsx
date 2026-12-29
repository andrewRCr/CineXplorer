import { useCallback, useLayoutEffect, useMemo, useRef, type Ref } from "react";
import {
  Box,
  Button,
  Container,
  mergeRefs,
  Spinner,
  Text,
} from "@chakra-ui/react";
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
  const backLink = useRef<HTMLAnchorElement>(null);
  const attachBackLink = useMemo(
    () => mergeRefs(backLinkRef, backLink),
    [backLinkRef],
  );
  const contentHadFocus = useRef(false);
  const loadedRef = useCallback(
    (container: HTMLDivElement | null) => () => {
      contentHadFocus.current =
        container?.contains(document.activeElement) ?? false;
    },
    [],
  );

  useLayoutEffect(() => {
    if (!isNotFound || !contentHadFocus.current) return;
    contentHadFocus.current = false;
    if (document.activeElement === document.body) backLink.current?.focus();
  }, [isNotFound]);

  if (isPending) {
    return (
      <DetailPageState minH="60vh" backLinkRef={attachBackLink}>
        <Spinner size="xl" role="status" aria-label="Loading person" />
      </DetailPageState>
    );
  }

  if (isNotFound || !person) {
    const failed = error && !isNotFound;
    return (
      <DetailPageState minH="40vh" backLinkRef={attachBackLink}>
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
    <Container {...pageContainerProps} py={4} ref={loadedRef}>
      <BackToCollectionLink searchParams={searchParams} ref={attachBackLink} />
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
