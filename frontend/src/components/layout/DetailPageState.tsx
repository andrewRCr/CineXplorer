import {
  Box,
  Button,
  Container,
  Heading,
  Text,
  type BoxProps,
} from "@chakra-ui/react";
import type { ReactNode, Ref } from "react";
import { useSearchParams } from "react-router";
import { BackToCollectionLink } from "@/components/navigation";
import { pressArea } from "@/theme/touch-target";
import { pageContainerProps } from "./pageContainer";

interface DetailPageStateProps {
  children: ReactNode;
  minH: BoxProps["minH"];
  backLinkRef?: Ref<HTMLAnchorElement>;
}

export function DetailPageState({
  children,
  minH,
  backLinkRef,
}: DetailPageStateProps) {
  const [searchParams] = useSearchParams();

  return (
    <Container {...pageContainerProps} flex="1" py={4}>
      <BackToCollectionLink searchParams={searchParams} ref={backLinkRef} />
      <Box
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        minH={minH}
      >
        {children}
      </Box>
    </Container>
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
