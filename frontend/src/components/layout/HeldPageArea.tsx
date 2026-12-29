import { Center } from "@chakra-ui/react";
import type { ReactNode } from "react";

/** reserves a small viewport's height in the page's flow while its first read is pending */
export function HeldPageArea({ children }: { children: ReactNode }) {
  return (
    <Center minH="100svh" w="full">
      {children}
    </Center>
  );
}
