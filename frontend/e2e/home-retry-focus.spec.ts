import {
    createMockCatalogueFilm,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
    mockReleaseDate,
} from "../tests/mocks/movieData";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import { serveSession } from "./film-log-fixture";
import { expect, test } from "./fixtures";
import { id, signIn, watchlistFilm } from "./home-watchlist-fixture";
import { expectSettledBelowTheBar } from "./settled-focus";
import { target } from "./target";
import { tabTo } from "./tracking-input";

test.skip(target.name !== "local", "Uses controlled Home reads");

const sessionRecoveryCases: {
    place: string;
    automatic: boolean;
    recovered: boolean;
    moveToFooter?: boolean;
    lateCalendar?: { width: number; height: number };
    footerInput?: "wheel" | "Home" | "Shift";
}[] = [
    { place: "a public poster", automatic: false, recovered: false },
    { place: "a public poster", automatic: true, recovered: false },
    { place: "a footer link", automatic: false, recovered: false },
    { place: "a public poster", automatic: false, recovered: true },
    { place: "a footer link", automatic: false, recovered: true },
    {
        place: "a public poster",
        automatic: false,
        recovered: true,
        moveToFooter: true,
    },
    ...[
        { width: 390, height: 700 },
        { width: 820, height: 510 },
        { width: 390, height: 700, footerInput: "wheel" as const },
        { width: 820, height: 510, footerInput: "Home" as const },
        { width: 820, height: 510, footerInput: "Shift" as const },
    ].map(({ width, height, footerInput }) => ({
        place: "a footer link",
        automatic: false,
        recovered: true,
        lateCalendar: { width, height },
        footerInput,
    })),
];

