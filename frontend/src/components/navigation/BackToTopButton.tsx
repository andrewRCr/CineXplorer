/**
 * appears after scrolling past a threshold and smoothly scrolls to the top when pressed. in a narrow window it sits
 * above the open bottom bar, or level with the folded navigation button.
 * it matches the folded button's edge inset in a narrow window and clears the cards' corners in a wide one.
 * it stops above the footer as it comes into view and tells routine notices where they can clear it.
 */

import { useLayoutEffect } from "react";
import { IconButton } from "@chakra-ui/react";
import { LuChevronUp } from "react-icons/lu";
import {
  setBackToTopShown,
  useReachForNotices,
} from "@/components/core/noticePlacement";
import { Tooltip } from "@/components/core/chakra/tooltip";
import { useShell } from "@/components/layout/shell/useShell";
import { pageContainerProps } from "@/components/layout/pageContainer";
import { useScrollState } from "@/hooks/useScrollState";
import { shellPart, topRoom } from "@/theme/scroll-margin";
import { shellMotion } from "@/theme/shell-motion";

const aboveOpenBar =
  "calc(var(--chakra-sizes-layout-bottom-bar-clearance) + 12px)";
// centered on the folded button's line: down by half the bar's height, and half its own 3rem
const besideFoldedBar =
  "calc(var(--chakra-sizes-layout-bottom-bar-clearance) - var(--chakra-sizes-layout-bottom-bar) / 2 - 1.5rem)";

// in from where the page's content ends, by the 48px menu button at a card's corner and 8px more
const clearOfCorners = "56px";
const narrowEdgeInset = "12px";
const pagePadding = pageContainerProps.px;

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
}: BackToTopButtonProps) {
  const { isFolded } = useShell();
  const { isPastThreshold: shown } = useScrollState({ threshold });
  useLayoutEffect(() => {
    setBackToTopShown(shown);
    return () => setBackToTopShown(false);
  }, [shown]);
  // the footer lifts it as the page ends, so where it stands changes
  const ref = useReachForNotices<HTMLButtonElement>("back-to-top", shown);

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
        ref={ref}
        {...shellPart}
        aria-label="Scroll to top"
        data-testid="back-to-top-button"
        onClick={handleClick}
        // last in the page's column and taking no room there, so it floats over the films and stops where they end
        position="sticky"
        order={1}
        alignSelf="flex-end"
        flexShrink={0}
        mt={{ base: "-12", lg: "-11" }}
        bottom={{ base: isFolded ? besideFoldedBar : aboveOpenBar, lg: "6" }}
        me={clearOfCorners}
        // in a very short window the footer lifts it behind the bars. keyboard focus brings it down from there.
        scrollMarginTop={topRoom}
        css={{
          // the folded navigation's inset is measured from the window, beyond the page's padding
          mdDown: {
            marginInlineEnd: `calc(${narrowEdgeInset} - {spacing.${pagePadding.base}})`,
          },
          mdToLg: {
            marginInlineEnd: `calc(${narrowEdgeInset} - {spacing.${pagePadding.md}})`,
          },
          lgDown: {
            boxSize: "12",
            minW: "12",
            transitionProperty: "bottom, background-color",
            ...shellMotion,
          },
        }}
        zIndex="back-to-top"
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
