import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { Box } from "@chakra-ui/react";
import AdvancedFiltersPanel from "@/components/movie/browse/AdvancedFiltersPanel";
import type { AdvancedFiltersPanelHandle } from "@/components/movie/browse/AdvancedFiltersPanel";
import FilterBar from "@/components/movie/browse/FilterBar";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { useShell } from "@/components/layout/shell/useShell";
import { BackToTopButton } from "@/components/navigation/BackToTopButton";
import { FOLD_THRESHOLD, useFoldOnScroll } from "@/hooks/useFoldOnScroll";
import type { CatalogWindow } from "@/utilities/catalogWindow";
import type { BrowseParams } from "@/types/browseTypes";
import type { ShownFilms } from "./shownFilms";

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
  releaseWindow?: CatalogWindow | null;
  /** what the page's grid last said it shows */
  shown?: ShownFilms;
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
  releaseWindow = null,
  shown,
}: BrowseControlsSectionProps) => {
  const shell = useShell();
  const { isPhone } = shell;
  const drawerOpen = !isPhone && isAdvancedPanelOpen;
  const rowRef = useRef<HTMLDivElement | null>(null);
  const localPanelRef = useRef<AdvancedFiltersPanelHandle>(null);
  const panelRef = filterPanelRef ?? localPanelRef;

  // a scroll down past the threshold closes the advanced panel, whether or not the row stays (user is browsing,
  // not filtering). this treats the advanced panel as a transient "configuration mode" rather than a persistent UI
  // state; a panel opened after the scroll stays open until the page next moves down.
  const closeAdvancedPanel = () => {
    if (drawerOpen && onSetAdvancedPanelOpen) {
      panelRef.current?.discardUnappliedEdits();
      onSetAdvancedPanelOpen(false);
    }
  };

  // what a fold of the whole shell needs of the filters, kept current without handing the bar over again
  const { setFiltersOpen } = shell;
  const closeFilters = useRef(() => {});
  useLayoutEffect(() => {
    closeFilters.current = () => {
      if (drawerOpen) onSetAdvancedPanelOpen?.(false);
    };
  }, [drawerOpen, onSetAdvancedPanelOpen]);
  useLayoutEffect(() => {
    setFiltersOpen(showControls && drawerOpen);
    return () => setFiltersOpen(false);
  }, [setFiltersOpen, showControls, drawerOpen]);

  // no timer or focus change slides the row away by itself: only a scroll down does
  const row = useFoldOnScroll({
    // on a phone the row folds with the rest of the shell
    enabled: showControls && !isPhone,
    isHeld: () => isRowHeld(rowRef.current),
    onScrollDown: closeAdvancedPanel,
  });
  const isSubNavCollapsed = isPhone ? shell.isFolded : row.folded;
  const bringBack = isPhone ? shell.open : row.open;

  // a list opening, or keyboard focus arriving, in the row brings it back at once, so a list opened just as the row
  // slides away never stays open in a row out of reach. a list closing keeps the row a little longer, so the button that
  // focus returns to still shows. on a phone the shell sees to its lists.
  useEffect(() => {
    const row = rowRef.current;
    if (!row || isPhone) return;
    const observer = new MutationObserver((changes) => {
      const isList = ({ target }: MutationRecord) =>
        target instanceof Element && target.matches('[role="combobox"]');
      if (changes.some(isList)) bringBack();
    });
    observer.observe(row, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-expanded"],
    });
    const onFocusIn = () => {
      if (isRowHeld(row)) bringBack();
    };
    row.addEventListener("focusin", onFocusIn);
    return () => {
      observer.disconnect();
      row.removeEventListener("focusin", onFocusIn);
    };
  }, [showControls, isPhone, bringBack]);

  if (!showControls) return null;

  return (
    <>
      <CollapsibleSubNav
        isCollapsed={isSubNavCollapsed}
        isOutOfReach={isPhone ? shell.isOutOfReach : isSubNavCollapsed}
        drawerContent={
          !isPhone && (
            <AdvancedFiltersPanel
              ref={panelRef}
              browseParams={browseParams}
              onBrowseParamsChange={onBrowseParamsChange}
              onToggleCollapse={onToggleAdvancedPanel}
              pageSource={source}
              isDrawerOpen={drawerOpen && !isSubNavCollapsed}
            />
          )
        }
        isDrawerOpen={drawerOpen}
        onHeightChange={shell.setFilterBarHeight}
        onElement={(element) =>
          shell.setFilterBar(
            element && {
              element,
              discardEdits: () => panelRef.current?.discardUnappliedEdits(),
              closeFilters: () => closeFilters.current(),
            },
          )
        }
      >
        <Box ref={rowRef} display="contents">
          <FilterBar
            browseParams={browseParams}
            onBrowseParamsChange={onBrowseParamsChange}
            isAdvancedOpen={drawerOpen}
            hasActiveAdvancedFilters={hasActiveAdvancedFilters}
            onToggleAdvanced={onToggleAdvancedPanel}
            pageSource={source}
            releaseWindow={releaseWindow}
            shown={shown}
          />
        </Box>
      </CollapsibleSubNav>

      {/* back to top button - visible on scroll, expands sub-nav on click */}
      <BackToTopButton
        threshold={FOLD_THRESHOLD}
        onScrollToTop={bringBack}
        filtersOpen={drawerOpen}
      />

      {/* note: top padding for sub-nav space is handled by MovieCollectionLayout */}
    </>
  );
};

export default BrowseControlsSection;
