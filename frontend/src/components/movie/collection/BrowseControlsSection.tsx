import { useEffect, useRef } from "react";
import { Box } from "@chakra-ui/react";
import FilterBar from "@/components/movie/browse/FilterBar";
import { CollapsibleSubNav } from "@/components/layout/CollapsibleSubNav";
import { hasOpenList, isFilterList } from "@/components/layout/shell/holds";
import { useShell } from "@/components/layout/shell/useShell";
import { BackToTopButton } from "@/components/navigation/BackToTopButton";
import { FOLD_THRESHOLD, useFoldOnScroll } from "@/hooks/useFoldOnScroll";
import type { CatalogWindow } from "@/utilities/catalogWindow";
import type { BrowseParams } from "@/types/browseTypes";
import type { ShownFilms } from "./shownFilms";

/**
 * whether the row stays showing: one of its lists or pop-ups is open, or the keyboard has focus in it. a control that
 * the mouse focused never matches `:focus-visible` in Firefox, whatever keys follow, so a key pressed there counts too
 */
const isRowHeld = (row: HTMLElement | null, isKeyInUse: boolean) => {
  if (!row) return false;
  if (hasOpenList(row)) return true;
  const focused = document.activeElement;
  return (
    !!focused &&
    row.contains(focused) &&
    (isKeyInUse || focused.matches(":focus-visible"))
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
  // whether the last press in the row was a key's
  const isKeyInUse = useRef(false);

  // no timer or focus change slides the row away by itself: only a scroll down does
  const row = useFoldOnScroll({
    // on a phone the row folds with the rest of the shell
    enabled: showControls && !isPhone,
    isHeld: () => isRowHeld(rowRef.current, isKeyInUse.current),
  });
  const isSubNavCollapsed = isPhone ? shell.isFolded : row.folded;
  const bringBack = isPhone ? shell.open : row.open;

  // opening a list or pop-up, or bringing keyboard focus to the row, brings it back at once. closing gives its button
  // a little longer in view. on a phone the shell sees to its own holds.
  useEffect(() => {
    const row = rowRef.current;
    if (!row || isPhone) return;
    const observer = new MutationObserver((changes) => {
      if (
        changes.some(
          ({ target }) => target instanceof Element && isFilterList(target),
        )
      )
        bringBack();
    });
    observer.observe(row, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-expanded"],
    });
    const onFocusIn = () => {
      if (isRowHeld(row, isKeyInUse.current)) bringBack();
    };
    const onPress = ({ type }: Event) => {
      isKeyInUse.current = type === "keydown";
    };
    row.addEventListener("focusin", onFocusIn);
    row.addEventListener("keydown", onPress);
    row.addEventListener("pointerdown", onPress);
    return () => {
      observer.disconnect();
      row.removeEventListener("focusin", onFocusIn);
      row.removeEventListener("keydown", onPress);
      row.removeEventListener("pointerdown", onPress);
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
            rowRef={rowRef}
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
