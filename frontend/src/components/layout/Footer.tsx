import tmdbLogo from "../../assets/tmdb_logo_alt_short.svg";
import { Box, chakra, HStack, Text, VStack } from "@chakra-ui/react";
import { TextLink, ThemeSelector } from "@/components/common";
import { ROUTES } from "@/constants/routes";
import { clearOfTheBars } from "@/theme/scroll-margin";
import { ColorModeButton } from "../core/chakra/color-mode";
import { onTouch, pressArea, pressRoom } from "@/theme/touch-target";
import { pageContainerProps } from "./pageContainer";

/** the room a press area on the theme's buttons needs above and below */
const buttonRoom = pressRoom("{sizes.9}");

const Footer = () => {
  return (
    <Box
      as="footer"
      w="100%"
      bg="layer-01"
      px={pageContainerProps.px}
      pt={2}
      css={[clearOfTheBars, onTouch({ pt: `max({spacing.2}, ${buttonRoom})` })]}
      // a narrow window's floating bar lies over the page's end, so the last line can scroll clear of it
      pb={{
        base: "calc(var(--chakra-sizes-layout-bottom-bar-clearance) + var(--chakra-spacing-2))",
        lg: 2,
      }}
      textAlign="center"
      borderTop="1px solid"
      borderColor="border-strong-01"
      aria-label="Application footer with TMDB attribution and theme controls"
      position="relative"
      zIndex="footer"
    >
      <VStack gap={1} alignItems="center">
        {/* theme controls row */}
        <HStack
          gap={`max({spacing.2}, ${buttonRoom})`}
          justifyContent="center"
          css={onTouch({ mb: `max(0px, ${buttonRoom} - {spacing.1})` })}
        >
          <ThemeSelector />
          <ColorModeButton />
        </HStack>

        {/* debug links row (dev mode only) */}
        {import.meta.env.DEV && (
          <HStack gap={3} fontSize="xs" color="on-muted">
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

        {/* copyright row */}
        <Box display="inline-flex" alignItems="center" gap={2}>
          <Text fontSize="sm" color="on-muted">
            © {new Date().getFullYear()} CineXplorer. All rights reserved.
          </Text>
        </Box>

        <HStack
          gap={3}
          justifyContent="center"
          fontSize="sm"
          // with the gap between the lines, 12px clear of the text above and below
          css={onTouch({ my: "calc(12px - {spacing.1})" })}
        >
          <TextLink
            to={ROUTES.PRIVACY}
            color="on-muted"
            minH="24px"
            css={pressArea()}
          >
            Privacy Policy
          </TextLink>
          <TextLink
            to={ROUTES.TERMS}
            color="on-muted"
            minH="24px"
            css={pressArea()}
          >
            Terms of Service
          </TextLink>
        </HStack>

        {/* TMDB attribution row */}
        <Box
          display="inline-flex"
          alignItems="center"
          gap={2}
          // keeps the logo's press area inside the page's end, and off the bar that floats over it in a narrow window
          css={{ "@media (hover: none)": { mb: "calc(12px - {spacing.2})" } }}
        >
          <chakra.a
            display="inline-flex"
            alignItems="center"
            minH="24px"
            css={pressArea()}
            href="https://www.themoviedb.org/documentation/api"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="TMDB API Documentation"
          >
            <img
              src={tmdbLogo}
              alt="TMDB logo"
              // EXCEPTION: external TMDB logo requires fixed height for brand compliance
              style={{ height: "18px", opacity: 0.7 }}
            />
          </chakra.a>
          <Text fontSize="sm" color="on-muted">
            This product uses the TMDB API but is not endorsed or certified by
            TMDB.
          </Text>
        </Box>
      </VStack>
    </Box>
  );
};

export default Footer;
