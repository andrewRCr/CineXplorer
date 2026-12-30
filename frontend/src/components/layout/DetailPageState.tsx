import { Box, Button, Container, Heading, Text } from "@chakra-ui/react";
import { useContext, type ReactNode, type Ref } from "react";
import { useSearchParams } from "react-router";
import { BackToCollectionLink } from "@/components/navigation";
import { pressArea } from "@/theme/touch-target";
import LoadingContent from "./LoadingContent";
import { pageContainerProps } from "./pageContainer";
import { ShownWhileWaiting } from "./usePageFade";

type DetailPageStateProps = {
  backLinkRef?: Ref<HTMLAnchorElement>;
} & (
  | { waitingFor: string; children?: never }
  | { waitingFor?: never; children: ReactNode }
);

export function DetailPageState({
  children,
  waitingFor,
  backLinkRef,
}: DetailPageStateProps) {
  return (
    <DetailPageFrame backLinkRef={backLinkRef}>
      {waitingFor ? (
        <LoadingContent message={waitingFor} showMessage={false} />
      ) : (
        <DetailPageNotice>{children}</DetailPageNotice>
      )}
    </DetailPageFrame>
  );
}

export function DetailPageFrame({
  backLinkRef,
  children,
}: {
  backLinkRef?: Ref<HTMLAnchorElement>;
  children: ReactNode;
}) {
  const [searchParams] = useSearchParams();
  const shownWhileWaiting = useContext(ShownWhileWaiting);

  return (
    <Container {...pageContainerProps} flex="1" py={4}>
      <Box ref={shownWhileWaiting}>
        <BackToCollectionLink searchParams={searchParams} ref={backLinkRef} />
      </Box>
      {children}
    </Container>
  );
}

export function DetailPageNotice({ children }: { children: ReactNode }) {
  return (
    <Box
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      minH="40vh"
    >
      {children}
    </Box>
  );
}

type DetailKind = "film" | "person";

interface DetailLoadErrorProps {
  kind: DetailKind;
  onRetry: () => void;
  retryRef: Ref<HTMLButtonElement>;
}

/** a film or person that couldn't be read, with a button that reads it again */
export function DetailLoadError({
  kind,
  onRetry,
  retryRef,
}: DetailLoadErrorProps) {
  return (
    <>
      <Heading as="h1" size="xl" mb={4}>
        Couldn't load this {kind}.
      </Heading>
      <Button ref={retryRef} size="sm" css={pressArea()} onClick={onRetry}>
        Try again
      </Button>
    </>
  );
}

/** a film or person that isn't there, so there is nothing to read again */
export function DetailNotFound({ kind }: { kind: DetailKind }) {
  return (
    <>
      <Heading as="h1" size="xl" mb={4}>
        {kind === "film" ? "Film" : "Person"} not found
      </Heading>
      <Text color="on-muted">
        The {kind} you're looking for doesn't exist or has been removed.
      </Text>
    </>
  );
}
