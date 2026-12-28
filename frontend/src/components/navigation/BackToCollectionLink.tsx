/**
 * BackToCollectionLink - navigation link for returning the way the visitor came
 *
 * provides a consistent "Back to ..." link, styled as a button, that:
 * - leads through the films and people behind the page, last first, each with the link to land on, then to the
 *   collection the address names
 * - shows the arrow and the place it returns to ("Results") from `lg`, and the arrow alone in a round button below it,
 *   while its accessible name is always the full label
 * - preserves filter parameters from the original collection view
 * - signals scroll restoration intent via React Router location state
 * - supports Browse routes (presets like now-playing, upcoming) and search routes
 * - returns films opened from Home directly to Home
 *
 * the `restoreScroll: true` state enables VirtualizedMovieGrid to restore
 * the user's scroll position when navigating back. location state outlives
 * a page refresh, so the page that uses the signal clears it, and a refresh
 * opens at the top. the steps stay, so "Back" still leads through them.
 *
 * @example
 * ```tsx
 * // in MovieDetail or PersonDetail
 * const [searchParams] = useSearchParams();
 * <BackToCollectionLink searchParams={searchParams} />
 * ```
 */

import type { Ref } from "react";
import { Link, useLocation } from "react-router";
import { Box, Button, defineStyle } from "@chakra-ui/react";
import { ROUTES } from "@/constants/routes";
import { touchSize, touchTarget } from "@/theme/touch-target";
import { LuArrowLeft } from "react-icons/lu";
import { readBackState, type BackState } from "./backSteps";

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

  /** the link element, for a page that hands focus between its states' links */
  ref?: Ref<HTMLAnchorElement>;
}

/**
 * params to exclude when building the back URL query string.
 * - `from`: encoded in the route path, not query string
 * - `page`, `tmdb_page_start`: pagination params not used in infinite scroll
 * - `role`: a person's page's own filter
 */
const EXCLUDED_PARAMS = new Set(["from", "page", "tmdb_page_start", "role"]);

/**
 * the touch target's 48px minimum, and below `lg` a round button as small as that, with no inline padding or height of
 * its own, so the arrow alone fills it
 */
const backLinkStyle = defineStyle({
  ...touchTarget,
  lgDown: { ...touchSize, h: "auto", px: "0", borderRadius: "full" },
});

const LABEL_PREFIX = "Back to ";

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
  ref,
}: BackToCollectionLinkProps) {
  const { steps } = readBackState(useLocation().state);
  const lastStep = steps.at(-1);
  const backUrl = lastStep?.address ?? buildBackUrl(searchParams);
  const state: BackState | { restoreScroll: true } = lastStep
    ? {
        steps: steps.slice(0, -1),
        landing: { link: lastStep.link, top: lastStep.top },
      }
    : { restoreScroll: true };
  const labels: Record<string, string> = {
    home: "Back to Home",
    watchlist: "Back to Watchlist",
    library: "Back to Library",
    history: "Back to History",
  };
  const from = searchParams.get("from") ?? "";
  // only the map's own names: an address can carry any word, an inherited property's name among them
  const text = lastStep
    ? LABEL_PREFIX + lastStep.name
    : (label ??
      (Object.hasOwn(labels, from) ? labels[from] : undefined) ??
      "Back to Results");
  // the place alone ("Results"), shown beside the arrow from `lg`
  const place = text.startsWith(LABEL_PREFIX)
    ? text.slice(LABEL_PREFIX.length)
    : text;

  return (
    <Box mb={mb}>
      <Button asChild variant={variant} css={backLinkStyle}>
        <Link
          ref={ref}
          to={backUrl}
          state={state}
          style={{ textDecoration: "none" }}
          aria-label={text}
        >
          <LuArrowLeft data-testid="back-to-results-icon" />
          <Box as="span" hideBelow="lg" maxW="layout-back-link-label" truncate>
            {place}
          </Box>
        </Link>
      </Button>
    </Box>
  );
}
