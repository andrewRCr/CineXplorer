// constants/routes.ts

export const ROUTES = {
    HOME: "/", // Home (canonical URL)
    FEATURED: "/featured", // alias that redirects to HOME
    PRIVACY: "/privacy",
    TERMS: "/terms",
    WATCHLIST: "/watchlist",
    LIBRARY: "/library",
    HISTORY: "/history",
    BROWSE: "/browse",
    BROWSE_SEQUENTIAL: "/browse/sequential", // reference implementation for sequential pagination
    NOW_PLAYING: "/browse/now-playing",
    UPCOMING: "/browse/upcoming",
    SEARCH_RESULTS: "/search",
    MOVIE_DETAIL: "/movie/:id",
    PERSON_DETAIL: "/person/:id",
    LOGIN: "/login",
    REGISTER: "/register",
    FORGOT_PASSWORD: "/forgot-password",
    TEST_LOGIN: "/testlogin",
    TYPOGRAPHY_TEST: "/dev/typography-debug",
    // more to be added as needed
};

/** marks Home's address when it opens because a demo has ended */
export const DEMO_ENDED_PARAM = "demo_ended";

// paginated sources - for nav back from detail results
export const PAGINATED_SOURCES = {
    BROWSE: "browse",
    NOW_PLAYING: "now-playing",
    UPCOMING: "upcoming",
    SEARCH: "search",
    // more to be added as needed
};
