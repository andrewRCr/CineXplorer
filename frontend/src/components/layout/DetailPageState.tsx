import { Box, Container, type BoxProps } from "@chakra-ui/react";
import type { ReactNode, Ref } from "react";
import { useSearchParams } from "react-router";
import { BackToCollectionLink } from "@/components/navigation";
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