for (const {
    place,
    automatic,
    recovered,
    moveToFooter,
    lateCalendar,
    footerInput,
} of sessionRecoveryCases) {
    test(`keeps keyboard focus visible from ${place} after failed session recovery (${automatic ? "automatic" : "manual"} retry ${recovered ? "signs in" : "signs out"}${moveToFooter ? ", then Tabs to Terms while waiting" : ""}${lateCalendar ? `, then loads the calendar at ${lateCalendar.width}px${footerInput ? ` after ${footerInput}` : ""}` : ""})`, async ({
        page,
    }, info) => {
        await page.setViewportSize(
            lateCalendar ?? { width: 1280, height: 550 },
        );
        await page
            .context()
            .addCookies([
                { name: "home-test", value: "present", url: target.baseURL },
            ]);
        await page.addInitScript(() => {
            const account = { exp: 1, user_id: 7, token_type: "access" };
            localStorage.setItem(
                "access_token",
                `test.${btoa(JSON.stringify(account))}.example`,
            );
        });
        const settleSession = gate();
        const retried = gate();
        const startedPrivateRead = gate();
        const finishPrivateReads = gate();
        if (recovered) {
            await page.route("**/api/profile/", (route) =>
                route.fulfill({
                    json: { id: 7, username: "viewer", email_verified: true },
                }),
            );
            await page.route(
                /\/api\/user-movie-data\/(?:movies|entries)(?:\?|$)/,
                async (route) => {
                    startedPrivateRead.release();
                    await finishPrivateReads.wait;
                    return route.fulfill({ json: createMockMoviePage([]) });
                },
            );
        }
        let renewals = 0;
        let renewalCookie = "";
        await page.route("**/api/auth/refresh", async (route) => {
            renewalCookie = (await route.request().allHeaders()).cookie ?? "";
            if (++renewals <= 2)
                return route.fulfill({
                    status: 503,
                    json: { detail: "Unavailable" },
                });
            retried.release();
            await settleSession.wait;
            if (recovered) {
                const claims = Buffer.from(
                    JSON.stringify({
                        exp: Math.floor(Date.now() / 1000) + 3600,
                        user_id: 7,
                        token_type: "access",
                    }),
                ).toString("base64url");
                return route.fulfill({
                    json: { access_token: `test.${claims}.example` },
                });
            }
            return route.fulfill({ status: 400, json: { detail: "Expired" } });
        });
        await page.route("**/_allauth/browser/v1/auth/session", (route) =>
            route.fulfill({ status: 401, json: { status: 401 } }),
        );
        const calendarRequested = gate();
        const finishCalendar = gate();
        const reads = new Map<string, Record<string, string>>();
        for (const [path, title] of [
            ["now-playing", "Now in theaters"],
            ["upcoming", "Coming to theaters"],
        ] as const) {
            await page.route(`**/api/movies/${path}?*`, async (route) => {
                const headers = await route.request().allHeaders();
                if (
                    lateCalendar &&
                    path === "upcoming" &&
                    headers.authorization
                ) {
                    calendarRequested.release();
                    await finishCalendar.wait;
                    return route.fulfill({
                        json: createMockMoviePage(
                            Array.from({ length: 12 }, (_, index) =>
                                createMockCatalogueFilm({
                                    tmdb_id: 400 + index,
                                    title: `Opening film ${index + 1}`,
                                    poster_path: "/late-calendar.jpg",
                                    release_date: mockReleaseDate(
                                        10 + 7 * Math.floor(index / 3),
                                    ),
                                }),
                            ),
                        ),
                    });
                }
                reads.set(path, headers);
                return route.fulfill({
                    json: createMockMoviePage([
                        createMockCatalogueFilm({
                            title,
                            release_date: mockReleaseDate(
                                path === "upcoming" ? 7 : -7,
                            ),
                        }),
                    ]),
                });
            });
        }
        await page.goto("/");
        const film = page.getByRole("link", { name: "Now in theaters" });
        const retry = page.getByRole("button", { name: "Retry", exact: true });
        await expect(film).toBeVisible();
        await expect(page.getByText("Coming to theaters")).toBeVisible();
        expect([...reads.keys()].sort()).toEqual(["now-playing", "upcoming"]);
        expect(renewalCookie).toContain("home-test=present");
        for (const headers of reads.values()) {
            expect(headers.cookie).toBeUndefined();
            expect(headers.authorization).toBeUndefined();
            expect(headers["x-shown-user"]).toBeUndefined();
        }
        await scanPage(page, info);

        try {
            if (!automatic) {
                await tabTo(page, retry);
                await page.keyboard.press("Enter");
            }
            await retried.wait;
            const footer = page
                .getByRole("contentinfo")
                .getByRole("link", { name: "Terms", exact: true });
            const focused = place === "a public poster" ? film : footer;
            await tabTo(page, focused);
            await expect(focused).toBeInViewport();
            settleSession.release();
            if (recovered) {
                await startedPrivateRead.wait;
                await expect(
                    page.getByText("Couldn't check your sign-in."),
                ).toHaveCount(0);
                const during =
                    place === "a public poster"
                        ? page.getByRole("heading", {
                              name: "Home",
                              exact: true,
                          })
                        : footer;
                await expect(during).toBeFocused();
                await expect(during).toBeInViewport();
                if (moveToFooter) {
                    await tabTo(page, footer);
                    await expect(footer).toBeInViewport();
                }
                finishPrivateReads.release();
            }
            const heading = page.getByRole("heading", {
                name: recovered
                    ? "Welcome, viewer"
                    : "Track what you watch. Find what's next.",
            });
            await expect(heading).toBeVisible();
            const target =
                place === "a public poster" && !moveToFooter ? heading : footer;
            await expect(target).toBeFocused();
            await expect(target).toBeInViewport();
            if (lateCalendar) {
                await calendarRequested.wait;
                const scrolledAway =
                    footerInput === "wheel" || footerInput === "Home";
                if (footerInput === "wheel") {
                    await page.mouse.move(40, 160);
                    await page.mouse.wheel(0, -1800);
                } else if (footerInput === "Home") {
                    await page.keyboard.press("Home");
                } else if (footerInput === "Shift") {
                    const scroll = await page.evaluate(() => scrollY);
                    await page.keyboard.press("Shift");
                    await expect(footer).toBeFocused();
                    expect(await page.evaluate(() => scrollY)).toBe(scroll);
                }
                if (scrolledAway)
                    await expect
                        .poll(() => page.evaluate(() => scrollY))
                        .toBe(0);
                finishCalendar.release();
                await expect(page.getByText("Opening film 11")).toBeVisible();
                await expect(footer).toBeFocused();
                if (scrolledAway) {
                    await expect(footer).not.toBeInViewport();
                    await expect
                        .poll(() => page.evaluate(() => scrollY))
                        .toBe(0);
                } else await expect(footer).toBeInViewport();
            }
            await scanPage(page, info);
        } finally {
            settleSession.release();
            finishPrivateReads.release();
            finishCalendar.release();
        }
    });
}

