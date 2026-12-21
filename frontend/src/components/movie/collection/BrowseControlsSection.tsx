import {
  useState,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  type RefObject,
} from "react";
import { Box } from "@chakra-ui/react";
import AdvancedFiltersPanel from "@/components/movie/browse/AdvancedFiltersPanel";
import type { AdvancedFiltersPanelHandle } from "@/components/movie/browse/AdvancedFiltersPanel";
import QuickBrowseBar from "@/components/movie/browse/QuickBrowseBar";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { BackToTopButton } from "@/components/navigation/BackToTopButton";
import type { BrowseParams } from "@/types/browseTypes";

/** scroll threshold before sub-nav collapses (px) */
const COLLAPSE_THRESHOLD = 200;

/** minimum scroll delta to trigger direction change (prevents flicker) */
const SCROLL_HYSTERESIS = 15;

/**
 * whether the row stays showing: one of its lists is open, wherever focus is, or the control focused in it matches
 * `:focus-visible`
 */
const isRowHeld = (row: HTMLElement | null) => {
  if (!row) return false;
  if (row.querySelector('[role="combobox"][aria-expanded="true"]')) return true;
  const focused = document.activeElement;
  return (
    !!focused && row.contains(focused) && focused.matches(":focus-visible")
  );
};

interface BrowseControlsSectionProps {
  filterPanelRef?: RefObject<AdvancedFiltersPanelHandle | null>;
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
  filterPanelRef,
  showControls,
  isAdvancedPanelOpen,
  hasActiveAdvancedFilters = false,
  browseParams,
  onBrowseParamsChange,
  onToggleAdvancedPanel,
  onSetAdvancedPanelOpen,
  source,
}: BrowseControlsSectionProps) => {
  // whether the row has slid away. only a frame that handles a scroll down past the threshold slides it away,
  // reading in that frame whether it's held; a scroll up past the hysteresis, the page back above the threshold,
  // Back to top, a list opening or keyboard focus arriving in the row bring it back. no timer or focus change slides
  // it away by itself.
  const rowRef = useRef<HTMLDivElement | null>(null);
  const localPanelRef = useRef<AdvancedFiltersPanelHandle>(null);
  const panelRef = filterPanelRef ?? localPanelRef;
  const [isSubNavCollapsed, setSubNavCollapsed] = useState(false);

  // a scroll down past the threshold closes the advanced panel, whether or not the row stays (user is browsing,
  // not filtering). this treats the advanced panel as a transient "configuration mode" rather than a persistent UI
  // state; a panel opened after the scroll stays open until the page next moves down.
  const closeAdvancedPanel = useEffectEvent(() => {
    if (isAdvancedPanelOpen && onSetAdvancedPanelOpen) {
      panelRef.current?.discardUnappliedEdits();
      onSetAdvancedPanelOpen(false);
    }
  });

  useEffect(() => {
    let lastY = window.scrollY;
    let anchorY = lastY;
    let isGoingDown = false;
    let frame = 0;
    const decide = () => {
      frame = 0;
      const y = window.scrollY;
      const movedDown = y > lastY;
      lastY = y;
      if (y <= 0) {
        anchorY = 0;
        isGoingDown = false;
        setSubNavCollapsed(false);
        return;
      }
      // a turn is measured from the furthest point reached in the current direction
      if (isGoingDown ? y > anchorY : y < anchorY) {
        anchorY = y;
      } else if (Math.abs(y - anchorY) >= SCROLL_HYSTERESIS) {
        isGoingDown = !isGoingDown;
        anchorY = y;
      }
      if (!isGoingDown || y < COLLAPSE_THRESHOLD) {
        setSubNavCollapsed(false);
      } else if (movedDown) {
        closeAdvancedPanel();
        setSubNavCollapsed(!isRowHeld(rowRef.current));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(decide);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // a list opening, or keyboard focus arriving, in the row brings it back at once, so a list opened just as the
  // row slides away never stays open in a row out of reach
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const bringBack = () => {
      if (isRowHeld(row)) setSubNavCollapsed(false);
    };
    const observer = new MutationObserver(bringBack);
    observer.observe(row, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-expanded"],
    });
    row.addEventListener("focusin", bringBack);
    return () => {
      observer.disconnect();
      row.removeEventListener("focusin", bringBack);
    };
  }, [showControls]);

  // back to top brings the row back at once; the scroll up keeps it there
  const handleScrollToTop = useCallback(() => setSubNavCollapsed(false), []);

  if (!showControls) return null;

  return (
    <>
      {/* collapsible sub-nav with QuickBrowseBar */}
      <CollapsibleSubNav
        isCollapsed={isSubNavCollapsed}
        drawerContent={
          <AdvancedFiltersPanel
            ref={panelRef}
            browseParams={browseParams}
            onBrowseParamsChange={onBrowseParamsChange}
            onToggleCollapse={onToggleAdvancedPanel}
            pageSource={source}
            isDrawerOpen={isAdvancedPanelOpen && !isSubNavCollapsed}
          />
        }
        isDrawerOpen={isAdvancedPanelOpen}
      >
        <Box ref={rowRef} display="contents">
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
