/**
 * appears after scrolling past a threshold and smoothly scrolls to the top when pressed. in a narrow window it sits
 * above the open bottom bar, or level with the folded navigation button, and hides while the advanced filters are open.
 * it stands in from the page's right edge, so it covers no card's corner. it tells routine notices when it shows, so
 * they can clear its open position.
 */

import { useLayoutEffect } from "react";
import { IconButton, useBreakpointValue } from "@chakra-ui/react";
import { LuChevronUp } from "react-icons/lu";
import { setBackToTopShown } from "@/components/core/noticePlacement";
import { Tooltip } from "@/components/core/chakra/tooltip";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { useShell } from "@/components/layout/shell/useShell";
import { useScrollState } from "@/hooks/useScrollState";
import { shellPart } from "@/theme/scroll-margin";
import { shellMotion } from "@/theme/shell-motion";

const aboveOpenBar =
  "calc(var(--chakra-sizes-layout-bottom-bar-clearance) + 12px)";
// centered on the folded button's line: down by half the bar's height, and half its own 3rem
const besideFoldedBar =
  "calc(var(--chakra-sizes-layout-bottom-bar-clearance) - var(--chakra-sizes-layout-bottom-bar) / 2 - 1.5rem)";

const { maxW, px } = pageContainerProps;
// in from where the page's content ends, which a window wider than the page moves in from its edge, by the 48px menu
// button at a card's corner and 8px more
const clearOfCorners = (sidePadding: number) =>
  `calc(max(0px, (100% - var(--chakra-sizes-${maxW})) / 2) + var(--chakra-spacing-${sidePadding}) + 56px)`;

export interface BackToTopButtonProps {
  /**
   * scroll distance (px) before button appears
   * @default 200
   */
  threshold?: number;

  /**
   * callback to reopen the shell or filter bar before scrolling starts
   */
  onScrollToTop?: () => void;

  /**
   * whether the advanced filters are open. a narrow window's button would lie over them, so it goes while they are.
   */
  filtersOpen?: boolean;
}

/**
 * floating button that appears after scrolling and returns user to top of page
 *
 * @example
 * ```tsx
 * // Basic usage
 * <BackToTopButton />
 *
 * // reopen the shell or filter bar before moving the page
 * <BackToTopButton onScrollToTop={bringBack} threshold={300} />
 * ```
 */
export function BackToTopButton({
  threshold = 200,
  onScrollToTop,
  filtersOpen = false,
}: BackToTopButtonProps) {
  const { isFolded } = useShell();
  const { isPastThreshold } = useScrollState({ threshold });
  const isNarrow = useBreakpointValue(
    { base: true, lg: false },
    { ssr: false },
  );
  const shown = isPastThreshold && !(isNarrow && filtersOpen);
  useLayoutEffect(() => {
    setBackToTopShown(shown);
    return () => setBackToTopShown(false);
  }, [shown]);

  const handleClick = () => {
    // let the caller reopen the bars before moving the page
    onScrollToTop?.();

    // smooth scroll to top
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  if (!shown) return null;

  return (
    <Tooltip content="Back to top" positioning={{ placement: "left" }}>
      <IconButton
        {...shellPart}
        aria-label="Scroll to top"
        data-testid="back-to-top-button"
        onClick={handleClick}
        position="fixed"
        bottom={{ base: isFolded ? besideFoldedBar : aboveOpenBar, lg: "6" }}
        right={{
          base: clearOfCorners(px.base),
          md: clearOfCorners(px.md),
          lg: clearOfCorners(px.lg),
        }}
        css={{
          lgDown: {
            boxSize: "12",
            minW: "12",
            transitionProperty: "bottom, background-color",
            ...shellMotion,
          },
        }}
        zIndex="docked"
        size="lg"
        variant="solid"
        rounded="full"
        shadow="lg"
      >
        <LuChevronUp data-testid="back-to-top-icon" />
      </IconButton>
    </Tooltip>
  );
}