test("returns focus to Home when the row that opened Log is gone", async ({
    page,
}, info) => {
    const movie = createMockCatalogueFilm({
        tmdb_id: id + 9,
        title: "The disappearing film",
        poster_path: null,
    });
    let mode = "first";
    const ended = gate();
    const requested = gate();
    await page.route("**/api/movies/now-playing?*", async (route) => {
        if (mode === "first")
            return route.fulfill({ json: createMockMoviePage([movie]) });
        if (mode === "failed")
            return route.fulfill({
                status: 429,
                json: { detail: "Unavailable" },
            });
        requested.release();
        await ended.wait;
        return route.fulfill({ json: createMockMoviePage([]) });
    });
    await serveSession(page);
    await page.route(
        /\/api\/user-movie-data\/(?:movies|entries)(?:\?|$)/,
        (route) => route.fulfill({ json: createMockMoviePage([]) }),
    );
    await page.route(
        `**/api/user-movie-data/${movie.tmdb_id}/entries`,
        (route) =>
            route.fulfill({
                json: {
                    record: createMockUserMovieData({ tmdb_id: movie.tmdb_id }),
                    entries: [],
                },
            }),
    );
    await page.goto("/");
    const row = page.getByRole("region", { name: "Popular in theaters" });
    await expect(row.getByRole("link", { name: movie.title })).toBeVisible();
    mode = "failed";
    await page.getByRole("link", { name: "Privacy", exact: true }).click();
    await expect(
        page.getByRole("heading", { name: /Privacy Policy/i }),
    ).toBeVisible();
    await page.clock.setFixedTime(Date.now() + 370_000);
    await page.goBack();

    try {
        const retry = row.getByRole("button", { name: "Retry" });
        await expect(retry).toBeVisible();
        mode = "empty";
        await tabTo(page, retry);
        await page.keyboard.press("Enter");
        await requested.wait;
        await tabTo(
            page,
            row.getByRole("button", { name: "Review or log" }),
            "Shift+Tab",
        );
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog", { name: "Review or log" });
        await expect(dialog).toBeVisible();
        ended.release();
        await expect(
            row.getByRole("link", { name: movie.title, includeHidden: true }),
        ).toHaveCount(0);
        await expect(dialog).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
        await scanPage(page, info);
    } finally {
        ended.release();
    }
});

for (const empty of [false, true]) {
    test(`keeps keyboard focus visible when a watchlist retry leaves ${empty ? "no films" : "other films"}`, async ({
        page,
    }, info) => {
        const height = 420;
        await page.setViewportSize({ width: 1280, height });
        const last = {
            ...watchlistFilm("Last card", false, id + 1),
            backdrop_path: null,
        };
        const remaining = empty
            ? []
            : [
                  watchlistFilm("First card", false),
                  {
                      ...watchlistFilm("Second card", false, id + 2),
                      backdrop_path: null,
                  },
              ];
        let read = "initial";
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const query = new URL(route.request().url()).searchParams;
            if (
                query.get("watchlist") !== "true" ||
                query.get("sort") !== "queue"
            )
                return route.fallback();
            if (read === "failed")
                return route.fulfill({
                    status: 503,
                    json: { detail: "Unavailable" },
                });
            return route.fulfill({
                json: createMockMoviePage(
                    read === "initial" ? [...remaining, last] : remaining,
                ),
            });
        });
        await page.route(`**/api/user-movie-data/${last.tmdb_id}`, (route) => {
            read = "failed";
            return route.fulfill({
                json: mockMovieSave(
                    createMockUserMovieData({
                        tmdb_id: last.tmdb_id,
                        user_watched: true,
                    }),
                    last.user_movie_data ?? {},
                ),
            });
        });
        await signIn(page, info);

        const row = page.getByRole("region", {
            name: "Your watchlist",
            exact: true,
        });
        const watched = row
            .getByRole("article", { name: last.title })
            .getByRole("button", { name: "Watched", exact: true });
        await expect(watched).toBeVisible();
        await page.keyboard.press("Tab");
        await watched.focus();
        await page.keyboard.press("Enter");

        const retry = row.getByRole("button", { name: "Retry", exact: true });
        await expect(retry).toBeVisible();
        await expect(watched).toBeFocused();
        for (
            let step = 0;
            step < 10 &&
            !(await retry.evaluate(
                (button) => button === document.activeElement,
            ));
            step++
        )
            await page.keyboard.press("Tab");
        await expect(retry).toBeFocused();
        await scanPage(page, info);

        read = "settled";
        await page.keyboard.press("Enter");
        await expect(retry).toHaveCount(0);
        const heading = empty
            ? page.getByRole("heading", { level: 1 })
            : row.getByRole("heading", { name: "Your watchlist" });
        await expect(heading).toBeFocused();
        await expectSettledBelowTheBar(
            page,
            heading,
            height,
            "the new focus stays clear of the fixed bars",
        );
    });
}

