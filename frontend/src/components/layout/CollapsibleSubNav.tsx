/**
 * sits directly below the top bar on catalogue pages. on phones it folds with the shell, and at other widths
 * it can collapse independently.
 *
 * features:
 * - fixed position below navbar using layout-navbar CSS variable
 * - smooth slide animation for collapse/expand
 * - full viewport width
 * - layers above the floating bar and below the top bar
 * - accessibility support (aria-hidden and inert when collapsed)
 *
 * @example
 * ```tsx
 * const shell = useShell();
 * const { folded } = useFoldOnScroll({ enabled: !shell.isPhone, isHeld });
 *
 * <CollapsibleSubNav
 *   isCollapsed={shell.isPhone ? shell.isFolded : folded}
 *   isOutOfReach={shell.isPhone ? shell.isOutOfReach : folded}
 * >
 *   <QuickBrowseBar />
 * </CollapsibleSubNav>
 * ```
 */

import { Box, Flex, Separator } from "@chakra-ui/react";
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { shellPart } from "@/theme/scroll-margin";
import { shellMotion } from "@/theme/shell-motion";
import { filterDrawer } from "./shell/holds";
import { useNarrowBarSurface } from "./shell/useNarrowBarSurface";
import { foldingPart } from "./shell/useShell";

export interface CollapsibleSubNavProps {
  /** content to render inside the sub-nav (typically QuickBrowseBar) */
  children: ReactNode;

  /** whether the sub-nav is collapsed (slid up off-screen) */
  isCollapsed: boolean;

  /** whether its controls are out of reach; while it is collapsed, unless told otherwise */
  isOutOfReach?: boolean;

  /** optional drawer content that appears directly beneath the sub-nav */
  drawerContent?: ReactNode;

  /** controls visibility of the drawer content */
  isDrawerOpen?: boolean;

  /** called with the bar's drawn height, its open drawer and border included, on mount and as it changes, then with 0 */
  onHeightChange?: (height: number) => void;

  /** called with the bar's own element as it mounts, then with null */
  onElement?: (bar: HTMLElement | null) => void;
}

/** test ID for component identification in tests */
const SUB_NAV_TEST_ID = "collapsible-sub-nav";

const NAVBAR_HEIGHT = "var(--chakra-sizes-layout-navbar)";

/** above the floating bar so the advanced filters stay reachable, below the top bar and its suggestions */
const Z_INDEX = 9;

const CONTENT_MAX_WIDTH = "75rem";
const DRAWER_TEST_ID = "collapsible-sub-nav-drawer";

/**
 * a fixed sub-navigation bar that collapses when scrolling down
 */
export function CollapsibleSubNav({
  children,
  isCollapsed,
  isOutOfReach = isCollapsed,
  drawerContent,
  isDrawerOpen = false,
  onHeightChange,
  onElement,
}: CollapsibleSubNavProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const surface = useNarrowBarSurface();

  // measured before the first paint, so a list that restores its place finds the room above it right
  const reportHeight = useEffectEvent((height: number) =>
    onHeightChange?.(height),
  );
  const reportElement = useEffectEvent((bar: HTMLElement | null) =>
    onElement?.(bar),
  );
  useLayoutEffect(() => {
    const bar = containerRef.current;
    if (!bar) return;
    const measure = () => reportHeight(bar.getBoundingClientRect().height);
    measure();
    reportElement(bar);
    const observer = new ResizeObserver(measure);
    observer.observe(bar, { box: "border-box" });
    return () => {
      observer.disconnect();
      reportHeight(0);
      reportElement(null);
    };
  }, []);

  return (
    <Box
      {...shellPart}
      {...foldingPart}
      ref={containerRef}
      as="nav"
      data-testid={SUB_NAV_TEST_ID}
      aria-label="Film filters"
      aria-hidden={isOutOfReach}
      inert={isOutOfReach}
      // positioning: fixed below navbar, full width
      position="fixed"
      top={NAVBAR_HEIGHT}
      left={0}
      right={0}
      width="100%"
      zIndex={Z_INDEX}
      bg="layer-01"
      borderBottomWidth="1px"
      borderColor="border-strong-01"
      boxShadow="sm"
      // animation: slide up/down. below `lg` it goes past the navbar and out of the window, its shadow too; from `lg`
      // it hides behind the navbar
      transform={
        isCollapsed
          ? {
              base: `translateY(calc(-100% - ${NAVBAR_HEIGHT} - 8px))`,
              lg: "translateY(-100%)",
            }
          : "translateY(0%)"
      }
      css={{
        ...surface,
        // a list in an open pop-up can open upwards, across the top bar
        "&:has([role='dialog'] [role='combobox'][aria-expanded='true'])": {
          zIndex: "calc({zIndex.navbar} + 1)",
        },
        transitionProperty: "transform",
        ...shellMotion,
      }}
      // performance optimization for animations
      style={{ willChange: "transform" }}
    >
      <Box px={4}>
        <Box maxW={CONTENT_MAX_WIDTH} mx="auto" w="100%">
          {children}
        </Box>
      </Box>

      {drawerContent ? (
        <Box
          {...filterDrawer}
          data-testid={DRAWER_TEST_ID}
          aria-hidden={!isDrawerOpen}
          inert={!isDrawerOpen}
          pointerEvents={isDrawerOpen ? "auto" : "none"}
          maxHeight={isDrawerOpen ? "800px" : "0px"}
          opacity={isDrawerOpen ? 1 : 0}
          overflow="hidden"
          bg="layer-01"
          transition={`max-height 220ms ease, opacity 160ms ease`}
          _motionReduce={{ transition: "none" }}
        >
          {/* centered separator between QuickBrowseBar and drawer content */}
          <Flex justify="center" px={4} pt={1}>
            <Separator w="60%" borderColor="border-subtle-01" />
          </Flex>
          <Box maxW={CONTENT_MAX_WIDTH} mx="auto" w="100%" px={4} pt={3} pb={2}>
            {drawerContent}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}
