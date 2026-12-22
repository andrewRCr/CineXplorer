import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Box } from "@chakra-ui/react";
import { ShellContext } from "./useShell";

/**
 * the frame every page sits in, holding what the bars and the page need to know of each other. the filter bar's height
 * is also on the frame as `--filter-bar-height`, for styles to use.
 */
export function ShellProvider({ children }: { children: ReactNode }) {
  const [filterBarHeight, setFilterBarHeight] = useState(0);
  const shell = useMemo(
    () => ({ filterBarHeight, setFilterBarHeight }),
    [filterBarHeight],
  );
  return (
    <ShellContext value={shell}>
      <Box
        minH="100vh"
        display="flex"
        flexDirection="column"
        bg="background"
        style={
          { "--filter-bar-height": `${filterBarHeight}px` } as CSSProperties
        }
      >
        {children}
      </Box>
    </ShellContext>
  );
}
