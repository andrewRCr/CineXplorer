import { useEffect, useRef } from "react";
import { Box } from "@chakra-ui/react";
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
  showControls: boolean;
  browseParams: BrowseParams;
  onBrowseParamsChange: (
    params: Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
  ) => void;
  source?: string;
  releaseWindow?: CatalogWindow | null;
  /** what the page's grid last said it shows */
  shown?: ShownFilms;
}

const BrowseControlsSection = ({
  showControls,
  browseParams,
  onBrowseParamsChange,
  source,
  releaseWindow = null,
  shown,
}: BrowseControlsSectionProps) => {
  const shell = useShell();
  const { isPhone } = shell;
  const rowRef = useRef<HTMLDivElement | null>(null);

  // no timer or focus change slides the row away by itself: only a scroll down does
  const row = useFoldOnScroll({
    // on a phone the row folds with the rest of the shell
    enabled: showControls && !isPhone,
    isHeld: () => isRowHeld(rowRef.current),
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
        onHeightChange={shell.setFilterBarHeight}
        onElement={shell.setFilterBar}
      >
        <Box ref={rowRef} display="contents">
          <FilterBar
            browseParams={browseParams}
            onBrowseParamsChange={onBrowseParamsChange}
            pageSource={source}
            releaseWindow={releaseWindow}
            shown={shown}
          />
        </Box>
      </CollapsibleSubNav>

      {/* back to top button - visible on scroll, expands sub-nav on click */}
      <BackToTopButton threshold={FOLD_THRESHOLD} onScrollToTop={bringBack} />

      {/* note: top padding for sub-nav space is handled by MovieCollectionLayout */}
    </>
  );
};

export default BrowseControlsSection;
