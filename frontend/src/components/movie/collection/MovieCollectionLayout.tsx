import { useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, Outlet } from "react-router";
import { Box } from "@chakra-ui/react";
import type { BrowseParams } from "@/types/browseTypes";
import { useMovieFetchRouter } from "@/hooks/movie/useMovieFetchRouter";
import {
  getFetcherAndSource,
  type RouteConfig,
} from "@/utilities/routeConfigResolver";
import { catalogTitle } from "@/utilities/catalogTitle";
import { catalogWindow } from "@/utilities/catalogWindow";
import { parseSearchParamsFromUrl } from "@/utilities/searchUrlSync";
import PageHeader from "@/components/movie/collection/PageHeader";
import BrowseControlsSection from "@/components/movie/collection/BrowseControlsSection";
import type { AdvancedFiltersPanelHandle } from "@/components/movie/browse/AdvancedFiltersPanel";
import { useShell } from "@/components/layout/shell/useShell";
import { useMovieCollectionState } from "@/hooks/movie/useMovieCollectionState";
import type { ShownFilms } from "./shownFilms";

// better prop patterns with discriminated unions and required/optional groups
type BrowseControlsConfig =
  | { showBrowseControls?: false; defaultBrowseParams?: never }
  | {
      showBrowseControls: true;
      defaultBrowseParams?: Partial<BrowseParams>;
    };

type MovieCollectionLayoutProps = {
  // core props - can be provided or auto-detected from route
  title?: string;
  fetcher?: RouteConfig["fetcher"];
  source?: string;
  /** whether to render PageHeader (default: true). set false for grids that handle their own title. */
  renderPageHeader?: boolean;
  // header customization
  headerProps?: {
    size?: "sm" | "md" | "lg" | "xl";
    showAccent?: boolean;
    children?: ReactNode;
  };
} & BrowseControlsConfig;

const MovieCollectionLayout = ({
  title,
  fetcher,
  source,
  showBrowseControls = false,
  defaultBrowseParams,
  renderPageHeader = true,
  headerProps,
}: MovieCollectionLayoutProps) => {
  const location = useLocation();
  const { isPhone, isWide } = useShell();
  const filterPanelRef = useRef<AdvancedFiltersPanelHandle>(null);
  const [shown, reportShown] = useState<ShownFilms>();

  // get fetcher and source based on current route
  // pass location.search to ensure React Router location is the source of truth
  const {
    fetcher: routeFetcher,
    source: routeSource,
    title: routeTitle,
  } = useMemo(
    () => getFetcherAndSource(location.pathname, location.search),
    [location.pathname, location.search],
  );

  // use provided props or route-based defaults
  const actualFetcher = fetcher || routeFetcher;
  const actualSource = source || routeSource;
  const currentWindow = catalogWindow(location.pathname);

  // extract search query from URL for search routes
  // this is needed for TanStack Query cache key and scroll position persistence
  const searchQuery = useMemo(() => {
    if (location.pathname.startsWith("/search")) {
      return parseSearchParamsFromUrl(location.search).query || undefined;
    }
    return undefined;
  }, [location.pathname, location.search]);

  // use custom hook for state management with auto-expand
  // note: pagination is handled internally by TanStack Query (infinite scroll)
  const {
    browseParams,
    onBrowseParamsChange,
    isAdvancedPanelOpen,
    setIsAdvancedPanelOpen,
    toggleAdvancedPanel,
    hasActiveAdvancedFilters,
  } = useMovieCollectionState({
    defaultBrowseParams,
    releaseWindow: currentWindow,
    enableAdvancedFilters: !isPhone && !isWide,
    discardFilterDrafts: () => filterPanelRef.current?.discardUnappliedEdits(),
  });

  const actualTitle =
    title ||
    (currentWindow ? catalogTitle(currentWindow, browseParams) : routeTitle);

  // use the movie fetch router hook to route between search/discover endpoints
  const enhancedFetcher = useMovieFetchRouter({
    fetcher: actualFetcher,
    browseParams,
  });

  // room for the fixed filter bar at its height as drawn, and never less than its closed row's usual height, which
  // stands until the bar is measured
  const filterBarRoom =
    "max(var(--chakra-sizes-layout-subnav), var(--filter-bar-height, 0px))";

  // memoized outlet context to prevent unnecessary re-renders
  // note: pagination is handled internally by child components via TanStack Query
  const outletContext = useMemo(() => {
    return {
      fetcher: actualFetcher,
      source: actualSource,
      // searchQuery is extracted from URL ?query= param for search routes
      query: searchQuery,
      title: actualTitle,
      renderPageHeader,
      enhancedFetcher,
      // browseParams for TanStack Query cache key (filter changes invalidate cache)
      browseParams,
      reportShown,
    };
  }, [
    actualFetcher,
    actualSource,
    searchQuery,
    actualTitle,
    renderPageHeader,
    enhancedFetcher,
    browseParams,
    reportShown,
  ]);

  return (
    <Box
      width="100%"
      minHeight="100vh"
      display="flex"
      flexDirection="column"
      alignItems="flex-start"
      pt={showBrowseControls ? filterBarRoom : 3}
      pb={4}
    >
      {/* page header - conditionally rendered (grids can handle their own title) */}
      {renderPageHeader && (
        <PageHeader
          title={actualTitle}
          size={headerProps?.size || "lg"}
          showAccent={headerProps?.showAccent ?? true}
        >
          {headerProps?.children}
        </PageHeader>
      )}

      {/* conditionally rendered Browse Controls Section */}
      {showBrowseControls && (
        <BrowseControlsSection
          filterPanelRef={filterPanelRef}
          showControls={showBrowseControls}
          isAdvancedPanelOpen={isAdvancedPanelOpen}
          hasActiveAdvancedFilters={hasActiveAdvancedFilters}
          browseParams={browseParams}
          onBrowseParamsChange={onBrowseParamsChange}
          onToggleAdvancedPanel={toggleAdvancedPanel}
          onSetAdvancedPanelOpen={setIsAdvancedPanelOpen}
          source={actualSource}
          releaseWindow={currentWindow}
          shown={shown}
        />
      )}

      {/* content container with consistent flex behavior */}
      <Box
        flex="1"
        minHeight="600px"
        display="flex"
        flexDirection="column"
        width="100%"
        position="relative"
      >
        <Outlet context={outletContext} />
      </Box>
    </Box>
  );
};

export default MovieCollectionLayout;
