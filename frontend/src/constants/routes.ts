// constants/routes.ts

export const ROUTES = {
    HOME: "/", // Home (canonical URL)
    FEATURED: "/featured", // alias that redirects to HOME
    PRIVACY: "/privacy",
    TERMS: "/terms",
    PROFILE: "/profile",
    WATCHLIST: "/watchlist",
    LIBRARY: "/library",
    HISTORY: "/history",
    SETTINGS: "/settings",
    BROWSE: "/browse",
    BROWSE_SEQUENTIAL: "/browse/sequential", // reference implementation for sequential pagination
    NOW_PLAYING: "/browse/now-playing",
    UPCOMING: "/browse/upcoming",
    SEARCH_RESULTS: "/search",
    MOVIE_DETAIL: "/movie/:id",
    LOGIN: "/login",
    REGISTER: "/register",
    FORGOT_PASSWORD: "/forgot-password",
    TEST_LOGIN: "/testlogin",
    TYPOGRAPHY_TEST: "/dev/typography-debug",
    // more to be added as needed
};

// paginated sources - for nav back from detail results
export const PAGINATED_SOURCES = {
    BROWSE: "browse",
    NOW_PLAYING: "now-playing",
    UPCOMING: "upcoming",
    SEARCH: "search",
    // more to be added as needed
};
