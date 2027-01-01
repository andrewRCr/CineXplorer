import { Center } from "@chakra-ui/react";
import type { ReactNode } from "react";

/** reserves a small viewport's height in the page's flow while its first read is pending */
export function HeldPageArea({ children }: { children: ReactNode }) {
  return (
    <Center
      minH="100svh"
      w="full"
      // in a short window the bottom bar would lie over the middle
      css={{
        "& > *": {
          position: { lgDown: "sticky" },
          bottom:
            "calc(var(--chakra-sizes-layout-bottom-bar-clearance) + 12px)",
        },
      }}
    >
      {children}
    </Center>
  );
}
