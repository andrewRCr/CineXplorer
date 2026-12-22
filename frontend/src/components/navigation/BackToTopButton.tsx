/**
 * BackToTopButton - A floating action button for returning to top of page
 *
 * appears after scrolling past a threshold and smoothly scrolls to top when clicked.
 * integrates with CollapsibleSubNav via callback to expand sub-navigation on scroll.
 *
 * features:
 * - uses useScrollState hook for visibility control
 * - smooth scroll animation to top
 * - callback prop for notifying parent components (e.g., sub-nav expand)
 * - accessible with aria-label and keyboard support
 * - fixed position in bottom-right corner with viewport padding, above a narrow window's floating bar, and level
 *   with the button that a phone's bar folds to
 * - tells the notices whether it shows, so they can sit above it.
 */

import { useLayoutEffect } from "react";
import { IconButton, useBreakpointValue } from "@chakra-ui/react";
import { LuChevronUp } from "react-icons/lu";
import { setBackToTopShown } from "@/components/core/noticePlacement";
import { Tooltip } from "@/components/core/chakra/tooltip";
import { useShell } from "@/components/layout/shell/useShell";
import { useScrollState } from "@/hooks/useScrollState";
import { shellPart } from "@/theme/scroll-margin";
import { shellMotion } from "@/theme/shell-motion";

const aboveOpenBar =
  "calc(var(--chakra-sizes-layout-bottom-bar-clearance) + 12px)";
// centered on the folded button's line: down by half the bar's height, and half its own 3rem
const besideFoldedBar =
  "calc(var(--chakra-sizes-layout-bottom-bar-clearance) - var(--chakra-sizes-layout-bottom-bar) / 2 - 1.5rem)";

export interface BackToTopButtonProps {
  /**
   * scroll distance (px) before button appears
   * @default 200
   */
  threshold?: number;

  /**
   * callback fired when button is clicked (before scroll starts).
   * use to expand CollapsibleSubNav or other scroll-aware components.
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
 * // With callback for sub-nav expansion
 * <BackToTopButton
 *   onScrollToTop={() => setSubNavCollapsed(false)}
 *   threshold={300}
 * />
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
    // notify parent before scrolling (e.g., to expand sub-nav)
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
        right="24px"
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