for (const outcome of [
    "renewed",
    "renewal refused",
    "empty watchlist",
] as const) {
    test(`keeps watchlist focus during renewal (${outcome})`, async ({
        page,
    }, info) => {
        const film = {
            ...watchlistFilm("Saved for later", false),
            backdrop_path: null,
        };
        const empty = outcome === "empty watchlist";
        const readStarted = gate();
        const refuseRead = gate();
        const renewalStarted = gate();
        const finishRenewal = gate();
        let reading = false;
        let renewed = false;
        await page.route("**/api/user-movie-data/entries?*", (route) =>
            route.fulfill({ json: createMockMoviePage([]) }),
        );
        await page.route(
            /\/api\/movies\/(?:now-playing|upcoming)(?:\?|$)/,
            (route) => route.fulfill({ json: createMockMoviePage([]) }),
        );
        await page.route("**/api/user-movie-data/movies?*", async (route) => {
            if (
                new URL(route.request().url()).searchParams.get("sort") !==
                "queue"
            )
                return route.fulfill({ json: createMockMoviePage([]) });
            if (reading && !renewed) {
                readStarted.release();
                await refuseRead.wait;
                return route.fulfill({
                    status: 401,
                    json: { detail: "Sign-in required" },
                });
            }
            if (empty && !renewed)
                return route.fulfill({
                    status: 503,
                    json: { detail: "Unavailable" },
                });
            return route.fulfill({ json: createMockMoviePage([film]) });
        });
        await page.route(`**/api/user-movie-data/${film.tmdb_id}`, (route) => {
            reading = true;
            return route.fulfill({
                json: mockMovieSave(
                    createMockUserMovieData({
                        ...film.user_movie_data,
                        tmdb_id: film.tmdb_id,
                        user_liked: true,
                    }),
                    film.user_movie_data ?? {},
                ),
            });
        });
        await page.route(
            `**/api/user-movie-data/${film.tmdb_id}/entries`,
            (route) =>
                route.fulfill({
                    json: { record: film.user_movie_data, entries: [] },
                }),
        );
        await page.route("**/api/auth/refresh", async (route) => {
            renewalStarted.release();
            await finishRenewal.wait;
            if (outcome === "renewal refused")
                return route.fulfill({
                    status: 403,
                    json: { detail: "Renewal refused" },
                });
            renewed = true;
            const claims = Buffer.from(
                JSON.stringify({
                    exp: Math.floor(Date.now() / 1000) + 3600,
                    user_id: 123,
                    token_type: "access",
                }),
            ).toString("base64url");
            return route.fulfill({
                json: { access_token: `test.${claims}.example` },
            });
        });
        await page.addInitScript(() => {
            const claims = {
                exp: Math.floor(Date.now() / 1000) + 3600,
                user_id: 123,
                token_type: "access",
            };
            localStorage.setItem(
                "access_token",
                `test.${btoa(JSON.stringify(claims))}.example`,
            );
            localStorage.setItem("isAuthenticated", "true");
        });
        await page.route("**/api/profile/", (route) =>
            route.fulfill({
                json: { id: 123, username: "viewer", email_verified: true },
            }),
        );
        await page.goto("/");
        const row = page.getByRole("region", { name: "Your watchlist" });
        const seeAll = row.getByRole("link", { name: "See all" });
        const dialog = page.getByRole("dialog", { name: "Review or log" });
        const card = row.getByRole("article", { name: film.title });
        const destination = empty
            ? row.getByRole("heading", { name: "Your watchlist" })
            : page.getByRole("heading", { level: 1 });
        try {
            if (empty) {
                const retry = row.getByRole("button", { name: "Retry" });
                await tabTo(page, retry);
                reading = true;
                await page.keyboard.press("Enter");
                await readStarted.wait;
                await page.keyboard.press("Shift+Tab");
                await expect(seeAll).toBeFocused();
            } else {
                await tabTo(
                    page,
                    card.getByRole("button", { name: "Like", exact: true }),
                );
                await page.keyboard.press("Enter");
                await readStarted.wait;
                await tabTo(
                    page,
                    card.getByRole("button", { name: "Review or log" }),
                );
                await page.keyboard.press("Enter");
                await expect(dialog).toBeVisible();
            }
            refuseRead.release();
            await renewalStarted.wait;
            await expect(seeAll).toHaveCount(0);
            if (!empty) {
                const hiddenRow = page.getByRole("region", {
                    name: "Your watchlist",
                    includeHidden: true,
                });
                await expect(
                    hiddenRow.getByRole("article", {
                        name: film.title,
                        includeHidden: true,
                    }),
                ).toHaveCount(0);
                await expect(
                    hiddenRow.getByRole("button", {
                        name: "Retry",
                        includeHidden: true,
                    }),
                ).toHaveCount(0);
                await page.keyboard.press("Escape");
                await expect(dialog).toHaveCount(0);
            }
            await expect(destination).toBeFocused();
            await expect(destination).toBeInViewport();
            finishRenewal.release();
            if (outcome === "renewal refused")
                await expect(
                    row.getByRole("button", { name: "Retry" }),
                ).toBeVisible();
            else await expect(card).toBeVisible();
            await expect(destination).toBeFocused();
            await scanPage(page, info);
        } finally {
            refuseRead.release();
            finishRenewal.release();
        }
    });
}
