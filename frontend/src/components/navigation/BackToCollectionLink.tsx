/**
 * BackToCollectionLink - navigation link for returning to movie/person collections
 *
 * provides a consistent "Back to Results" link, styled as a button, that:
 * - preserves filter parameters from the original collection view
 * - signals scroll restoration intent via React Router location state
 * - supports Browse routes (presets like now-playing, upcoming) and search routes
 * - returns films opened from Home directly to Home
 *
 * the `restoreScroll: true` state enables VirtualizedMovieGrid to restore
 * the user's scroll position when navigating back, while page refreshes
 * (which clear location state) correctly reset to top.
 *
 * @example
 * ```tsx
 * // in MovieDetail or PersonDetail
 * const [searchParams] = useSearchParams();
 * <BackToCollectionLink searchParams={searchParams} />
 * ```
 */

import { Link } from "react-router";
import { Box, Button } from "@chakra-ui/react";
import { ROUTES } from "@/constants/routes";
import { touchTarget } from "@/theme/touch-target";
import { LuArrowLeft } from "react-icons/lu";

export interface BackToCollectionLinkProps {
  /**
   * URL search params from the detail page.
   * used to extract `from` route and preserve filter params.
   */
  searchParams: URLSearchParams;

  /**
   * button label text
   * @default "Back to Results"
   */
  label?: string;

  /**
   * button variant style
   * @default "outline"
   */
  variant?: "outline" | "ghost" | "solid";

  /**
   * bottom margin for spacing
   * @default 4
   */
  mb?: number | string;
}

/**
 * params to exclude when building the back URL query string.
 * - `from`: encoded in the route path, not query string
 * - `page`, `tmdb_page_start`: pagination params not used in infinite scroll
 */
const EXCLUDED_PARAMS = new Set(["from", "page", "tmdb_page_start"]);

/**
 * builds the back URL from search params.
 * determines route from `from` param and preserves filter params.
 */
function buildBackUrl(searchParams: URLSearchParams): string {
  const from = searchParams.get("from") || "now-playing";
  if (from === "home") return "/";

  // build query string, filtering out excluded and empty params
  const queryParts: string[] = [];
  searchParams.forEach((value, key) => {
    if (!EXCLUDED_PARAMS.has(key) && value !== "") {
      queryParts.push(`${key}=${encodeURIComponent(value)}`);
    }
  });
  const queryString = queryParts.join("&");

  // determine base route from `from` param
  if (from === "search") {
    return `/search${queryString ? `?${queryString}` : ""}`;
  }
  if (from === "browse") {
    return `/browse${queryString ? `?${queryString}` : ""}`;
  }
  if (from === "watchlist" || from === "library" || from === "history") {
    const route =
      from === "watchlist"
        ? ROUTES.WATCHLIST
        : from === "library"
          ? ROUTES.LIBRARY
          : ROUTES.HISTORY;
    return `${route}${queryString ? `?${queryString}` : ""}`;
  }
  // preset routes: now-playing, upcoming, etc
  return `/browse/${from}${queryString ? `?${queryString}` : ""}`;
}

export function BackToCollectionLink({
  searchParams,
  label,
  variant = "outline",
  mb = 4,
}: BackToCollectionLinkProps) {
  const backUrl = buildBackUrl(searchParams);
  const labels: Record<string, string> = {
    home: "Back to Home",
    watchlist: "Back to Watchlist",
    library: "Back to Library",
    history: "Back to History",
  };
  const text =
    label ?? labels[searchParams.get("from") ?? ""] ?? "Back to Results";

  return (
    <Box mb={mb}>
      <Button asChild variant={variant} css={touchTarget}>
        <Link
          to={backUrl}
          state={{ restoreScroll: true }}
          style={{ textDecoration: "none" }}
        >
          <LuArrowLeft data-testid="back-to-results-icon" />
          {text}
        </Link>
      </Button>
    </Box>
  );
}
