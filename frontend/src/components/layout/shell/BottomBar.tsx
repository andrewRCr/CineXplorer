import { Box, chakra, Flex, Link as ChakraLink } from "@chakra-ui/react";
import type { IconType } from "react-icons";
import {
  RiApps2Line,
  RiBookmarkFill,
  RiBookmarkLine,
  RiCompass3Fill,
  RiCompass3Line,
  RiHistoryFill,
  RiHistoryLine,
  RiHome5Fill,
  RiHome5Line,
  RiStackFill,
  RiStackLine,
} from "react-icons/ri";
import { Link, matchPath, useLocation } from "react-router";
import { ROUTES } from "@/constants/routes";
import { barSurface } from "@/theme/bar-surface";
import { shellFadeIn, shellMotion } from "@/theme/shell-motion";
import { catalogWindow } from "@/utilities/catalogWindow";
import { bottomBarId, foldedButtonId } from "./bottomBarPlace";
import { foldingPart, useShell } from "./useShell";

interface Page {
  name: string;
  path: string;
  icon: IconType;
  currentIcon: IconType;
  isCurrent: (pathname: string) => boolean;
}

const isAt = (path: string) => (pathname: string) =>
  matchPath(path, pathname) !== null;

const pages: Page[] = [
  {
    name: "Home",
    path: ROUTES.HOME,
    icon: RiHome5Line,
    currentIcon: RiHome5Fill,
    isCurrent: isAt(ROUTES.HOME),
  },
  {
    name: "Explore",
    path: ROUTES.BROWSE,
    icon: RiCompass3Line,
    currentIcon: RiCompass3Fill,
    isCurrent: (pathname) => catalogWindow(pathname) !== null,
  },
  {
    name: "Watchlist",
    path: ROUTES.WATCHLIST,
    icon: RiBookmarkLine,
    currentIcon: RiBookmarkFill,
    isCurrent: isAt(ROUTES.WATCHLIST),
  },
  {
    name: "Library",
    path: ROUTES.LIBRARY,
    icon: RiStackLine,
    currentIcon: RiStackFill,
    isCurrent: isAt(ROUTES.LIBRARY),
  },
  {
    name: "History",
    path: ROUTES.HISTORY,
    icon: RiHistoryLine,
    currentIcon: RiHistoryFill,
    isCurrent: isAt(ROUTES.HISTORY),
  },
];

// the pill's room around its links, its 1px border included: a focused link's ring, 2px wide and 2px clear, shows whole
const room = "6px";
const fiveLinks = `(5 * 3rem + 2 * ${room})`;
// 12px in from the window's sides, but where five full-size links don't fit there it takes those too, and the links
// narrow only after that
const openWidth = `min(440px, max(100% - 24px, min(100%, ${fiveLinks})))`;

const focusRing = {
  outlineWidth: "2px",
  outlineStyle: "solid",
  outlineColor: "ring",
};

/**
 * the five pages as a floating pill at the window's foot, the same signed in or out: a signed-out visitor's press on a
 * page that needs an account leads to sign-in and on to that page. it stays put while a field has focus, whether or not
 * the on-screen keyboard covers it. folded, it is one round button at the left that opens the bars again.
 */
export function BottomBar() {
  const { pathname } = useLocation();
  const {
    isFolded,
    areLinksOutOfReach,
    filtersOverBottomBar,
    isButtonShown,
    openFromButton,
    foldedButton,
    returnLink,
  } = useShell();
  const currentPage = pages.find(({ isCurrent }) => isCurrent(pathname));
  const FoldedIcon = currentPage?.currentIcon ?? RiApps2Line;
  return (
    <Box
      as="nav"
      id={bottomBarId}
      aria-label="Main"
      position="fixed"
      zIndex="bottom-bar"
      left={isFolded ? "12px" : `calc((100% - ${openWidth}) / 2)`}
      bottom="calc(12px + env(safe-area-inset-bottom, 0px))"
      w={isFolded ? "layout-bottom-bar" : openWidth}
      h="layout-bottom-bar"
      // cut off where filters lie over it, since a page that fades in is drawn under it. the rest keeps its presses.
      clipPath={
        filtersOverBottomBar && !isFolded
          ? `inset(${filtersOverBottomBar}px -100vw -100vh)`
          : undefined
      }
      borderWidth="1px"
      borderColor="border-strong-01"
      borderRadius="full"
      boxShadow="shadow-lg"
      css={{
        ...barSurface,
        transitionProperty: "left, width",
        ...shellMotion,
      }}
    >
      <Flex
        {...foldingPart}
        data-testid="bottom-bar-links"
        inert={areLinksOutOfReach}
        h="100%"
        align="center"
        containerType="inline-size"
        p={`calc(${room} - 1px)`}
        borderRadius="full"
        overflow="hidden"
        opacity={isFolded ? 0 : 1}
        css={{ transitionProperty: "opacity", ...shellMotion }}
      >
        {pages.map((page) => {
          const { name, path } = page;
          const current = page === currentPage;
          const Icon = current ? page.currentIcon : page.icon;
          return (
            <ChakraLink
              key={path}
              asChild
              flex="1 1 0"
              minW="24px"
              // no taller than its fifth of the row is wide, or its ring would cross the pill's round end
              h="min(100%, 20cqw)"
              justifyContent="center"
              borderRadius="full"
              color={current ? "tertiary" : "on-muted"}
              _hover={{ color: current ? "tertiary" : "foreground" }}
              _focusVisible={{ ...focusRing, outlineOffset: "2px" }}
            >
              <Link
                ref={
                  page === (currentPage ?? pages[0]) ? returnLink : undefined
                }
                to={path}
                aria-label={name}
                aria-current={current ? "page" : undefined}
              >
                <Flex
                  w="100%"
                  maxW="56px"
                  h="100%"
                  align="center"
                  justify="center"
                  borderRadius="full"
                  bg={current ? "tertiary/14" : undefined}
                >
                  <Icon size="24px" aria-hidden="true" />
                </Flex>
              </Link>
            </ChakraLink>
          );
        })}
      </Flex>
      {isButtonShown && (
        <chakra.button
          ref={foldedButton}
          id={foldedButtonId}
          type="button"
          aria-label="Show navigation"
          aria-expanded={false}
          onClick={openFromButton}
          position="absolute"
          inset="0"
          display="flex"
          alignItems="center"
          justifyContent="center"
          borderRadius="full"
          cursor="pointer"
          color={currentPage ? "tertiary" : "foreground"}
          // inside its edge, on the bar's own surface
          _focusVisible={{ ...focusRing, outlineOffset: "-5px" }}
        >
          {/* it comes in as the links fade, so the page's icon isn't there twice */}
          <Box css={shellFadeIn}>
            <FoldedIcon size="24px" aria-hidden="true" />
          </Box>
        </chakra.button>
      )}
    </Box>
  );
}
