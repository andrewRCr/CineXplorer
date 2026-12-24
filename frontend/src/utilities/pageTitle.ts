import { matchRoutes } from "react-router";
import { ROUTES } from "@/constants/routes";

export const filmPageTitles = {
    loading: "Film",
    notFound: "Film not found",
    error: "Couldn’t load film",
};

export const personPageTitles = {
    loading: "Person",
    notFound: "Person not found",
    error: "Couldn’t load person",
};

const titles: { path: string; title: string; errorTitle?: string }[] = [
    { path: ROUTES.HOME, title: "Home" },
    { path: ROUTES.FEATURED, title: "Home" },
    { path: ROUTES.BROWSE, title: "Explore" },
    { path: ROUTES.NOW_PLAYING, title: "In theaters" },
    { path: ROUTES.UPCOMING, title: "Coming soon" },
    { path: ROUTES.SEARCH_RESULTS, title: "Search results" },
    { path: ROUTES.WATCHLIST, title: "Watchlist" },
    { path: ROUTES.LIBRARY, title: "Library" },
    { path: ROUTES.HISTORY, title: "History" },
    { path: ROUTES.LOGIN, title: "Sign in" },
    { path: ROUTES.REGISTER, title: "Create account" },
    { path: ROUTES.FORGOT_PASSWORD, title: "Reset your password" },
    { path: ROUTES.PRIVACY, title: "Privacy policy" },
    { path: ROUTES.TERMS, title: "Terms of service" },
    { path: "/forbidden", title: "Access denied" },
    {
        path: ROUTES.MOVIE_DETAIL,
        title: filmPageTitles.loading,
        errorTitle: filmPageTitles.error,
    },
    {
        path: ROUTES.PERSON_DETAIL,
        title: personPageTitles.loading,
        errorTitle: personPageTitles.error,
    },
    ...(import.meta.env.DEV
        ? [
              { path: ROUTES.BROWSE_SEQUENTIAL, title: "Sequential browse" },
              { path: ROUTES.TYPOGRAPHY_TEST, title: "Typography debug" },
              { path: "/dev/theme-debug", title: "Theme debug" },
              { path: "/dev/layout-debug", title: "Layout debug" },
              { path: ROUTES.TEST_LOGIN, title: "Test sign-in" },
          ]
        : []),
];

export function getRouteTitle(pathname: string, state?: "error"): string {
    const route = matchRoutes(titles, { pathname })?.[0]?.route;
    const errorTitle = state === "error" ? route?.errorTitle : undefined;
    return errorTitle ?? route?.title ?? "Page not found";
}

export function setPageTitle(title: string): void {
    document.title = `${title} | CineXplorer`;
}
