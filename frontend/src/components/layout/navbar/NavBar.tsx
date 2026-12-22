import { useEffect, useRef, useState } from "react";
import { Box, Container } from "@chakra-ui/react";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { barSurface } from "@/theme/bar-surface";
import PhoneNavBar from "./PhoneNavBar";
import WideNavBar from "./WideNavBar";

declare global {
  interface Window {
    __dismissPreloadOverlay?: () => void;
  }
}

export default function NavBar() {
  const preloadDismissed = useRef(false);
  const [phoneSearchOpen, setPhoneSearchOpen] = useState(false);
  useEffect(() => {
    if (!preloadDismissed.current) {
      preloadDismissed.current = true;
      window.__dismissPreloadOverlay?.();
    }
  }, []);
  return (
    <Box
      as="header"
      w="100%"
      h="layout-navbar"
      bg="layer-01"
      position="sticky"
      top="0"
      boxShadow={{ base: "shadow-sm", lg: "base" }}
      zIndex="navbar"
      borderBottomWidth="1px"
      borderBottomStyle="solid"
      borderColor={{ base: "border-subtle-01", lg: "border-strong-01" }}
      // the search field's border reads only against the solid bar
      css={phoneSearchOpen ? undefined : { lgDown: barSurface }}
    >
      <Container {...pageContainerProps} h="100%">
        <Box display={{ base: "block", lg: "none" }} h="100%">
          <PhoneNavBar onSearchOpenChange={setPhoneSearchOpen} />
        </Box>
        <Box display={{ base: "none", lg: "block" }} h="100%">
          <WideNavBar />
        </Box>
      </Container>
    </Box>
  );
}
