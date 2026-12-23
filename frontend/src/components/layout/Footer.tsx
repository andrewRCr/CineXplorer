import tmdbLogo from "../../assets/tmdb_logo_alt_short.svg";
import { Box, HStack, Text, VStack } from "@chakra-ui/react";
import { TextLink, ThemeSelector } from "@/components/common";
import { ROUTES } from "@/constants/routes";
import { clearOfTheBars } from "@/theme/scroll-margin";
import { ColorModeButton } from "../core/chakra/color-mode";

const Footer = () => {
  return (
    <Box
      as="footer"
      css={clearOfTheBars}
      w="100%"
      bg="layer-01"
      pt={2}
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
        <HStack gap={2} justifyContent="center">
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
          <Text fontSize="sm" color="on-muted" fontWeight="light">
            © {new Date().getFullYear()} CineXplorer. All rights reserved.
          </Text>
        </Box>

        <HStack gap={3} justifyContent="center" fontSize="sm">
          <TextLink to={ROUTES.PRIVACY} color="on-muted">
            Privacy Policy
          </TextLink>
          <TextLink to={ROUTES.TERMS} color="on-muted">
            Terms of Service
          </TextLink>
        </HStack>

        {/* TMDB attribution row */}
        <Box display="inline-flex" alignItems="center" gap={2}>
          <a
            href="https://www.themoviedb.org/documentation/api"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="TMDB API Documentation"
          >
            <img
              src={tmdbLogo}
              alt="TMDB Logo"
              // EXCEPTION: external TMDB logo requires fixed height for brand compliance
              style={{ height: "18px", opacity: 0.7 }}
            />
          </a>
          <Text fontSize="sm" color="on-muted" fontWeight="light">
            This product uses the TMDB API but is not endorsed or certified by
            TMDB.
          </Text>
        </Box>
        <Text fontSize="sm" color="on-muted" fontWeight="light">
          Logo image by{" "}
          <TextLink to="https://icons8.com" color="on-muted">
            Icons8
          </TextLink>
        </Text>
      </VStack>
    </Box>
  );
};

export default Footer;
