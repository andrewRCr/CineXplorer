import tmdbLogo from "../../assets/tmdb_logo_alt_short.svg";
import { Box, Flex, HStack, Text } from "@chakra-ui/react";
import { TextLink, ThemeSelector } from "@/components/common";
import { ROUTES } from "@/constants/routes";
import { useReachForNotices } from "@/components/core/noticePlacement";
import { clearOfTheBars } from "@/theme/scroll-margin";
import { ColorModeButton } from "../core/chakra/color-mode";
import { onTouch, pressArea } from "@/theme/touch-target";
import { pageContainerProps } from "./pageContainer";

/** a link whose press area ends where its neighbor's starts, 14px away */
const footerLink = {
  color: "on-muted",
  minH: "24px",
  css: [pressArea(), onTouch({ minW: "34px" })],
};

const Footer = () => {
  const ref = useReachForNotices<HTMLDivElement>("footer");
  return (
    <Box
      as="footer"
      ref={ref}
      w="100%"
      bg="layer-01"
      color="on-muted"
      css={clearOfTheBars}
      // a narrow window's floating bar lies over the page's end, so the last line can scroll clear of it
      pb={{ base: "var(--chakra-sizes-layout-bottom-bar-clearance)", lg: 0 }}
      borderTop="1px solid"
      borderColor="border-strong-01"
      aria-label="Application footer with TMDB attribution and theme controls"
      position="relative"
      zIndex="footer"
    >
      {/* one row from lg, two below it. the order here is the order Tab follows. */}
      <Flex
        {...pageContainerProps}
        mx="auto"
        py={{ base: "8px", lg: "12px" }}
        align="center"
        wrap={{ base: "wrap", lg: "nowrap" }}
        columnGap={{ base: "8px", lg: "24px" }}
        // rows that wrap keep their press areas apart
        rowGap="12px"
        fontSize={{ base: "0.8125rem", lg: "0.875rem" }}
        lineHeight="1.4"
      >
        <Flex
          align="center"
          wrap="wrap"
          flexShrink={{ lg: 0 }}
          minH="36px"
          columnGap={{ base: "14px", lg: "24px" }}
          rowGap="24px"
        >
          <Text>© {new Date().getFullYear()} CineXplorer</Text>
          <TextLink to={ROUTES.PRIVACY} {...footerLink}>
            Privacy
          </TextLink>
          <TextLink to={ROUTES.TERMS} {...footerLink}>
            Terms
          </TextLink>
        </Flex>

        <Flex
          align="center"
          ms="auto"
          order={{ lg: 1 }}
          // the mode button's press area passes its own edge by this much
          css={onTouch({ columnGap: "6px" })}
        >
          <ThemeSelector />
          <ColorModeButton
            variant="ghost"
            color="on-muted"
            boxSize="36px"
            minW="0"
          />
        </Flex>

        <Flex
          align="center"
          justify={{ lg: "center" }}
          gap="10px"
          flex={{ base: "1 0 100%", lg: "1" }}
          minW="0"
          order={{ base: 1, lg: 0 }}
          // nothing here is pressed, so it can sit closer
          mt={{ base: "-6px", lg: 0 }}
        >
          {/* TMDB asks for its logo unaltered, less prominent than the site's own name */}
          <img
            src={tmdbLogo}
            alt="TMDB logo"
            style={{ height: "12px", flexShrink: 0 }}
          />
          <Text flex={{ base: "1", lg: "initial" }}>
            This product uses the TMDB API but is not endorsed or certified by
            TMDB.
          </Text>
        </Flex>
      </Flex>

      {/* debug links row (dev mode only) */}
      {import.meta.env.DEV && (
        <HStack
          {...pageContainerProps}
          mx="auto"
          pb={2}
          gap={3}
          wrap="wrap"
          fontSize="xs"
        >
          <Text fontWeight="medium">Debug:</Text>
          <TextLink to="/dev/theme-debug" fontSize="xs">
            Theme
          </TextLink>
          <TextLink to="/dev/layout-debug" fontSize="xs">
            Layout
          </TextLink>
          <TextLink to="/dev/typography-debug" fontSize="xs">
            Typography
          </TextLink>
        </HStack>
      )}
    </Box>
  );
};

export default Footer;
