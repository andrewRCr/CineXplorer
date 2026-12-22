import { Flex, Link as ChakraLink } from "@chakra-ui/react";
import type { IconType } from "react-icons";
import {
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
import { catalogWindow } from "@/utilities/catalogWindow";
import { bottomBarId } from "./useShell";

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

/**
 * the five pages as a floating pill at the window's foot, the same signed in or out: a signed-out visitor's press on a
 * page that needs an account leads to sign-in and on to that page. it stays put while a field has focus, whether or not
 * the on-screen keyboard covers it.
 */
export function BottomBar() {
  const { pathname } = useLocation();
  return (
    <Flex
      as="nav"
      id={bottomBarId}
      aria-label="Main"
      position="fixed"
      zIndex="bottom-bar"
      insetX="0"
      bottom="calc(12px + env(safe-area-inset-bottom, 0px))"
      mx="auto"
      // 12px in from the window's sides, but where five full-size links don't fit there it takes those too, and the
      // links narrow only after that
      w={`min(440px, max(100% - 24px, min(100%, ${fiveLinks})))`}
      h="layout-bottom-bar"
      p={`calc(${room} - 1px)`}
      borderWidth="1px"
      borderColor="border-strong-01"
      borderRadius="full"
      boxShadow="shadow-lg"
      css={barSurface}
    >
      {pages.map(({ name, path, icon, currentIcon, isCurrent }) => {
        const current = isCurrent(pathname);
        const Icon = current ? currentIcon : icon;
        return (
          <ChakraLink
            key={path}
            asChild
            flex="1 1 0"
            minW="24px"
            h="100%"
            justifyContent="center"
            borderRadius="full"
            color={current ? "tertiary" : "on-muted"}
            _hover={{ color: current ? "tertiary" : "foreground" }}
            _focusVisible={{
              outlineWidth: "2px",
              outlineStyle: "solid",
              outlineColor: "ring",
              outlineOffset: "2px",
            }}
          >
            <Link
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
  );
}
