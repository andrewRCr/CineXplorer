import type { ContainerProps } from "@chakra-ui/react";

/** shared width and padding for the nav bar, the pages and Home's full-width sections */
export const pageContainerProps = {
    maxW: "8xl",
    px: { base: 2, md: 6, lg: 8 },
    w: "100%",
} satisfies ContainerProps;
