import { Box, Container, type BoxProps } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { BackToCollectionLink } from "@/components/navigation";
import { pageContainerProps } from "./pageContainer";

interface DetailPageStateProps {
  children: ReactNode;
  minH: BoxProps["minH"];
}

export function DetailPageState({ children, minH }: DetailPageStateProps) {
  const [searchParams] = useSearchParams();

  return (
    <Container {...pageContainerProps} flex="1" py={4}>
      <BackToCollectionLink searchParams={searchParams} />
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
