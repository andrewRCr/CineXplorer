import { useState, useCallback, useEffect, useRef } from "react";
import { Box } from "@chakra-ui/react";
import AdvancedFiltersPanel from "@/components/movie/browse/AdvancedFiltersPanel";
import QuickBrowseBar from "@/components/movie/browse/QuickBrowseBar";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { BackToTopButton } from "@/components/navigation/BackToTopButton";
import { useScrollState } from "@/hooks/useScrollState";
import type { BrowseParams } from "@/types/browseTypes";

/** scroll threshold before sub-nav collapses (px) */
const COLLAPSE_THRESHOLD = 200;

/** minimum scroll delta to trigger direction change (prevents flicker) */
const SCROLL_HYSTERESIS = 15;

/**
 * whether focus on this element keeps the filter row showing: keyboard focus, or focus inside an open list.
 * a mouse or touch choice leaves focus on its control without the row needing to stay.
 */
const holdsRow = (element: Element) =>
  element.matches(":focus-visible") ||
  element.closest('[role="listbox"]') !== null;

interface BrowseControlsSectionProps {
  showControls: boolean;
  isAdvancedPanelOpen: boolean;
  /** whether advanced filters are currently applied (for toggle button indicator) */
  hasActiveAdvancedFilters?: boolean;
  browseParams: BrowseParams;
  onBrowseParamsChange: (
    params: Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
  ) => void;
  onToggleAdvancedPanel: () => void;
  /** direct setter for advanced panel state (for auto-close without override logic) */
  onSetAdvancedPanelOpen?: (open: boolean) => void;
  source?: string;
}

const BrowseControlsSection = ({
  showControls,
  isAdvancedPanelOpen,
  hasActiveAdvancedFilters = false,
  browseParams,
  onBrowseParamsChange,
  onToggleAdvancedPanel,
  onSetAdvancedPanelOpen,
  source,
}: BrowseControlsSectionProps) => {
  // track scroll state for collapsible sub-nav behavior
  const { direction, isPastThreshold } = useScrollState({
    threshold: COLLAPSE_THRESHOLD,
    hysteresis: SCROLL_HYSTERESIS,
  });

  // force expand state - temporarily overrides scroll-based collapse
  // used by BackToTopButton to expand sub-nav when scrolling to top
  const [forceExpand, setForceExpand] = useState(false);
  const forceExpandTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // the row stays in view while it holds keyboard focus or an open list, so focus never sits in a slid-away row
  const [isRowHeld, setRowHeld] = useState(false);

  // collapse when: scrolled past threshold AND scrolling down AND not force-expanded AND not held
  // expand when: scrolling up OR at top of page (direction === 'idle') OR force-expanded OR held
  const isSubNavCollapsed =
    isPastThreshold && direction === "down" && !forceExpand && !isRowHeld;

  // auto-close advanced panel when scrolling down (user is browsing, not filtering)
  // this treats the advanced panel as a transient "configuration mode" rather than
  // a persistent UI state. the QuickBrowseBar remains accessible for quick adjustments.
  useEffect(() => {
    if (isSubNavCollapsed && isAdvancedPanelOpen && onSetAdvancedPanelOpen) {
      onSetAdvancedPanelOpen(false);
    }
  }, [isSubNavCollapsed, isAdvancedPanelOpen, onSetAdvancedPanelOpen]);

  // cleanup timeout on unmount to prevent state updates after unmount
  useEffect(() => {
    return () => {
      if (forceExpandTimeoutRef.current) {
        clearTimeout(forceExpandTimeoutRef.current);
      }
    };
  }, []);

  // handle scroll-to-top action: expand sub-nav temporarily
  // the force expand will be naturally cleared when user scrolls again
  const handleScrollToTop = useCallback(() => {
    // clear any existing timeout before setting a new one
    if (forceExpandTimeoutRef.current) {
      clearTimeout(forceExpandTimeoutRef.current);
    }
    setForceExpand(true);
    // clear force expand after a short delay (scroll animation completes ~300ms)
    // the sub-nav will stay expanded due to direction='idle' at top of page
    forceExpandTimeoutRef.current = setTimeout(
      () => setForceExpand(false),
      500,
    );
  }, []);

  if (!showControls) return null;

  return (
    <>
      {/* collapsible sub-nav with QuickBrowseBar */}
      <CollapsibleSubNav
        isCollapsed={isSubNavCollapsed}
        drawerContent={
          <AdvancedFiltersPanel
            browseParams={browseParams}
            onBrowseParamsChange={onBrowseParamsChange}
            onToggleCollapse={onToggleAdvancedPanel}
            pageSource={source}
            isDrawerOpen={isAdvancedPanelOpen && !isSubNavCollapsed}
          />
        }
        isDrawerOpen={isAdvancedPanelOpen}
      >
        <Box
          display="contents"
          onFocus={(event) => setRowHeld(holdsRow(event.target))}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setRowHeld(false);
            }
          }}
        >
          <QuickBrowseBar
            browseParams={browseParams}
            onBrowseParamsChange={onBrowseParamsChange}
            isAdvancedOpen={isAdvancedPanelOpen}
            hasActiveAdvancedFilters={hasActiveAdvancedFilters}
            onToggleAdvanced={onToggleAdvancedPanel}
            pageSource={source}
          />
        </Box>
      </CollapsibleSubNav>

      {/* back to top button - visible on scroll, expands sub-nav on click */}
      <BackToTopButton
        threshold={COLLAPSE_THRESHOLD}
        onScrollToTop={handleScrollToTop}
      />

      {/* note: top padding for sub-nav space is handled by MovieCollectionLayout */}
    </>
  );
};

export default BrowseControlsSection;
