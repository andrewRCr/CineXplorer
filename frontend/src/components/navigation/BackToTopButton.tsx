/**
 * appears after scrolling past a threshold and smoothly scrolls to the top when pressed. in a narrow window it sits
 * above the open bottom bar, or level with the folded navigation button, and hides while the advanced filters are open.
 * it stands in from the page's right edge, so it covers no card's corner, and stops above the footer as that comes into
 * view. it tells routine notices when it shows, and where it stands, so they can clear it.
 */

import { useLayoutEffect, useRef } from "react";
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

// in from where the page's content ends, by the 48px menu button at a card's corner and 8px more
const clearOfCorners = "56px";

/**
 * keeps `--back-to-top-reach`, the distance from the window's foot to the button's top edge, for the notices drawn
 * outside the page. it changes as the footer lifts the button, on a scroll or as the page's length changes.
 */
function useReach(shown: boolean) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const button = ref.current;
    if (!shown || !button) return;
    const { style } = document.documentElement;
    const measure = () =>
      style.setProperty(
        "--back-to-top-reach",
        `${window.innerHeight - button.getBoundingClientRect().top}px`,
      );
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(document.body);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      resized.disconnect();
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      style.removeProperty("--back-to-top-reach");
    };
  }, [shown]);
  return ref;
}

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
  const ref = useReach(shown);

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
