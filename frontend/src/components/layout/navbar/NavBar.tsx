import { useEffect, useRef } from "react";
import { Box, Container } from "@chakra-ui/react";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { foldingPart, useShell } from "@/components/layout/shell/useShell";
import { useIsPageAtTop } from "@/hooks/useIsPageAtTop";
import { barSurface } from "@/theme/bar-surface";
import { shellMotion } from "@/theme/shell-motion";
import PhoneNavBar from "./PhoneNavBar";
import WideNavBar from "./WideNavBar";

declare global {
  interface Window {
    __dismissPreloadOverlay?: () => void;
  }
}

export default function NavBar() {
  const preloadDismissed = useRef(false);
  const { isFolded, isOutOfReach, isSearchOpen } = useShell();
  const isAtTop = useIsPageAtTop();
  useEffect(() => {
    if (!preloadDismissed.current) {
      preloadDismissed.current = true;
      window.__dismissPreloadOverlay?.();
    }
  }, []);
  return (
    <>
      <Box
        {...foldingPart}
        as="header"
        inert={isOutOfReach}
        w="100%"
        h="layout-navbar"
        bg="layer-01"
        // an iPhone pins the page behind an open dialog, and Safari can draw a sticky bar wrong for a moment as it does
        position="fixed"
        top="0"
        insetX="0"
        boxShadow={{ base: "shadow-sm", lg: "base" }}
        zIndex="navbar"
        borderBottomWidth="1px"
        borderBottomStyle="solid"
        borderColor={{ base: "border-subtle-01", lg: "border-strong-01" }}
        // solid at the page's top, with nothing behind it to blur, so Safari can match the status area above to it. solid
        // too while search is open, since the field's border reads only against the solid bar.
        css={{
          ...(isAtTop || isSearchOpen ? {} : { lgDown: barSurface }),
          transitionProperty: "transform",
          ...shellMotion,
        }}
        // folded, it goes out of the window at the top, its shadow too
        transform={isFolded ? "translateY(calc(-100% - 8px))" : undefined}
      >
        <Container {...pageContainerProps} h="100%">
          <Box display={{ base: "block", lg: "none" }} h="100%">
            <PhoneNavBar />
          </Box>
          <Box display={{ base: "none", lg: "block" }} h="100%">
            <WideNavBar />
          </Box>
        </Container>
      </Box>
      {/* the room the bar takes at the page's top */}
      <Box h="layout-navbar" flexShrink="0" />
    </>
  );
}
