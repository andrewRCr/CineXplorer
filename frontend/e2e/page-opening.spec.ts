import type { Locator, Page } from "@playwright/test";
import type { components } from "@/types/api";
import {
    historyChanges,
    historyEntry,
    historyPage,
} from "../tests/helpers/history";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import {
    createCatalogueResponse,
    fullMovieDetail,
    moviePage,
    savedMoviePage,
} from "./catalogue";
import { spinnerContrast } from "./contrast";
import { filmStill, serveFilmImages } from "./film-images";
import { filmControls, waitForFilmReady } from "./film-ready";
import { lead, supplyWatchlist, watchlistFilm } from "./home-watchlist-fixture";
import {
    boxOf,
    boxesAtOnce,
    centerInWindow,
    focused,
    footOf,
    framesFrom,
    overlaps,
    pageSpinner,
    revealGridPoster,
    samplePageFades,
    samplePageFrames,
    samplePartAnimations,
    samplePartFades,
    takesPresses,
    tapAfterFilmTitle,
    textLines,
    topOf,
} from "./page-geometry";
import {
    bottomBar,
    filterBar,
    foldShell,
    pageLink,
    readScroll,
    scrollPageBy,
    topBar,
} from "./phone-shell";
import { expect as baseExpect, test } from "./fixtures";
import { target } from "./target";
import { atTextSizes } from "./text-size";

test.skip(target.name !== "local", "Page opening uses held local responses");

// the first page a run opens can wait several seconds for the development server to build its code
const expect = baseExpect.configure({ timeout: 15_000 });

type Answer = { json: object; status?: number };

async function holdRead(
    page: Page,
    path: string,
    response: Answer | ((url: URL) => Answer),
) {
    const answer = gate();
    await page.route(
        (url) => url.pathname === path,
        async (route) => {
            await answer.wait;
            await route.fulfill(
                typeof response === "function"
                    ? response(new URL(route.request().url()))
                    : response,
            );
        },
    );
    return answer.release;
}

// sample in the browser when a short fade starts, before the runner can miss it
function motionSample(scope: Locator, onChange?: { text: string } | "class") {
    return scope.evaluateHandle((root, change) => {
        const read = (element: Element) => {
            const style = getComputedStyle(element);
            return {
                opacity: Number(style.opacity),
                visibility: style.visibility,
                animations: document
                    .getAnimations()
                    .filter(
                        (animation) =>
                            (animation.pending ||
                                animation.playState === "running") &&
                            animation.effect instanceof KeyframeEffect &&
                            animation.effect.target === element,
                    )
                    .map((animation) =>
                        animation instanceof CSSTransition
                            ? animation.transitionProperty
                            : animation instanceof CSSAnimation
                              ? animation.animationName
                              : "animation",
                    ),
            };
        };

        if (!change) return { sample: Promise.resolve(read(root)) };

        // flush the old style before the mutation that starts the transition
        read(root);
        const sample = new Promise<ReturnType<typeof read>>((resolve) => {
            const capture = (element: Element) => {
                observer.disconnect();
                const first = read(element);
                // a transition can enter the animation timeline on the next frame
                requestAnimationFrame(() =>
                    resolve({
                        ...first,
                        animations: first.animations.length
                            ? first.animations
                            : read(element).animations,
                    }),
                );
            };
            const observer = new MutationObserver(() => {
                if (change === "class") {
                    capture(root);
                    return;
                }
                const texts = document.createTreeWalker(
                    root,
                    NodeFilter.SHOW_TEXT,
                );
                for (
                    let node = texts.nextNode();
                    node;
                    node = texts.nextNode()
                ) {
                    if (
                        node.textContent === change.text &&
                        node.parentElement
                    ) {
                        capture(node.parentElement);
                        return;
                    }
                }
            });
            observer.observe(
                root,
                change === "class"
                    ? { attributes: true, attributeFilter: ["class"] }
                    : { childList: true, characterData: true, subtree: true },
            );
        });
        return { sample };
    }, onChange);
}

test("Home's headline uses a stand-in until its font loads", async ({
    page,
}, info) => {
    const fonts = gate();
    await page.route(/\.(?:ttf|woff2)(?:\?|$)/, async (route) => {
        await fonts.wait;
        await route.continue();
    });
    try {
        await page.goto("/", { waitUntil: "domcontentloaded" });
        const headline = page.getByRole("heading", {
            level: 1,
            name: "Track what you watch. Find what's next.",
        });
        await expect(headline).toBeInViewport();
        const fontState = () =>
            headline.evaluate((element) => {
                const { fontFamily } = getComputedStyle(element);
                const family = fontFamily.split(",")[0].replace(/["']/g, "");
                // WebKit can report a held face as errored until its response arrives
                return Array.from(document.fonts)
                    .filter(
                        (face) =>
                            face.family.replace(/["']/g, "") === family &&
                            face.status !== "unloaded",
                    )
                    .map((face) => ({
                        display: face.display,
                        loaded: face.status === "loaded",
                    }));
            });
        // a face with a block period can leave a visible heading box with invisible text
        await expect
            .poll(fontState)
            .toEqual([{ display: "swap", loaded: false }]);
        const lineWidths = async () =>
            (await textLines(headline)).map(({ left, right }) => right - left);
        const standIn = await lineWidths();

        fonts.release();
        await expect
            .poll(fontState)
            .toEqual([{ display: "swap", loaded: true }]);
        expect(await lineWidths()).not.toEqual(standIn);
        await scanPage(page, info);
    } finally {
        fonts.release();
    }
});

test.describe("poster sizes in a dense tab", () => {
    test.use({
        deviceScaleFactor: 2,
        viewport: { width: 1280, height: 800 },
        reducedMotion: "no-preference",
    });

    test("fades each poster address once", async ({ page }, info) => {
        const tmdb = "https://image.tmdb.org/t/p";
        const detail = gate();
        const firstCard = gate();
        const returningCard = gate();
        let cardRequests = 0;
        await serveFilmImages(page);
        for (const [width, held] of [
            [500, () => detail.wait],
            [
                342,
                () =>
                    ++cardRequests === 1 ? firstCard.wait : returningCard.wait,
            ],
        ] as const) {
            await page.route(
                `${tmdb}/w${width}/poster-1.jpg`,
                async (route) => {
                    await held();
                    await route.fulfill({
                        contentType: "image/svg+xml",
                        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width * 1.5}"><rect width="100%" height="100%"/></svg>`,
                    });
                },
            );
        }

        const filmPoster = page.getByRole("img", {
            name: "Poster for Movie 1",
        });
        const cardPoster = page
            .getByRole("article", { name: "Movie 1", exact: true })
            .getByRole("img", { name: "Movie 1", exact: true });
        try {
            await page.goto("/movie/1", { waitUntil: "domcontentloaded" });
            await expect(filmPoster).toHaveCSS("opacity", "0");
            detail.release();
            await expect(filmPoster).toHaveCSS("opacity", "1");
            await expect(filmPoster).toHaveJSProperty(
                "currentSrc",
                `${tmdb}/w500/poster-1.jpg`,
            );
            await waitForFilmReady(page);
            await scanPage(page, info);

            await page
                .getByRole("banner")
                .getByRole("link", { name: "Explore", exact: true })
                .click();
            await expect(cardPoster).toHaveCSS("opacity", "0");
            const box = await boxOf(cardPoster);
            const fade = await cardPoster.evaluateHandle((image) => ({
                onLoad: new Promise<number>((resolve) => {
                    image.addEventListener(
                        "load",
                        () => {
                            resolve(image.getAnimations().length);
                        },
                        { once: true },
                    );
                }),
            }));
            firstCard.release();
            expect(await fade.evaluate(({ onLoad }) => onLoad)).toBe(1);
            await expect(cardPoster).toHaveCSS("opacity", "1");
            await expect(cardPoster).toHaveJSProperty(
                "currentSrc",
                `${tmdb}/w342/poster-1.jpg`,
            );
            expect(await boxOf(cardPoster)).toEqual(box);
            await scanPage(page, info);

            await cardPoster.click();
            await expect(filmPoster).toBeVisible();
            await waitForFilmReady(page);
            await page.goBack();
            await expect(cardPoster).toHaveCSS("opacity", "1");
            expect(
                await cardPoster.evaluate(
                    (image) => image.getAnimations().length,
                ),
            ).toBe(0);
            returningCard.release();
            await scanPage(page, info);
        } finally {
            detail.release();
            firstCard.release();
            returningCard.release();
        }
    });
});

for (const reduced of [true, false]) {
    const preference = reduced ? "reduce" : "no-preference";
    test.describe(`with reduced motion set to ${preference}`, () => {
        test.use({ reducedMotion: preference });

        test("Explore's cards respect the motion preference while waiting", async ({
            page,
        }, info) => {
            const release = await holdRead(page, "/api/movies/browse", {
                json: moviePage(1, 1),
            });
            try {
                await page.goto("/browse");
                const placeholder = page
                    .getByRole("article", {
                        name: "Loading film title",
                        includeHidden: true,
                    })
                    .first()
                    .locator("..");
                await expect(placeholder).toBeVisible();
                const motion = await motionSample(placeholder);
                const sample = await motion.evaluate(({ sample }) => sample);
                expect(sample.animations).toEqual(reduced ? [] : ["pulse"]);
                await scanPage(page, info);
            } finally {
                release();
            }
        });

        test("the OAuth overlay respects the motion preference when the bar mounts", async ({
            page,
        }, info) => {
            // the standalone sign-in check gives the theme time to finish before the bar mounts
            const release = await holdRead(
                page,
                "/_allauth/browser/v1/auth/session",
                { status: 401, json: { status: 401 } },
            );
            await page.addInitScript(() => {
                sessionStorage.setItem("oauth_in_progress", "google");
                history.replaceState({ key: "browse", idx: 0 }, "", "/browse");
                history.pushState({ key: "login", idx: 1 }, "", "/testlogin");
            });
            try {
                await page.goto("/testlogin");
                await expect(
                    page
                        .getByRole("paragraph")
                        .filter({ hasText: /^Checking your sign-in\.\.\.$/ }),
                ).toBeVisible();
                await expect(page.getByRole("banner")).toHaveCount(0);
                const overlay = page.getByRole("status", {
                    name: "Loading",
                    exact: true,
                });
                await expect(overlay).toHaveCSS("opacity", "1");
                await expect(overlay).not.toHaveCSS(
                    "transition-property",
                    "none",
                );
                const motion = await motionSample(overlay, "class");
                // the previous entry was created by the document's init script
                await page.evaluate(() => history.back());
                await expect(page).toHaveURL(/\/browse$/);
                await expect(page.getByRole("banner")).toBeVisible();
                const sample = await motion.evaluate(({ sample }) => sample);
                expect(sample).toMatchObject({
                    animations: reduced ? [] : ["opacity"],
                    visibility: reduced ? "hidden" : "visible",
                });
                if (reduced) expect(sample.opacity).toBe(0);
                await expect(overlay).toHaveCount(0);
                await expect(
                    page.getByRole("heading", { name: "Popular films" }),
                ).toBeVisible();
                await scanPage(page, info);
            } finally {
                release();
            }
        });

        test("the next search's loading text respects the motion preference", async ({
            page,
        }, info) => {
            const first = "alein";
            const release = await holdRead(page, "/api/movies/search", {
                json: moviePage(1, 1),
            });
            await page.route(
                (url) =>
                    url.pathname === "/api/movies/search" &&
                    url.searchParams.get("query") === first,
                (route) => route.fulfill({ json: moviePage(1, 0) }),
            );
            try {
                await page.goto(`/search?query=${first}`);
                await expect(
                    page.getByText(`No films match “${first}”.`, {
                        exact: true,
                    }),
                ).toBeVisible();
                await scanPage(page, info);
                const text = "Loading results...";
                const motion = await motionSample(page.getByRole("main"), {
                    text,
                });
                const search = page.getByRole("combobox", {
                    name: "Search films",
                });
                await search.fill("alien");
                await search.press("Enter");
                await expect(
                    page.getByText(text, { exact: true }),
                ).toBeVisible();
                const sample = await motion.evaluate(({ sample }) => sample);
                expect(sample.animations).toEqual(reduced ? [] : ["opacity"]);
                if (reduced) expect(sample.opacity).toBe(1);
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    });
}

const sessionPath = "/_allauth/browser/v1/auth/session";
const anonymous = { status: 401, json: { status: 401 } };
const viewer = {
    id: 7,
    username: "viewer",
    email: "viewer@example.test",
    first_name: "Viewer",
    email_verified: true,
} satisfies components["schemas"]["UserProfileSchema"];

const waits = [
    {
        name: "signed-out Home",
        path: "/",
        title: "Track what you watch. Find what's next.",
    },
    { name: "signed-in Home", path: "/", title: "Welcome back, Viewer" },
    { name: "a film", path: "/movie/1", title: "Movie 1" },
    { name: "a person", path: "/person/1", title: "Imani Cole" },
    { name: "the Watchlist redirect", path: "/watchlist", title: "Sign in" },
];

/** a film's details as the server answers them: its genres are in `genres`, and `genre_ids` is empty */
const filmDetail = (id: number) => ({
    ...fullMovieDetail(id),
    genre_ids: [],
});

type FilmLog = components["schemas"]["MovieEntriesSchema"];

/** a visitor's marks on a film and its log, with an entry for each day given */
function loggedFilm(
    tmdb_id: number,
    marks: Partial<FilmLog["record"]>,
    days: string[] = [],
): FilmLog {
    return {
        record: createMockUserMovieData({
            ...marks,
            tmdb_id,
            has_entries: days.length > 0,
            last_logged_on: days[0] ?? null,
        }),
        entries: days.map((watched_on, index) => ({
            id: index + 1,
            tmdb_id,
            watched_on,
            rating: null,
            review: null,
            rewatch: false,
        })),
    };
}

/** answers a signed-in film page's read of the log. its marks come inside the film's details. */
const serveFilmLog = (page: Page, log: FilmLog) =>
    page.route(
        `**/api/user-movie-data/${log.record.tmdb_id}/entries`,
        (route) => route.fulfill({ json: log }),
    );

/** a signed-in film page in a wide window shows the film's marks and its log, with no error in their place */
async function expectFilmLog(page: Page, { record, entries }: FilmLog) {
    for (const [name, isOn] of [
        ["Watched", record.user_watched],
        ["Watchlist", record.user_on_watchlist],
    ] as const)
        await expect(
            filmControls(page).getByRole("button", { name, exact: true }),
        ).toHaveAttribute("aria-pressed", String(isOn));
    const log = page.getByRole("region", { name: "Your log", exact: true });
    if (entries.length)
        await expect(log.getByRole("listitem")).toHaveCount(entries.length);
    else await expect(log).toHaveCount(0);
}

/** signed-in Home's one saved film, with the record that puts it there */
const watchlisted = () => savedMoviePage(1, 1, { user_on_watchlist: true });

async function holdPage(page: Page, name: string) {
    if (name === "signed-in Home") {
        await page.route(`**${sessionPath}`, (route) =>
            route.fulfill({
                json: {
                    meta: { is_authenticated: true },
                    data: { user: viewer },
                },
            }),
        );
        await page.route("**/api/user-movie-data/entries?*", (route) =>
            route.fulfill({
                json: {
                    page: 1,
                    total_pages: 1,
                    total_results: 1,
                    results: [
                        {
                            id: 1,
                            tmdb_id: 2,
                            title: "Movie 2",
                            watched_on: "2026-12-12",
                            release_date: "1981-01-01",
                            poster_path: null,
                            rating: null,
                            review: null,
                            rewatch: false,
                        },
                    ],
                } satisfies components["schemas"]["PaginatedResponse_ActivityEntrySchema_"],
            }),
        );
        return holdRead(page, "/api/user-movie-data/movies", {
            json: watchlisted(),
        });
    }
    if (name === "signed-out Home" || name === "the Watchlist redirect")
        return holdRead(page, sessionPath, anonymous);

    if (name === "a film")
        return holdRead(page, "/api/movies/1", { json: filmDetail(1) });
    const endpoint = "/api/people/1";
    const person = createCatalogueResponse()(new URL(endpoint, target.baseURL));
    if (!person) throw new Error("Expected a person fixture");
    return holdRead(page, endpoint, { json: person });
}

for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
]) {
    test.describe(`the waiting page at ${viewport.width}×${viewport.height}`, () => {
        test.use({
            viewport,
            hasTouch: viewport.width === 390,
            reducedMotion: "reduce",
        });

        for (const { name, path, title } of waits) {
            test(`the footer stays below ${name} until it is ready`, async ({
                page,
            }, info) => {
                await serveFilmImages(page);
                const release = await holdPage(page, name);
                const redirect = name === "the Watchlist redirect";
                const login = gate();
                if (redirect) {
                    await page.route(
                        (url) => url.pathname === "/src/pages/user/Login.tsx",
                        async (route) => {
                            await login.wait;
                            await route.continue();
                        },
                    );
                }
                const readFrames = await samplePageFrames(page, {
                    main: "main",
                    ready: "main h1",
                    back: "main a",
                    spinner: "main .chakra-spinner",
                });
                const spinner = pageSpinner(page);
                try {
                    await page.goto(path);
                    await expect(spinner).toBeVisible();
                    await expect
                        .poll(() =>
                            spinner.evaluate((element) =>
                                element
                                    .getAnimations()
                                    .some(
                                        (motion) =>
                                            motion.playState === "running" &&
                                            motion.effect?.getComputedTiming()
                                                .iterations === Infinity,
                                    ),
                            ),
                        )
                        .toBe(true);
                    await scanPage(page, info, { waiting: true });
                    release();

                    if (redirect) {
                        await expect(page).toHaveURL(/\/login\?next=/);
                        // the last page's spinner is still up as the address changes
                        await expect(spinner).toBeHidden();
                        await expect(spinner).toBeVisible();
                        await scanPage(page, info, { waiting: true });
                        login.release();
                    }
                    await expect(
                        page.getByRole("heading", { name: title, level: 1 }),
                    ).toBeVisible();

                    const frames = await readFrames();
                    const firstReady = frames.findIndex(
                        ({ parts }) => parts.ready,
                    );
                    expect(firstReady).toBeGreaterThan(0);
                    const waiting = framesFrom(
                        frames.slice(0, firstReady),
                        "main",
                    );
                    const spinners = waiting.map(({ parts }) =>
                        Boolean(parts.spinner),
                    );
                    // it comes in once and stays. a new address starts the wait, and its quiet second, afresh.
                    expect(
                        spinners.filter(
                            (shown, frame) => shown && !spinners[frame - 1],
                        ),
                    ).toHaveLength(redirect ? 2 : 1);
                    expect(spinners.at(-1)).toBe(true);
                    if (waiting.some(({ parts }) => parts.back))
                        framesFrom(waiting, "back");
                    expect(
                        Math.min(
                            ...waiting.map(
                                ({ footerGap }) => footerGap ?? -Infinity,
                            ),
                        ),
                        "the footer's smallest gap below the window",
                    ).toBeGreaterThanOrEqual(0);
                    if (redirect) {
                        expect(waiting.map(({ path }) => path)).toContain(
                            "/login",
                        );
                    }

                    const ready = frames[firstReady]?.parts.main;
                    if (!ready) throw new Error("Expected a ready page frame");
                    const back = waiting.find(({ parts }) => parts.back)?.parts
                        .back;
                    for (const { parts } of waiting) {
                        expect(parts.main?.top).toBe(ready.top);
                        expect(parts.main?.left).toBe(ready.left);
                        expect(parts.main?.right).toBe(ready.right);
                        // a font that comes late changes the text's width
                        if (parts.back)
                            expect({ ...parts.back, right: 0 }).toEqual({
                                ...back,
                                right: 0,
                            });
                    }
                    if (name === "a person")
                        expect({
                            ...frames[firstReady]?.parts.back,
                            right: 0,
                        }).toEqual({ ...back, right: 0 });
                    if (name === "signed-in Home") {
                        await expect(
                            page.getByRole("region", {
                                name: "Your watchlist",
                            }),
                        ).toBeVisible();
                        await expect(
                            page.getByRole("region", {
                                name: "Recently watched",
                            }),
                        ).toBeVisible();
                    }
                    await scanPage(page, info);
                } finally {
                    release();
                    login.release();
                }
            });
        }
    });
}

/** phones held sideways, other windows with little height for their width, then narrow phones, where a title wraps most */
const shortWindows = [
    [568, 320],
    [667, 375],
    [740, 360],
    [812, 375],
    [844, 390],
    [932, 430],
    [900, 520],
    [1024, 500],
    [1920, 600],
    [320, 630],
    [384, 720],
] as const;
const usualWindows = [
    [390, 844],
    [320, 725],
    [390, 630],
    [1024, 600],
    [1280, 800],
] as const;

/**
 * waits until a turning spinner has stood in one place for a few frames. a page whose layout is chosen in code takes a
 * new width's layout a moment after the window does, and moves the spinner then.
 */
function spinnerAtRest(spinner: Locator) {
    return spinner.evaluate(
        (ring) =>
            new Promise<void>((resolve) => {
                let place = "";
                let frames = 0;
                const look = () => {
                    const { left, top, right, bottom } =
                        ring.getBoundingClientRect();
                    const middle = `${Math.round(left + right)},${Math.round(top + bottom)}`;
                    frames = middle === place ? frames + 1 : 0;
                    place = middle;
                    if (frames === 5) resolve();
                    else requestAnimationFrame(look);
                };
                look();
            }),
    );
}

test.describe("a waiting page on a phone held sideways", () => {
    test.use({ hasTouch: true, reducedMotion: "reduce", colorScheme: "light" });

    // signed-in Home's words stand over its spinner, so it needs the most room
    for (const name of [
        "signed-in Home",
        "a film",
        "a person",
        "a film from its card",
        "a film with no still from its card",
    ])
        test(`${name} keeps its spinner in sight between the bars`, async ({
            page,
        }, info) => {
            const card = name.endsWith("from its card");
            await page.setViewportSize({ width: 568, height: 320 });
            await serveFilmImages(page);
            const release = await holdPage(page, card ? "a film" : name);
            const path = waits.find((wait) => wait.name === name)?.path ?? "/";
            try {
                if (card) {
                    // a title that takes two lines or more leaves the least room under it
                    const title =
                        "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb";
                    await serveBrowse(page, {
                        title,
                        ...(name.includes("no still") && {
                            backdrop_path: null,
                        }),
                    });
                    await page.route(`**${sessionPath}`, (route) =>
                        route.fulfill(anonymous),
                    );
                    await page.goto("/browse");
                    await page
                        .getByRole("main")
                        .getByRole("link", { name: title, exact: true })
                        .click();
                } else await page.goto(path);
                const spinner = pageSpinner(page);
                await expect(spinner).toBeVisible();
                await scanPage(page, info, { waiting: !card });
                for (const [width, height, short] of [
                    ...shortWindows.map((size) => [...size, true] as const),
                    ...usualWindows.map((size) => [...size, false] as const),
                ]) {
                    await page.setViewportSize({ width, height });
                    await spinnerAtRest(spinner);
                    await expect(async () => {
                        const [top, ring] = await boxesAtOnce(page, [
                            page.getByRole("banner"),
                            spinner,
                        ]);
                        const foot =
                            width < 1024
                                ? await topOf(bottomBar(page))
                                : height;
                        expect(ring.top).toBeGreaterThan(top.bottom);
                        expect(ring.bottom).toBeLessThan(foot);
                        if (name === "a film")
                            expect(
                                (ring.top + ring.bottom) / 2,
                                "the middle of the room between the bars",
                            ).toBeCloseTo((top.bottom + foot) / 2, 0);
                        if (!card) return;
                        const [back, title] = await boxesAtOnce(page, [
                            filmBack(page),
                            page.getByRole("heading", { level: 1 }),
                        ]);
                        expect(overlaps(ring, back)).toBe(false);
                        // under the title where there is room for it, and above it where there isn't
                        if (short) expect(ring.bottom).toBeLessThan(title.top);
                        else expect(ring.top).toBeGreaterThan(title.bottom);
                    }, `${width}×${height}`).toPass({ timeout: 3000 });
                    // the least a drawing needs. a film's still has a dark room in a light palette too.
                    expect(
                        await spinnerContrast(spinner),
                        `the spinner's contrast at ${width}×${height}`,
                    ).toBeGreaterThanOrEqual(3);
                }
            } finally {
                release();
            }
        });
});

// large text makes the ring wide enough to reach the poster's empty box on a narrow phone
for (const { size, test } of atTextSizes(24))
    test(`a film opened from its address keeps its spinner in front of the empty poster at ${size}px text`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await serveFilmImages(page);
        const release = await holdPage(page, "a film");
        try {
            await page.goto("/movie/1");
            const spinner = pageSpinner(page);
            await expect(spinner).toBeVisible();
            await spinnerAtRest(spinner);
            const [ring, poster] = await boxesAtOnce(page, [
                spinner,
                page
                    .getByRole("main")
                    .locator("span:empty:not(.chakra-spinner)"),
            ]);
            expect(overlaps(ring, poster)).toBe(true);
            const covered = await spinner.evaluate((ring) => {
                const { left, top, right, bottom } =
                    ring.getBoundingClientRect();
                const reach =
                    ring instanceof HTMLElement ? ring.offsetWidth / 2 - 1 : 0;
                return Array.from({ length: 36 }, (_, step) => {
                    const angle = (step * Math.PI) / 18;
                    return document.elementFromPoint(
                        (left + right) / 2 + reach * Math.cos(angle),
                        (top + bottom) / 2 + reach * Math.sin(angle),
                    );
                }).filter((hit) => !ring.parentElement?.contains(hit)).length;
            });
            expect(covered, "points of the ring behind something").toBe(0);
            await scanPage(page, info, { waiting: true });
        } finally {
            release();
        }
    });

/** two watched films, the newest first, with no rating or review, whose rows are shorter than their posters */
const watchedFilms = [3, 2].map((id) => ({
    id,
    tmdb_id: id,
    title: `Movie ${id}`,
    watched_on: `2026-12-1${id}`,
    release_date: "1981-01-01",
    poster_path: `/watched-${id}.jpg`,
    rating: null,
    review: null,
    rewatch: false,
}));

for (const { width, height } of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
])
    for (const list of ["Recently watched", "History"])
        test(`${list} keeps its place as posters load or fail at ${width}px`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height });
            await serveFilmImages(page);
            (await holdPage(page, "signed-in Home"))();
            const answer = {
                page: 1,
                total_pages: 1,
                total_results: watchedFilms.length,
            };
            await page.route("**/api/user-movie-data/entries?*", (route) =>
                route.fulfill({
                    json: {
                        ...answer,
                        results: watchedFilms,
                    } satisfies components["schemas"]["PaginatedResponse_ActivityEntrySchema_"],
                }),
            );
            await page.route("**/api/user-movie-data/history?*", (route) =>
                route.fulfill({
                    json: {
                        ...answer,
                        results: watchedFilms.map((film) => ({
                            ...film,
                            kind: "viewing" as const,
                            day: film.watched_on,
                        })),
                    } satisfies components["schemas"]["PaginatedResponse_Union_HistoryEntrySchema__HistoryChangesSchema__"],
                }),
            );
            const pictures = gate();
            await page.route("**/w92/watched-*.jpg", async (route) => {
                await pictures.wait;
                await route.fulfill(
                    route.request().url().endsWith("-3.jpg")
                        ? { status: 404 }
                        : {
                              contentType: "image/svg+xml",
                              body: '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="138"/>',
                          },
                );
            });
            try {
                await page.goto(list === "History" ? "/history" : "/");
                const main = page.getByRole("main");
                // Home's other rows show films of the same names
                const watched =
                    list === "History"
                        ? main
                        : page.getByRole("region", { name: list });
                const links = watchedFilms.map(({ title }) =>
                    watched.getByRole("link", { name: title, exact: true }),
                );
                const pictureIn = (id: number) =>
                    watched.locator(`img[src$="/w92/watched-${id}.jpg"]`);
                await expect(pictureIn(3)).toHaveCount(1);
                await expect(pictureIn(2)).toHaveCount(1);
                // the boxes themselves, since a poster that fails leaves its box without the picture it is found by
                const boxes = await Promise.all(
                    watchedFilms.map(({ id }) =>
                        pictureIn(id).locator("..").elementHandle(),
                    ),
                );
                const measured = async () => ({
                    posters: await Promise.all(
                        boxes.map((box) => box?.boundingBox()),
                    ),
                    links: await boxesAtOnce(page, links),
                });
                const places = await measured();
                for (const poster of places.posters)
                    expect(poster).toMatchObject({ width: 48, height: 72 });
                pictures.release();
                await expect(pictureIn(3)).toHaveCount(0);
                await expect(pictureIn(2)).toHaveCSS("opacity", "1");
                expect(await measured()).toEqual(places);
                await scanPage(page, info);
            } finally {
                pictures.release();
            }
        });

test("the unused OAuth overlay has no loading status in the accessibility tree", async ({
    page,
}, info) => {
    await page.goto("/privacy");
    await expect(
        page.getByRole("heading", {
            name: "CineXplorer Privacy Policy",
            level: 1,
        }),
    ).toBeVisible();
    await expect(
        page.getByRole("status", { name: "Loading", exact: true }),
    ).toHaveCount(0);
    await scanPage(page, info);
});

/** long enough, in milliseconds, for a waiting page with no placeholders to show its spinner */
const pastQuietSecond = 1300;

const waitingLists = [
    { title: "Popular films", path: "/browse", endpoint: "/api/movies/browse" },
    {
        title: "Search results for “Alien”",
        path: "/search?query=Alien",
        endpoint: "/api/movies/search",
    },
    {
        title: "Watchlist",
        path: "/watchlist",
        endpoint: "/api/user-movie-data/movies",
        ordered: "Next Up",
    },
    {
        title: "Library",
        path: "/library",
        endpoint: "/api/user-movie-data/movies",
        ordered: "Favorites",
    },
    {
        title: "History",
        path: "/history",
        endpoint: "/api/user-movie-data/history",
    },
];

/**
 * the visitor's Watchlist or Library, with the records that put its films there. the list they arrange, Next Up or
 * Favorites, holds a film of its own.
 */
function savedFilm(ordered: string, url: URL) {
    const arranged = url.searchParams.get("sort") === "place";
    if (ordered === "Next Up")
        return {
            json: savedMoviePage(arranged ? 2 : 1, 1, {
                user_on_watchlist: true,
                user_next_up: arranged,
            }),
        };
    const favorites = savedMoviePage(2, 1, {
        user_watched: true,
        user_liked: true,
        user_favorite: true,
    });
    if (arranged) return { json: favorites };
    // the watched films include the favorite, where Later leaves Next Up's out
    const watched = savedMoviePage(1, 2, { user_watched: true });
    return {
        json: {
            ...watched,
            results: [...watched.results.slice(0, 1), ...favorites.results],
        },
    };
}

/** a waiting list's first placeholder. its box is as tall as the window with nothing in it, so the box isn't enough. */
function listPlaceholder(list: { title: string; ordered?: string }) {
    if (list.title === "History")
        return 'main [aria-label="Loading history"] > *';
    const film = 'div:has(> article[aria-label="Loading film title"])';
    return list.ordered
        ? `main [aria-label="Loading films"] ${film}`
        : `main ${film}`;
}

function filmPlaceholder(page: Page) {
    return page
        .getByRole("article", {
            name: "Loading film title",
            includeHidden: true,
        })
        .first()
        .locator("..");
}

for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
]) {
    test.describe(`waiting lists at ${viewport.width}×${viewport.height}`, () => {
        test.use({
            viewport,
            hasTouch: viewport.width === 390,
            reducedMotion: "reduce",
        });

        for (const { title, path, endpoint, ordered } of waitingLists) {
            test(`the footer stays below the waiting list on ${title}`, async ({
                page,
            }, info) => {
                await serveFilmImages(page);
                const history = title === "History";
                const privateList = history || !!ordered;
                await page.route(`**${sessionPath}`, (route) =>
                    route.fulfill(
                        privateList
                            ? {
                                  json: {
                                      meta: { is_authenticated: true },
                                      data: { user: viewer },
                                  },
                              }
                            : anonymous,
                    ),
                );
                const release = await holdRead(page, endpoint, (url) =>
                    ordered
                        ? savedFilm(ordered, url)
                        : {
                              json: history
                                  ? historyPage([historyEntry(1)])
                                  : moviePage(1, 1),
                          },
                );
                const fixedList = gate();
                if (ordered) {
                    await page.route(
                        (url) =>
                            url.pathname === endpoint &&
                            url.searchParams.get("sort") === "place",
                        async (route) => {
                            await fixedList.wait;
                            await route.fulfill(
                                savedFilm(
                                    ordered,
                                    new URL(route.request().url()),
                                ),
                            );
                        },
                    );
                }

                const heading = page.getByRole("heading", {
                    name: title,
                    level: 1,
                });
                const statusName = history
                    ? "Loading history"
                    : "Loading films";
                const status = page.getByRole("status", { name: statusName });
                const placeholderSelector = listPlaceholder({ title, ordered });
                const placeholder = page.locator(placeholderSelector).first();
                const wrapper = privateList ? status : heading.locator("../..");
                const ready = page.getByRole("link", {
                    name: history ? "Entry 1" : "Movie 1",
                    exact: true,
                });
                const readFrames = await samplePageFrames(page, {
                    main: "main",
                    heading: "main h1",
                    placeholder: placeholderSelector,
                    ready: history
                        ? 'main a[href^="/movie/1?"]'
                        : 'main article[aria-label="Movie 1"]',
                    spinner: "main .chakra-spinner",
                });

                try {
                    await page.goto(path);
                    await expect(heading).toBeVisible();
                    await expect(placeholder).toBeVisible();
                    await page.waitForTimeout(pastQuietSecond);
                    await expect(placeholder).toBeVisible();
                    await expect(wrapper).toHaveCSS(
                        "min-height",
                        `${viewport.height}px`,
                    );
                    if (!privateList)
                        await expect(
                            page.getByText("Loading results...", {
                                exact: true,
                            }),
                        ).toBeVisible();
                    await scanPage(page, info);

                    if (ordered) {
                        fixedList.release();
                        const region = page.getByRole("region", {
                            name: ordered,
                        });
                        await expect(
                            region.getByRole("article", { name: "Movie 2" }),
                        ).toBeVisible();
                        await expect(placeholder).toBeVisible();
                        await scanPage(page, info);
                    }
                    release();
                    await expect(ready).toBeVisible();
                    await expect(placeholder).toHaveCount(0);
                    await scanPage(page, info);

                    const frames = await readFrames();
                    const firstReady = frames.findIndex(
                        ({ parts }) => parts.ready,
                    );
                    expect(firstReady).toBeGreaterThan(0);
                    const unready = framesFrom(
                        frames.slice(0, firstReady),
                        "main",
                    );
                    const waiting = framesFrom(unready, "placeholder");
                    // the spinner may show until the page's code has come, and its heading with it
                    expect(
                        framesFrom(unready, "heading").filter(
                            ({ parts }) => parts.spinner,
                        ).length,
                        "frames with a spinner once the heading shows",
                    ).toBe(0);
                    // a frame with neither the placeholders nor the films counts too
                    expect(
                        Math.min(
                            ...unready.map(
                                ({ footerGap }) => footerGap ?? -Infinity,
                            ),
                        ),
                        "the footer's smallest gap below the window",
                    ).toBeGreaterThanOrEqual(0);
                    const readyHeading = frames[firstReady]?.parts.heading;
                    if (!readyHeading)
                        throw new Error(
                            "Expected a heading in the ready frame",
                        );
                    for (const { parts } of waiting) {
                        // the web font may change the text width of a left-aligned heading
                        expect(parts.heading).toMatchObject({
                            top: readyHeading.top,
                            bottom: readyHeading.bottom,
                            left: readyHeading.left,
                        });
                    }

                    const firstPlaceholder = waiting[0]?.parts.placeholder;
                    expect(firstPlaceholder).toBeTruthy();
                    if (ordered) {
                        expect(
                            waiting.at(-1)?.parts.placeholder?.top,
                        ).toBeGreaterThan(firstPlaceholder?.top ?? Infinity);
                    } else {
                        for (const { parts } of waiting)
                            expect(parts.placeholder?.top).toBe(
                                firstPlaceholder?.top,
                            );
                    }
                    if (history) {
                        expect(frames[firstReady]?.footerGap).toBeLessThan(0);
                    }
                } finally {
                    fixedList.release();
                    release();
                }
            });
        }
    });
}

test.describe("Explore's open filters, over the bottom bar", () => {
    test.use({
        viewport: { width: 390, height: 480 },
        hasTouch: true,
        reducedMotion: "no-preference",
    });

    test("their button takes a tap while the page fades in", async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        await page.route(`**${sessionPath}`, (route) =>
            route.fulfill(anonymous),
        );
        // stops the page's fade partway
        await page.addInitScript(() => {
            const animate = Element.prototype.animate;
            Element.prototype.animate = function (keyframes, options) {
                const animation = animate.call(this, keyframes, options);
                if (this.querySelector('nav[aria-label="Film filters"]')) {
                    animation.pause();
                    animation.currentTime = 80;
                }
                return animation;
            };
        });
        await page.goto("/browse");
        const opener = filterBar(page).getByRole("button", { name: "Filters" });
        await expect(opener).toBeVisible();
        const held = () =>
            page.evaluate(
                () =>
                    document
                        .getAnimations()
                        .filter(({ playState }) => playState === "paused")
                        .length,
            );
        await expect.poll(held).toBe(1);
        // the open sheet hides the bar from a screen reader, and so from these checks
        const bar = await boxOf(bottomBar(page));
        await opener.tap();
        const sheet = page.getByRole("dialog", {
            name: "Filters",
            exact: true,
        });
        await expect(sheet).toBeVisible();
        await sheet.evaluate((element) =>
            Promise.allSettled(
                element.getAnimations().map((motion) => motion.finished),
            ),
        );
        const button = await boxOf(
            sheet.getByRole("button", { name: /^Show/ }),
        );
        const x = button.x + button.width / 2;
        const y = button.y + button.height / 2;
        expect(y, "the button is at the bar").toBeGreaterThan(bar.y);
        expect(y).toBeLessThan(bar.y + bar.height);
        await page.touchscreen.tap(x, y);
        await expect(sheet).toBeHidden();
        expect(new URL(page.url()).pathname).toBe("/browse");
        expect(await held()).toBe(1);
        await page.evaluate(() => {
            for (const animation of document.getAnimations())
                if (animation.playState === "paused") animation.play();
        });
        await scanPage(page, info);
    });
});

test("Explore waits offline for an unread sort and reads it once when online", async ({
    context,
    page,
}, info) => {
    await serveFilmImages(page);
    const sort = "vote_average.desc";
    const sorts: string[] = [];
    await page.route("**/api/movies/browse?*", (route) => {
        const selected = new URL(route.request().url()).searchParams.get(
            "sort_by",
        );
        if (selected === sort) sorts.push(selected);
        return route.fulfill({ json: moviePage(selected === sort ? 2 : 1, 1) });
    });

    await page.goto("/browse");
    await expect(page.getByRole("article", { name: "Movie 1" })).toBeVisible();
    await context.setOffline(true);
    try {
        await page.getByRole("combobox", { name: "Sort by" }).click();
        await page.getByRole("option", { name: "Highest Rated" }).click();
        await expect(
            page.getByRole("heading", { name: "Highest-rated films" }),
        ).toBeVisible();
        await expect(
            page.getByText("Loading results...", { exact: true }),
        ).toBeVisible();
        await expect(filmPlaceholder(page)).toBeVisible();
        await page.waitForTimeout(pastQuietSecond);
        await expect(filmPlaceholder(page)).toBeVisible();
        await expect(page.getByText(/No films match|^0 results$/)).toHaveCount(
            0,
        );
        await expect(pageSpinner(page)).toHaveCount(0);
        await scanPage(page, info);
        expect(sorts).toEqual([]);
    } finally {
        await context.setOffline(false);
    }
    await expect(page.getByRole("article", { name: "Movie 2" })).toBeVisible();
    expect(sorts).toEqual([sort]);
    await scanPage(page, info);
});

const signedIn = {
    json: { meta: { is_authenticated: true }, data: { user: viewer } },
};

for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
]) {
    test.describe(`returning at ${viewport.width}×${viewport.height}`, () => {
        const phone = viewport.width === 390;
        test.use({ viewport, hasTouch: phone, reducedMotion: "reduce" });

        for (const wait of [...waits, ...waitingLists]) {
            const label = "name" in wait ? wait.name : wait.title;
            test(`Back stands at the top while ${label} waits`, async ({
                page,
            }, info) => {
                await serveFilmImages(page);
                const list = "endpoint" in wait ? wait : undefined;
                const history = wait.path === "/history";
                const redirect = label === "the Watchlist redirect";
                const explore = wait.path === "/browse";
                const privateList = history || !!list?.ordered;
                const endpoint = list?.endpoint;
                const answer = (url: URL) =>
                    list?.ordered || redirect
                        ? savedFilm(list?.ordered ?? "Next Up", url)
                        : {
                              json: history
                                  ? historyPage([historyEntry(1)])
                                  : moviePage(1, 1),
                          };
                await page.route(`**${sessionPath}`, (route) =>
                    route.fulfill(
                        privateList || redirect || label === "signed-in Home"
                            ? signedIn
                            : anonymous,
                    ),
                );
                if (privateList || redirect) {
                    await page.route(
                        (url) =>
                            url.pathname ===
                            (endpoint ?? "/api/user-movie-data/movies"),
                        (route) =>
                            route.fulfill(
                                answer(new URL(route.request().url())),
                            ),
                    );
                }
                if (label === "signed-in Home") (await holdPage(page, label))();

                const main = page.getByRole("main");
                const heading = (name: string) =>
                    main.getByRole("heading", { name, level: 1, exact: true });
                await page.goto(wait.path);
                await expect(
                    heading(redirect ? "Watchlist" : wait.title),
                ).toBeVisible();

                if (explore) {
                    await main
                        .getByRole("link", { name: "Movie 1", exact: true })
                        .click();
                } else {
                    const link = phone
                        ? pageLink(page, "Explore")
                        : page.getByRole("banner").getByRole("link", {
                              name: "Explore",
                              exact: true,
                          });
                    await link.click();
                }
                const source = explore
                    ? heading("Movie 1")
                    : heading("Popular films");
                await expect(source).toBeVisible();

                const release = endpoint
                    ? await holdRead(page, endpoint, answer)
                    : await holdPage(page, label);
                const login = gate();
                try {
                    if (redirect) {
                        await page.route(
                            (url) =>
                                url.pathname === "/src/pages/user/Login.tsx",
                            async (route) => {
                                await login.wait;
                                await route.continue();
                            },
                        );
                    }
                    // a reload on the page being left drops the previous page's in-memory queries
                    if (explore) await waitForFilmReady(page);
                    await page.reload();
                    await expect(source).toBeVisible();
                    if (explore) await waitForFilmReady(page);
                    if (!explore)
                        await expect(
                            main.getByRole("link", {
                                name: "Movie 1",
                                exact: true,
                            }),
                        ).toBeVisible();
                    await page.evaluate(() => {
                        document.documentElement.style.scrollBehavior =
                            "smooth";
                    });
                    await scrollPageBy(page, 3000);
                    expect(await readScroll(page)).toBeGreaterThan(200);

                    const placeholderSelector = listPlaceholder(
                        list ?? { title: "" },
                    );
                    const placeholder = page
                        .locator(placeholderSelector)
                        .first();
                    const readFrames = await samplePageFrames(page, {
                        main: "main",
                        bar: "header",
                        heading: "main h1",
                        placeholder: placeholderSelector,
                        ready: !list
                            ? "main h1"
                            : history
                              ? 'main a[href^="/movie/1?"]'
                              : 'main article[aria-label="Movie 1"]',
                    });
                    await page.goBack();
                    const footer = page.getByRole("contentinfo");
                    const banner = page.getByRole("banner");
                    const visibleWait = list ? placeholder : pageSpinner(page);
                    await expect(visibleWait).toBeVisible();
                    await expect(async () => {
                        expect(await readScroll(page)).toBe(0);
                        expect(await topOf(footer)).toBeGreaterThanOrEqual(
                            viewport.height,
                        );
                        expect(await topOf(main)).toBeGreaterThanOrEqual(
                            await footOf(banner),
                        );
                    }).toPass();
                    await scanPage(page, info, { waiting: !list });

                    release();
                    if (redirect) {
                        await expect(page).toHaveURL(/\/login\?next=/);
                        await expect(visibleWait).toBeVisible();
                        await scanPage(page, info, { waiting: true });
                        login.release();
                    }
                    await expect(heading(wait.title)).toBeVisible();
                    if (list) await expect(placeholder).toHaveCount(0);
                    await scanPage(page, info);

                    const path = new URL(wait.path, target.baseURL).pathname;
                    const frames = (await readFrames()).filter(
                        (frame) =>
                            frame.path === path ||
                            (redirect && frame.path === "/login"),
                    );
                    const firstReady = frames.findIndex(
                        ({ parts }) => parts.ready,
                    );
                    expect(firstReady).toBeGreaterThan(0);
                    const waiting = framesFrom(
                        frames.slice(0, firstReady),
                        "main",
                    );
                    if (list) framesFrom(waiting, "heading", "placeholder");
                    const first = waiting[0]?.parts;
                    const loadingHeading = waiting.find(
                        ({ parts }) => parts.heading,
                    )?.parts.heading;
                    for (const { parts, footerGap, scrollY } of waiting) {
                        expect(scrollY).toBe(0);
                        expect(footerGap ?? -Infinity).toBeGreaterThanOrEqual(
                            0,
                        );
                        expect(parts.main).toMatchObject({
                            top: first?.main?.top,
                            left: first?.main?.left,
                        });
                        expect(parts.main?.top).toBeGreaterThanOrEqual(
                            parts.bar?.bottom ?? Infinity,
                        );
                        if (parts.heading) {
                            expect(parts.heading).toMatchObject({
                                top: loadingHeading?.top,
                                bottom: loadingHeading?.bottom,
                                left: loadingHeading?.left,
                            });
                        }
                    }
                } finally {
                    release();
                    login.release();
                }
            });
        }
    });
}

test.describe("returning to a saved place after a held read", () => {
    test.use({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
    });

    for (const scenario of [
        {
            name: "a film",
            path: "/movie/1",
            title: "Movie 1",
            region: "Cast",
            link: "Imani Cole",
        },
        {
            name: "a person",
            path: "/person/1",
            title: "Imani Cole",
            region: "Films",
            link: "Movie 1",
        },
    ]) {
        test(`the Back link waits at the top of ${scenario.name} before landing`, async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            await page.route(`**${sessionPath}`, (route) =>
                route.fulfill(anonymous),
            );
            await page.goto(scenario.path);
            const link = page
                .getByRole("region", { name: scenario.region, exact: true })
                .getByRole("link", { name: scenario.link, exact: true });
            await expect(link).toBeVisible();
            await centerInWindow(link);
            // a click can scroll a link that is still settling, so its place is read as it is pressed
            const top = await link.evaluate((control: HTMLElement) => {
                const place = control.getBoundingClientRect().top;
                control.click();
                return Math.round(place);
            });
            const source = page.getByRole("heading", {
                name: scenario.link,
                level: 1,
                exact: true,
            });
            await expect(source).toBeVisible();
            if (scenario.name === "a person") await waitForFilmReady(page);
            const release = await holdPage(page, scenario.name);
            try {
                await page.reload();
                await expect(source).toBeVisible();
                if (scenario.name === "a person") await waitForFilmReady(page);
                await scrollPageBy(page, 2000);
                expect(await readScroll(page)).toBeGreaterThan(0);
                await page
                    .getByRole("link", {
                        name: `Back to ${scenario.title}`,
                        exact: true,
                    })
                    .evaluate((control: HTMLElement) => control.click());
                await expect(pageSpinner(page)).toBeVisible();
                expect(await readScroll(page)).toBe(0);
                expect(
                    await topOf(page.getByRole("contentinfo")),
                ).toBeGreaterThanOrEqual(800);
                await scanPage(page, info, { waiting: true });
                release();
                await expect(link).toBeFocused();
                await expect
                    .poll(async () => Math.abs((await topOf(link)) - top))
                    .toBeLessThanOrEqual(2);
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    }

    for (const measured of [false, true]) {
        test(`the Back link waits at the top of ${measured ? "Watchlist" : "Explore"} before restoring its scroll`, async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            await page.route(`**${sessionPath}`, (route) =>
                route.fulfill(measured ? signedIn : anonymous),
            );
            if (measured) await page.clock.install();
            const endpoint = measured
                ? "/api/user-movie-data/movies"
                : "/api/movies/browse";
            const answer = {
                json: measured
                    ? savedMoviePage(1, 39, { user_on_watchlist: true })
                    : moviePage(1, 39),
            };
            const ordered = (url: URL) =>
                url.searchParams.get("sort") === "place";
            await page.route(
                (url) => url.pathname === endpoint,
                (route) =>
                    route.fulfill(
                        ordered(new URL(route.request().url()))
                            ? { json: moviePage(1, 0) }
                            : answer,
                    ),
            );
            const log = loggedFilm(9, { user_on_watchlist: true });
            if (measured) {
                await serveFilmLog(page, log);
                await page.route("**/api/movies/9", (route) =>
                    route.fulfill({
                        json: {
                            ...filmDetail(9),
                            user_movie_data: log.record,
                        },
                    }),
                );
            }
            await page.goto(measured ? "/watchlist" : "/browse");
            const main = page.getByRole("main");
            const poster = main.getByRole("link", {
                name: "Movie 9",
                exact: true,
            });
            await revealGridPoster(page, main, poster);
            await centerInWindow(poster);
            const saved = await readScroll(page);
            expect(saved).toBeGreaterThan(0);
            const positionWasSaved = () =>
                page.evaluate(
                    (position) =>
                        Object.entries(sessionStorage).some(([key, entry]) => {
                            if (!key.startsWith("scroll-")) return false;
                            const stored: { position?: number } =
                                JSON.parse(entry);
                            return stored.position === position;
                        }),
                    saved,
                );
            await expect.poll(positionWasSaved).toBe(true);
            await poster.click();
            const source = main.getByRole("heading", {
                name: "Movie 9",
                level: 1,
                exact: true,
            });
            await expect(source).toBeVisible();

            await waitForFilmReady(page);
            if (measured) await expectFilmLog(page, log);
            const release = await holdRead(page, endpoint, answer);
            if (measured) {
                await page.route(
                    (url) => url.pathname === endpoint && ordered(url),
                    (route) => route.fulfill({ json: moviePage(1, 0) }),
                );
            }
            try {
                // expire unused queries without losing the measurements that a reload would clear
                if (measured) await page.clock.fastForward(31 * 60 * 1000);
                else await page.reload();
                await expect(source).toBeVisible();
                await waitForFilmReady(page);
                await scrollPageBy(page, 2000);
                expect(await readScroll(page)).toBeGreaterThan(0);
                await main
                    .getByRole("link", {
                        name: measured
                            ? "Back to Watchlist"
                            : "Back to Results",
                        exact: true,
                    })
                    .evaluate((control: HTMLElement) => control.click());
                const placeholder = measured
                    ? page.getByRole("status", { name: "Loading films" })
                    : filmPlaceholder(page);
                await expect(placeholder).toBeVisible();
                expect(await readScroll(page)).toBe(0);
                expect(
                    await topOf(page.getByRole("contentinfo")),
                ).toBeGreaterThanOrEqual(800);
                await scanPage(page, info);
                expect(await positionWasSaved()).toBe(true);
                release();
                await expect(poster).toBeVisible();
                await expect
                    .poll(async () =>
                        Math.abs((await readScroll(page)) - saved),
                    )
                    .toBeLessThanOrEqual(2);
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    }
});

test.describe("page fades on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test("Home, Explore and a film share a still shell on opening and return", async ({
        page,
    }, info) => {
        await page.route(`**${sessionPath}`, (route) =>
            route.fulfill(anonymous),
        );
        await serveFilmImages(page);
        await page.goto("/");
        const home = page.getByRole("heading", {
            name: waits[0].title,
            level: 1,
        });
        await expect(home).toBeVisible();
        await scanPage(page, info);

        const shell = [
            page.getByRole("banner"),
            bottomBar(page),
            page.getByRole("contentinfo"),
        ];
        const originals = await Promise.all(
            shell.map((part) => part.elementHandle()),
        );
        const bars = shell.slice(0, 2);
        const places = await boxesAtOnce(page, bars);
        const readBars = await samplePageFrames(page, {
            top: "header",
            bottom: 'nav[aria-label="Main"]:not(header nav)',
        });
        const readExplore = await samplePageFades(page, shell);
        await pageLink(page, "Explore").tap();
        const explore = page.getByRole("heading", {
            name: "Popular films",
            level: 1,
        });
        await expect(explore).toBeVisible();
        await scanPage(page, info);
        expect(await readExplore()).toEqual([
            { path: "/browse", heading: true, back: false, shell: false },
        ]);
        for (const { parts } of await readBars()) {
            expect(parts).toEqual({ top: places[0], bottom: places[1] });
        }

        const main = page.getByRole("main");
        const poster = main.getByRole("link", { name: "Movie 1", exact: true });
        const back = main.getByRole("link", {
            name: "Back to Results",
            exact: true,
        });
        const film = main.getByRole("heading", { name: "Movie 1", level: 1 });
        const release = await holdPage(page, "a film");
        const readFilm = await samplePageFades(page, shell);
        try {
            await poster.tap();
            await expect(back).toBeVisible();
            await expect(film).toBeVisible();
            await scanPage(page, info);
            release();
            await waitForFilmReady(page);
            await scanPage(page, info);
            await back.tap();
            await expect(explore).toBeVisible();
            await scanPage(page, info);
            expect(await readFilm()).toEqual([
                { path: "/movie/1", heading: false, back: true, shell: false },
                { path: "/movie/1", heading: true, back: false, shell: false },
            ]);
            expect(await boxesAtOnce(page, bars)).toEqual(places);
            for (const [index, part] of shell.entries()) {
                expect(
                    await part.evaluate(
                        (element, original) => element === original,
                        originals[index],
                    ),
                ).toBe(true);
            }

            const readBack = await samplePageFades(page, shell);
            await page.goBack();
            await expect(film).toBeVisible();
            await waitForFilmReady(page);
            await scanPage(page, info);
            expect(await readBack()).toEqual([]);
        } finally {
            release();
        }
    });
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test.describe(`held content with motion set to ${reducedMotion}`, () => {
        test.use({ reducedMotion });

        test("a person's details replace the held area while Back stays in place", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            const release = await holdPage(page, "a person");
            try {
                await page.goto("/person/1");
                const back = page.getByRole("link", {
                    name: "Back to Results",
                });
                const heading = page.getByRole("heading", {
                    name: "Imani Cole",
                    level: 1,
                });
                await expect(back).toBeVisible();
                await expect(heading).toHaveCount(0);
                await scanPage(page, info, { waiting: true });
                const oldBack = await back.elementHandle();
                const place = await boxOf(back);
                const read = await samplePageFades(page);
                release();
                await expect(heading).toBeVisible();
                await scanPage(page, info);
                expect(await read()).toEqual(
                    reducedMotion === "reduce"
                        ? []
                        : [
                              {
                                  path: "/person/1",
                                  heading: true,
                                  back: false,
                                  shell: false,
                              },
                          ],
                );
                expect(await boxOf(back)).toEqual(place);
                expect(
                    await back.evaluate((link, old) => link === old, oldBack),
                ).toBe(true);
            } finally {
                release();
            }
        });
    });
}

test("a person opened from an address brings in Back as its code comes, then the details", async ({
    page,
}, info) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await serveFilmImages(page);
    const code = gate();
    await page.route(
        (url) => url.pathname === "/src/pages/person/PersonDetail.tsx",
        async (route) => {
            await code.wait;
            await route.continue();
        },
    );
    const release = await holdPage(page, "a person");
    try {
        // Firefox holds the load event back for the code
        await page.goto("/person/1", { waitUntil: "domcontentloaded" });
        await expect(
            page.getByRole("contentinfo"),
            "the page waits for its code",
        ).toBeAttached();
        const back = page.getByRole("main").getByRole("link");
        await expect(back).toHaveCount(0);
        const read = await samplePageFades(page);
        code.release();
        await expect(back).toHaveAccessibleName("Back to Results");
        await scanPage(page, info, { waiting: true });
        release();
        await expect(
            page.getByRole("heading", { name: "Imani Cole", level: 1 }),
        ).toBeVisible();
        await scanPage(page, info);
        expect(await read()).toEqual([
            { path: "/person/1", heading: false, back: true, shell: false },
            { path: "/person/1", heading: true, back: false, shell: false },
        ]);
    } finally {
        code.release();
        release();
    }
});

test("a person opened from a film brings in Back, then the details as they come", async ({
    page,
}, info) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await serveFilmImages(page);
    await page.route(`**${sessionPath}`, (route) => route.fulfill(anonymous));
    await page.goto("/movie/1");
    await waitForFilmReady(page);
    const release = await holdPage(page, "a person");
    try {
        const read = await samplePageFades(page);
        await page
            .getByRole("region", { name: "Cast", exact: true })
            .getByRole("link", { name: "Imani Cole", exact: true })
            .click();
        await expect(
            page.getByRole("link", { name: "Back to Movie 1", exact: true }),
        ).toBeVisible();
        await scanPage(page, info, { waiting: true });
        release();
        await expect(
            page.getByRole("heading", { name: "Imani Cole", level: 1 }),
        ).toBeVisible();
        await scanPage(page, info);
        // the film page's own opening can still be fading as the reading starts
        const fades = (await read()).filter(({ path }) => path === "/person/1");
        expect(fades).toEqual([
            { path: "/person/1", heading: false, back: true, shell: false },
            { path: "/person/1", heading: true, back: false, shell: false },
        ]);
    } finally {
        release();
    }
});

test("a return fades newly read Home content and shows replacements for list placeholders at once", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    (await holdPage(page, "signed-in Home"))();
    const home = page.getByRole("main").getByRole("heading", { level: 1 });
    await page.goto("/");
    await expect(home).toHaveText("Welcome back, Viewer");
    await page
        .getByRole("banner")
        .getByRole("link", { name: "Explore", exact: true })
        .click();
    const explore = page.getByRole("heading", {
        name: "Popular films",
        level: 1,
    });
    await expect(explore).toBeVisible();

    const releaseHome = await holdPage(page, "signed-in Home");
    const releaseExplore = await holdRead(page, "/api/movies/browse", {
        json: moviePage(1, 1),
    });
    try {
        await page.reload();
        await expect(filmPlaceholder(page)).toBeVisible();
        await scanPage(page, info);
        const readList = await samplePartFades(page, {
            heading: "main h1",
            film: 'main article[aria-label="Movie 1"]',
        });
        releaseExplore();
        await expect(
            page
                .getByRole("main")
                .getByRole("link", { name: "Movie 1", exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        expect(await readList()).toEqual([]);

        const readHome = await samplePageFades(page);
        await page.goBack();
        await expect(home).toHaveCount(0);
        await scanPage(page, info, { waiting: true });
        releaseHome();
        await expect(home).toHaveText("Welcome back, Viewer");
        await scanPage(page, info);
        expect(await readHome()).toEqual([
            { path: "/", heading: true, back: false, shell: false },
        ]);
    } finally {
        releaseExplore();
        releaseHome();
    }
});

const filmTitle = (page: Page) =>
    page.getByRole("heading", { level: 1, name: "Movie 1", exact: true });
const filmBack = (page: Page) =>
    page.getByRole("main").getByRole("link", { name: "Back to Results" });
const filmPoster = (page: Page) =>
    page.getByRole("img", { name: "Poster for Movie 1", exact: true });
const filmLink = (page: Page) =>
    page.getByRole("main").getByRole("link", { name: "Movie 1", exact: true });

/** serves Explore's first page, with the same still for its first film as that film's details have, but for `film` */
async function serveBrowse(
    page: Page,
    film: Partial<ReturnType<typeof moviePage>["results"][number]> = {},
) {
    const list = moviePage(1, 20);
    const [first, ...rest] = list.results;
    if (!first) throw new Error("Expected a film");
    await page.route("**/api/movies/browse*", (route) =>
        route.fulfill({
            json: {
                ...list,
                results: [
                    {
                        ...first,
                        backdrop_path: fullMovieDetail(1).backdrop_path,
                        ...film,
                    },
                    ...rest,
                ],
            },
        }),
    );
}

async function browseWithMatchingStill(page: Page) {
    await serveBrowse(page);
    await page.route(`**${sessionPath}`, (route) => route.fulfill(anonymous));
    await page.goto("/browse");
    await expect(filmLink(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => {}));
}

for (const width of [390, 1280]) {
    test.describe(`opening a film at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            reducedMotion: "no-preference",
        });

        test("keeps the opening parts while the loaded still and details fade in together", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            const release = await holdPage(page, "a film");
            await browseWithMatchingStill(page);
            const main = page.getByRole("main");
            const still = filmStill(page, "/still-1.jpg");
            const opening = [filmBack(page), filmPoster(page), filmTitle(page)];
            const readFrames = await samplePageFrames(page, {
                back: 'main a[aria-label="Back to Results"]',
                poster: 'main img[alt="Poster for Movie 1"]',
                title: "main h1",
            });
            try {
                await filmLink(page).click();
                await expect(filmTitle(page)).toBeVisible();
                await expect(page).toHaveTitle("Movie 1 | CineXplorer");
                await expect(filmControls(page)).toHaveCount(0);
                await expect(
                    main.getByRole("region", { name: "Cast" }),
                ).toHaveCount(0);
                await expect(still).toHaveJSProperty("complete", true);
                await expect(still).toHaveCSS("opacity", "0");
                const pictureSize = width === 390 ? "w1280" : "original";
                await expect(still).toHaveJSProperty(
                    "currentSrc",
                    `https://image.tmdb.org/t/p/${pictureSize}/still-1.jpg`,
                );
                await waitForPosterToSettle(page);
                await scanPage(page, info);
                const originals = await Promise.all(
                    opening.map((part) => part.elementHandle()),
                );
                const places = await boxesAtOnce(page, opening);
                const readFades = await samplePartFades(page, {
                    back: 'main a[aria-label="Back to Results"]',
                    poster: 'main img[alt="Poster for Movie 1"]',
                    title: "main h1",
                    still: 'main img[src$="/still-1.jpg"]',
                    titleFacts: "main h1 + div",
                    overview: "main div:has(> div > h1) + div p",
                    controls:
                        'main section[aria-label="Your film"], main button[aria-haspopup="dialog"]',
                    facts: "main dl",
                    cast: "main section[aria-labelledby] h2",
                });
                release();
                await waitForFilmReady(page);
                await expect(still).toHaveCSS("opacity", "1");
                await scanPage(page, info);
                const fades = await readFades();
                expect(fades.map(({ part }) => part).sort()).toEqual([
                    "cast",
                    "controls",
                    "facts",
                    "overview",
                    "still",
                    "titleFacts",
                ]);
                expect(new Set(fades.map(({ time }) => time)).size).toBe(1);
                expect(new Set(fades.map(({ duration }) => duration))).toEqual(
                    new Set([200]),
                );
                // the address can change while Explore is still in view
                const frames = framesFrom(
                    (await readFrames()).filter(
                        ({ path }) => path === "/movie/1",
                    ),
                    "back",
                    "poster",
                );
                const posterAtRest = JSON.stringify(places[1]);
                let settled = false;
                for (const { parts } of frames) {
                    expect(parts.title).toEqual(places[2]);
                    settled ||= JSON.stringify(parts.poster) === posterAtRest;
                    if (settled) expect(parts.poster).toEqual(places[1]);
                    // a font that comes late can change the width of the Back label
                    expect({ ...parts.back, right: 0 }).toEqual({
                        ...places[0],
                        right: 0,
                    });
                }
                expect(settled).toBe(true);
                expect(await boxesAtOnce(page, opening)).toEqual(places);
                for (const [index, part] of opening.entries()) {
                    expect(
                        await part.evaluate(
                            (element, original) => element === original,
                            originals[index],
                        ),
                    ).toBe(true);
                }
            } finally {
                release();
            }
        });

        test("a late still fades on its own without moving the film or shell", async ({
            page,
        }, info) => {
            const image = await serveFilmImages(page, { still: "hold" });
            const details = await holdPage(page, "a film");
            await browseWithMatchingStill(page);
            const still = filmStill(page, "/still-1.jpg");
            try {
                await filmLink(page).click();
                await expect(filmTitle(page)).toBeVisible();
                await image.requested;
                details();
                await waitForFilmReady(page);
                await scanPage(page, info);
                await expect(still).toHaveCSS("opacity", "0");
                const parts = [
                    page.getByRole("banner"),
                    filmTitle(page),
                    filmPoster(page),
                    filmControls(page),
                    page.getByRole("contentinfo"),
                    ...(width === 390 ? [bottomBar(page)] : []),
                ];
                const boxes = await boxesAtOnce(page, parts);
                const readFades = await samplePartFades(page, {
                    still: 'main img[src$="/still-1.jpg"]',
                    title: "main h1",
                    top: "header",
                    footer: "footer",
                });
                image.release();
                await expect(still).toHaveCSS("opacity", "1");
                expect(await boxesAtOnce(page, parts)).toEqual(boxes);
                expect(await readFades()).toEqual([
                    { part: "still", duration: 400, time: expect.any(Number) },
                ]);
                await scanPage(page, info);
            } finally {
                details();
                image.release();
            }
        });
    });
}

/**
 * Explore's films whose poster crosses a credit of theirs on its way: on a phone the second name, which starts a line of
 * its own beside the poster, from about 30 to 100 ms, and in a wide window the only one, from about 60 to 90 ms
 */
const creditedFilms = {
    phone: { id: 2, names: ["Maximiliano Fernández de la Fuente", "Bo Li"] },
    wide: { id: 6, names: ["Ada Long"] },
};
type CreditedFilm = (typeof creditedFilms)["phone"];

const creditedCard = (page: Page, { id }: CreditedFilm) =>
    page
        .getByRole("main")
        .getByRole("link", { name: `Movie ${id}`, exact: true });
const crossedCredit = (page: Page, { names }: CreditedFilm) =>
    page
        .getByRole("main")
        .getByRole("link", { name: names.at(-1), exact: true })
        .first();

async function serveCreditedFilm(page: Page, { id, names }: CreditedFilm) {
    await serveBrowse(page);
    await page.route(`**${sessionPath}`, (route) => route.fulfill(anonymous));
    const film = filmDetail(id);
    const crew = names.map((name, index) => ({
        id: index + 101,
        name,
        job: "Director",
        profile_path: null,
    }));
    await page.route(`**/api/movies/${id}`, (route) =>
        route.fulfill({ json: { ...film, crew } }),
    );
}

/** leaves the browser holding the film's details, so that its credits are there as it opens again */
async function openCreditedFilmOnce(page: Page, film: CreditedFilm) {
    const card = creditedCard(page, film);
    await page.goto("/browse");
    await card.click();
    await waitForFilmReady(page);
    await page.goBack();
    await expect(card.getByRole("img")).toHaveCSS("opacity", "1");
}

test.describe("tapping a film while its title fades in", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: "no-preference",
    });

    test("a tap reaches a credit the poster is crossing 60 ms after the title shows", async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        const film = creditedFilms.phone;
        await serveCreditedFilm(page, film);
        const opener = creditedCard(page, film);
        const credit = crossedCredit(page, film);
        let isCrossed = false;
        // every tap has to land. one with the poster elsewhere by then shows nothing about it, so another is tried.
        for (let tries = 0; !isCrossed && tries < 3; tries++) {
            await openCreditedFilmOnce(page, film);
            isCrossed = await tapAfterFilmTitle(
                page,
                `Movie ${film.id}`,
                credit,
                travelPosterBox,
                () =>
                    opener.evaluate((element) => {
                        if (element instanceof HTMLElement) element.click();
                    }),
                { over: true },
            );
            await expect(page).toHaveURL(/\/person\/102\b/);
        }
        expect(isCrossed, "a tap with the poster under the finger").toBe(true);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await scanPage(page, info);
    });

    for (const destination of ["page", "bottom bar"]) {
        test(`a tap reaches the ${destination} 60 ms after the title shows`, async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            const release = await holdPage(page, "a film");
            const opener = filmLink(page);
            try {
                const { link, moving, url } =
                    destination === "page"
                        ? {
                              link: filmBack(page),
                              moving: "main h1",
                              url: /\/browse/,
                          }
                        : {
                              link: bottomBar(page).getByRole("link", {
                                  name: "Home",
                                  exact: true,
                              }),
                              moving: 'nav[aria-label="Main"]:not(header nav)',
                              url: /\/$/,
                          };
                let inMotion = false;
                // every tap has to land. one that comes after the motion shows nothing about it, so another is tried.
                for (let tries = 0; !inMotion && tries < 3; tries++) {
                    await browseWithMatchingStill(page);
                    if (destination === "bottom bar") {
                        await opener.scrollIntoViewIfNeeded();
                        await foldShell(page, 150);
                    }
                    inMotion = await tapAfterFilmTitle(
                        page,
                        "Movie 1",
                        link,
                        moving,
                        () =>
                            opener.evaluate((element) => {
                                if (element instanceof HTMLElement)
                                    element.click();
                            }),
                    );
                    await expect(page).toHaveURL(url);
                }
                expect(inMotion, "a tap during the motion").toBe(true);
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    }
});

const noteSources: {
    kind: string;
    id: number;
    title: string;
    poster: string | null;
    still?: string;
    /** what a signed-in visitor has saved for the film. without it, the visitor is signed out. */
    log?: FilmLog;
    open: (page: Page) => Promise<void>;
}[] = [
    {
        kind: "the large Watchlist card",
        id: 1,
        title: "Large card film",
        poster: null,
        still: "/home-watchlist-still.svg",
        log: loggedFilm(1, { user_on_watchlist: true, user_next_up: true }),
        async open(page) {
            (await holdPage(page, "signed-in Home"))();
            await supplyWatchlist(page, () => [
                watchlistFilm("Large card film", true, 1),
            ]);
            await page.goto("/");
            await lead(page, "Large card film").click();
        },
    },
    {
        kind: "the release calendar",
        id: 21,
        title: "Movie 21",
        poster: "/poster-21.jpg",
        async open(page) {
            await page.goto("/");
            await page
                .getByRole("region", { name: "Most anticipated", exact: true })
                .getByRole("link", { name: /Movie 21/ })
                .click();
        },
    },
    {
        kind: "a biography",
        id: 1,
        title: "Movie 1",
        poster: "/poster-1.jpg",
        still: "/still-1.jpg",
        async open(page) {
            await page.goto("/person/1");
            await page
                .getByRole("button", { name: "Read more", exact: true })
                .click();
            await page
                .getByRole("paragraph")
                .getByRole("link", { name: "Movie 1", exact: true })
                .click();
        },
    },
    {
        kind: "a search suggestion",
        id: 1,
        title: "Movie 1",
        poster: "/poster-1.jpg",
        async open(page) {
            await page.goto("/browse");
            await page
                .getByRole("combobox", { name: "Search films", exact: true })
                .fill("movie");
            await page
                .getByRole("listbox", { name: "Suggestions", exact: true })
                .getByRole("option", { name: /^Movie 1 \(/ })
                .click();
        },
    },
    {
        kind: "a logged film in History",
        id: 1,
        title: "Entry 1",
        poster: "/poster-1.jpg",
        log: loggedFilm(1, { user_watched: true }, ["2026-11-14"]),
        async open(page) {
            await page.route("**/api/user-movie-data/history?*", (route) =>
                route.fulfill({
                    json: historyPage([
                        historyEntry(1, { poster_path: "/poster-1.jpg" }),
                    ]),
                }),
            );
            await page.goto("/history");
            await page
                .getByRole("link", { name: "Entry 1", exact: true })
                .click();
        },
    },
    {
        kind: "a changed film in History",
        id: 2,
        title: "Film 2",
        poster: "/film-2.jpg",
        log: loggedFilm(2, { user_watched: true, user_rating: 8 }),
        async open(page) {
            await page.route("**/api/user-movie-data/history?*", (route) =>
                route.fulfill({
                    json: historyPage([historyChanges("rating", [2])]),
                }),
            );
            await page.goto("/history");
            await page
                .getByRole("link", { name: "Film 2", exact: true })
                .click();
        },
    },
    {
        kind: "Recently watched",
        id: 2,
        title: "Movie 2",
        poster: null,
        log: loggedFilm(2, { user_watched: true }, ["2026-12-12"]),
        async open(page) {
            (await holdPage(page, "signed-in Home"))();
            await page.goto("/");
            await page
                .getByRole("region", { name: "Recently watched", exact: true })
                .getByRole("link", { name: "Movie 2", exact: true })
                .click();
        },
    },
    {
        kind: "the hero credit",
        id: 947,
        title: "Lawrence of Arabia",
        poster: null,
        async open(page) {
            await page.route("**/api/movies/featured*", (route) =>
                route.fulfill({
                    json: {
                        tmdb_id: 947,
                        title: "Lawrence of Arabia",
                        release_date: "1962-12-11",
                        backdrop_path: "/hero-still.jpg",
                        tagline: null,
                        focus_point: null,
                        mirrored: false,
                        directors: [],
                    } satisfies components["schemas"]["FeaturedMovieSchema"],
                }),
            );
            await page.goto("/");
            await page
                .getByRole("link", { name: "Lawrence of Arabia", exact: true })
                .click();
        },
    },
];

/** a film's details as the server gives them to the visitor who opens it */
const detailOf = ({ id, title, log }: (typeof noteSources)[number]) => ({
    ...filmDetail(id),
    title,
    user_movie_data: log?.record ?? null,
});

test.describe("opening from a film link", () => {
    test.use({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
    });

    for (const source of noteSources) {
        test(`shows the note from ${source.kind} before adding the details`, async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            await page.route(`**${sessionPath}`, (route) =>
                route.fulfill(source.log ? signedIn : anonymous),
            );
            if (source.log) await serveFilmLog(page, source.log);
            const release = await holdRead(page, `/api/movies/${source.id}`, {
                json: detailOf(source),
            });
            const heading = page.getByRole("heading", {
                level: 1,
                name: source.title,
                exact: true,
            });
            try {
                await source.open(page);
                await expect(heading).toBeVisible();
                await expect(page).toHaveTitle(`${source.title} | CineXplorer`);
                if (source.poster) {
                    await expect(
                        page.getByRole("img", {
                            name: `Poster for ${source.title}`,
                        }),
                    ).toHaveAttribute(
                        "src",
                        `https://image.tmdb.org/t/p/w342${source.poster}`,
                    );
                }
                if (source.still)
                    await expect(filmStill(page, source.still)).toHaveCSS(
                        "opacity",
                        "0",
                    );
                await expect(filmControls(page)).toHaveCount(0);
                release();
                await waitForFilmReady(page);
                if (source.log) await expectFilmLog(page, source.log);
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    }

    test("an address opens without a heading and shows the details once ready", async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        const release = await holdPage(page, "a film");
        try {
            await page.goto("/movie/1");
            await expect(filmBack(page)).toBeVisible();
            await expect(page).toHaveTitle("Film | CineXplorer");
            await expect(
                page.getByRole("main").getByRole("heading", { level: 1 }),
            ).toHaveCount(0);
            await expect(filmControls(page)).toHaveCount(0);
            await scanPage(page, info, { waiting: true });
            release();
            await waitForFilmReady(page);
            await expect(filmTitle(page)).toBeVisible();
            await scanPage(page, info);
        } finally {
            release();
        }
    });
});

const posterMotionPreferences: ("no-preference" | "reduce")[] = [
    "no-preference",
    "reduce",
];
for (const reducedMotion of posterMotionPreferences) {
    test.describe(`correcting a film's poster with motion ${reducedMotion}`, () => {
        test.use({
            viewport: { width: 1280, height: 800 },
            deviceScaleFactor: 1,
            reducedMotion,
        });

        test("keeps the pressed poster until its replacement covers it", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            const releaseDetails = await holdRead(page, "/api/movies/1", {
                json: {
                    ...filmDetail(1),
                    title: "Corrected Movie 1",
                    poster_path: "/corrected-poster.jpg",
                },
            });
            const image = gate();
            await page.route("**/w342/corrected-poster.jpg", async (route) => {
                await image.wait;
                await route.fulfill({
                    contentType: "image/svg+xml",
                    body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="100%" height="100%" fill="#777"/></svg>',
                });
            });
            try {
                await browseWithMatchingStill(page);
                await expect(
                    filmLink(page).getByRole("img", { name: "Movie 1" }),
                ).toHaveCSS("opacity", "1");
                await scanPage(page, info);
                await filmLink(page).click();
                await expect(filmPoster(page)).toHaveCSS("opacity", "1");
                const poster = page.getByRole("img", {
                    name: "Poster for Corrected Movie 1",
                });
                releaseDetails();
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: "Corrected Movie 1",
                    }),
                ).toBeVisible();
                await expect(poster).toHaveAttribute("src", /\/poster-1\.jpg$/);
                await expect(poster).toHaveCSS("opacity", "1");
                await waitForPosterToSettle(page);
                const old = await poster.elementHandle();
                const place = await boxOf(poster);
                await scanPage(page, info);
                const readFades = await samplePartFades(page, {
                    replacement: 'main img[src$="/corrected-poster.jpg"]',
                });
                image.release();
                await expect(poster).toHaveAttribute(
                    "src",
                    /\/corrected-poster\.jpg$/,
                );
                await expect(poster).toHaveCSS("opacity", "1");
                expect(await old.evaluate((image) => image.isConnected)).toBe(
                    false,
                );
                expect(await boxOf(poster)).toEqual(place);
                expect(await readFades()).toEqual(
                    reducedMotion === "reduce"
                        ? []
                        : [
                              {
                                  part: "replacement",
                                  duration: 400,
                                  time: expect.any(Number),
                              },
                          ],
                );
                await scanPage(page, info);
            } finally {
                releaseDetails();
                image.release();
            }
        });
    });
}

test.describe("opening a film on a dense screen", () => {
    test.use({ deviceScaleFactor: 2, reducedMotion: "no-preference" });

    test("keeps a loaded poster in every frame as its larger copy fades in", async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        const releaseDetails = await holdPage(page, "a film");
        const largeImage = gate();
        const largeRequested = gate();
        const small = "https://image.tmdb.org/t/p/w342/poster-1.jpg";
        const large = "https://image.tmdb.org/t/p/w500/poster-1.jpg";
        await page.route(large, async (route) => {
            largeRequested.release();
            await largeImage.wait;
            await route.fulfill({
                contentType: "image/svg+xml",
                body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750"><rect width="100%" height="100%" fill="#777"/></svg>',
            });
        });
        try {
            await browseWithMatchingStill(page);
            const opener = filmLink(page);
            const card = opener.getByRole("img", { name: "Movie 1" });
            await expect(card).toHaveCSS("opacity", "1");
            await expect(card).toHaveJSProperty("currentSrc", small);
            await expect(card).toHaveJSProperty("naturalWidth", 342);
            const sample = await opener.evaluateHandle(
                (link, addresses) => {
                    const frames: {
                        path: string;
                        small: number;
                        large: number;
                    }[] = [];
                    const opacity = (image: HTMLImageElement) => {
                        if (!image.complete || !image.naturalWidth) return 0;
                        let combined = 1;
                        for (
                            let element: HTMLElement | null = image;
                            element;
                            element = element.parentElement
                        ) {
                            const style = getComputedStyle(element);
                            if (
                                style.display === "none" ||
                                style.visibility !== "visible"
                            )
                                return 0;
                            combined *= Number(style.opacity);
                        }
                        return combined;
                    };
                    let frame = 0;
                    const look = () => {
                        const [small, large] = addresses.map((address) =>
                            Math.max(
                                0,
                                ...Array.from(document.images)
                                    .filter(
                                        (image) => image.currentSrc === address,
                                    )
                                    .map(opacity),
                            ),
                        );
                        frames.push({ path: location.pathname, small, large });
                        frame = requestAnimationFrame(look);
                    };
                    link.addEventListener("click", look, {
                        capture: true,
                        once: true,
                    });
                    return {
                        frames,
                        stop() {
                            link.removeEventListener("click", look, {
                                capture: true,
                            });
                            cancelAnimationFrame(frame);
                            return frames;
                        },
                    };
                },
                [small, large],
            );
            try {
                await opener.click();
                await expect(filmTitle(page)).toBeVisible();
                await largeRequested.wait;
                await expect
                    .poll(() =>
                        sample.evaluate(({ frames }) =>
                            frames.some(({ path }) => path === "/movie/1"),
                        ),
                    )
                    .toBe(true);
                const poster = filmPoster(page);
                await waitForPosterToSettle(page);
                const place = await boxOf(poster);
                releaseDetails();
                await waitForFilmReady(page);
                await scanPage(page, info);
                largeImage.release();
                await expect(poster).toHaveJSProperty("currentSrc", large);
                await expect(poster).toHaveCSS("opacity", "1");
                expect(await boxOf(poster)).toEqual(place);

                const frames = await sample.evaluate((observer) =>
                    observer.stop(),
                );
                expect(
                    frames.filter(
                        ({ small, large }) => small === 0 && large === 0,
                    ),
                ).toEqual([]);
                expect(
                    frames.some(
                        ({ large, small }) =>
                            large > 0 && large < 1 && small === 1,
                    ),
                ).toBe(true);
                await scanPage(page, info);
            } finally {
                await sample.evaluate((observer) => observer.stop());
                await sample.dispose();
            }
        } finally {
            releaseDetails();
            largeImage.release();
        }
    });
});

const travelPosterBox =
    'main span:has(> picture > img[alt^="Poster for "]), main span:has(> img[alt^="Poster for "])';

async function waitForPosterToSettle(page: Page) {
    await page
        .locator(travelPosterBox)
        .evaluate((poster) =>
            Promise.allSettled(
                poster.getAnimations().map(({ finished }) => finished),
            ),
        );
}

/**
 * stops the poster's travel, and each named bar's slide, as they begin, then moves them all on by the same time. so what
 * they look like on the way doesn't depend on how many frames the browser draws. `began` is the frame each started in.
 */
async function holdTravel(page: Page, bars: Record<string, string>) {
    const travel = await page.evaluateHandle((bars) => {
        const held: { part: string; began: number; animation: Animation }[] =
            [];
        let drawn = 0;
        requestAnimationFrame(function count() {
            drawn++;
            requestAnimationFrame(count);
        });
        const hold = (part: string, animation: Animation) => {
            animation.pause();
            animation.currentTime = 0;
            held.push({ part, began: drawn, animation });
        };
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (keyframes, options) {
            const animation = animate.call(this, keyframes, options);
            if (JSON.stringify(keyframes).includes("transform"))
                hold("poster", animation);
            return animation;
        };
        document.addEventListener("transitionrun", ({ target }) => {
            for (const [part, selector] of Object.entries(bars))
                if (target instanceof Element && target.matches(selector))
                    for (const animation of target.getAnimations())
                        if (animation.playState !== "paused")
                            hold(part, animation);
        });
        // an effect that React runs twice in development leaves a canceled travel behind
        const current = () =>
            held.filter(({ animation }) => animation.playState === "paused");
        return {
            current,
            moveTo: async (time: number) => {
                for (const { animation } of current())
                    animation.currentTime = time;
                for (const _ of [1, 2])
                    await new Promise(requestAnimationFrame);
            },
            release: () => {
                Element.prototype.animate = animate;
                for (const { animation } of current()) animation.play();
            },
        };
    }, bars);
    const began = () =>
        travel.evaluate(({ current }) =>
            Object.fromEntries(
                current().map(({ part, began }) => [part, began]),
            ),
        );
    return {
        began,
        moveTo: (time: number) =>
            travel.evaluate(({ moveTo }, time) => moveTo(time), time),
        release: async () => {
            await travel.evaluate(({ release }) => release());
            await travel.dispose();
        },
    };
}

test("a film with no poster brings its placeholder in with its details", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    await page.route(`**${sessionPath}`, (route) => route.fulfill(anonymous));
    const answer = await holdRead(page, "/api/movies/1", {
        json: { ...filmDetail(1), poster_path: null },
    });
    try {
        await page.goto("/movie/1");
        await expect(filmBack(page)).toBeVisible();
        const readFades = await samplePartFades(page, {
            placeholder: 'main svg[aria-label="Poster for Movie 1"]',
            title: "main h1",
        });
        answer();
        await waitForFilmReady(page);
        await expect(filmPoster(page)).toBeVisible();
        const fades = await readFades();
        expect(fades.map(({ part }) => part).sort()).toEqual([
            "placeholder",
            "title",
        ]);
        expect(new Set(fades.map(({ time }) => time)).size).toBe(1);
        await scanPage(page, info);
    } finally {
        answer();
    }
});

test.describe("poster travel to a film with no still", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        reducedMotion: "no-preference",
    });

    test("passes under Back, which takes its press on the way", async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        const film = { ...filmDetail(1), backdrop_path: null };
        await serveBrowse(page, { backdrop_path: null });
        await page.route(`**${sessionPath}`, (route) =>
            route.fulfill(anonymous),
        );
        await page.route("**/api/movies/1", (route) =>
            route.fulfill({ json: film }),
        );
        await page.goto("/browse");
        const opener = filmLink(page);
        await expect(opener.getByRole("img", { name: "Movie 1" })).toHaveCSS(
            "opacity",
            "1",
        );
        // the card's top is off the window, so its poster comes down past Back
        await scrollPageBy(page, (await boxOf(opener)).y + 100);
        const card = await boxOf(opener);
        const travel = await holdTravel(page, {});
        await page.touchscreen.tap(
            card.x + card.width / 2,
            card.y + card.height - 40,
        );
        await expect
            .poll(async () => Object.keys(await travel.began()))
            .toEqual(["poster"]);
        await travel.moveTo(20);
        const back = filmBack(page);
        const [link, poster] = await boxesAtOnce(page, [
            back,
            page.locator(travelPosterBox),
        ]);
        expect(overlaps(link, poster), "the poster is at Back").toBe(true);
        await back.click({ trial: true, timeout: 3000 });
        await travel.release();
        await waitForPosterToSettle(page);
        await waitForFilmReady(page);
        await scanPage(page, info);
    });
});

for (const { width, film } of [
    { width: 390, film: creditedFilms.phone },
    { width: 1280, film: creditedFilms.wide },
]) {
    test.describe(`poster travel over credits at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            hasTouch: width === 390,
            reducedMotion: "no-preference",
        });

        test("leaves a press to the credit it crosses", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            await serveCreditedFilm(page, film);
            await openCreditedFilmOnce(page, film);
            const travel = await holdTravel(page, {});
            const card = creditedCard(page, film);
            if (width === 390) await card.tap();
            else await card.click();
            await expect
                .poll(async () => Object.keys(await travel.began()))
                .toEqual(["poster"]);
            const credit = crossedCredit(page, film);
            const poster = page.locator(travelPosterBox);
            let crossed = 0;
            for (let time = 0; time < 240; time += 20) {
                await travel.moveTo(time);
                const [link, box] = await boxesAtOnce(page, [credit, poster]);
                const x = (link.left + link.right) / 2;
                const y = (link.top + link.bottom) / 2;
                if (
                    x < box.left ||
                    x > box.right ||
                    y < box.top ||
                    y > box.bottom
                )
                    continue;
                crossed++;
                expect(await takesPresses(credit), `at ${time} ms`).toBe(true);
            }
            expect(crossed, "places where the poster is at it").toBeGreaterThan(
                0,
            );
            await travel.release();
            await waitForPosterToSettle(page);
            await scanPage(page, info);
        });
    });
}

for (const width of [390, 700]) {
    test.describe(`poster travel from a row's cut-off end at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            reducedMotion: "no-preference",
        });

        test("never makes the page wider than the window", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            await page.route(`**${sessionPath}`, (route) =>
                route.fulfill(anonymous),
            );
            await page.goto("/");
            const films = page
                .getByRole("region", { name: "Popular in theaters" })
                .getByRole("list");
            const posters = films.getByRole("img", { name: /^Movie \d+$/ });
            await expect(posters.first()).toBeVisible();
            await centerInWindow(films);
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            const [row, ...boxes] = await boxesAtOnce(page, [
                films,
                ...(await posters.all()),
            ]);
            const cut = boxes.findIndex(
                ({ left, right }) => left < row.right - 8 && right > row.right,
            );
            const poster = boxes[cut];
            if (!poster) throw new Error("Expected a poster the row cuts off");
            expect(poster.right).toBeGreaterThan(width);
            await expect(posters.nth(cut)).toHaveCSS("opacity", "1");
            const travel = await holdTravel(page, {});
            await page.mouse.click(
                (poster.left + row.right) / 2,
                (poster.top + poster.bottom) / 2,
            );
            await expect
                .poll(async () => Object.keys(await travel.began()))
                .toEqual(["poster"]);
            for (let time = 0; time < 240; time += 40) {
                await travel.moveTo(time);
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth -
                            document.documentElement.clientWidth,
                    ),
                    `pixels past the window at ${time} ms`,
                    // less than none where room is kept for a scrollbar
                ).toBeLessThanOrEqual(0);
            }
            await travel.release();
            await waitForPosterToSettle(page);
            await waitForFilmReady(page);
            await scanPage(page, info);
        });
    });
}

for (const press of ["mouse", "touch", "Enter"]) {
    test.describe(`poster travel by ${press}`, () => {
        test.use({
            viewport: { width: press === "touch" ? 390 : 1280, height: 844 },
            hasTouch: press === "touch",
            deviceScaleFactor: 2,
            reducedMotion: "no-preference",
        });

        test("moves the film's poster box while the page opens", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            // most details bring the card's own poster, and TMDB can have changed it since
            const film = filmDetail(1);
            const answer = await holdRead(page, "/api/movies/1", {
                json:
                    press === "Enter"
                        ? film
                        : { ...film, poster_path: "/corrected-poster.jpg" },
            });
            const opener = filmLink(page);
            const cardImage = opener.getByRole("img", { name: "Movie 1" });
            try {
                await browseWithMatchingStill(page);
                await expect(cardImage).toHaveCSS("opacity", "1");
                if (press === "touch") {
                    const card = await boxOf(opener);
                    await foldShell(page, card.y + card.height - 64);
                } else if (press === "mouse") {
                    await opener.hover();
                    await expect
                        .poll(async () => {
                            const card = await boxOf(opener);
                            return (await boxOf(cardImage)).width - card.width;
                        })
                        .toBeGreaterThan(2);
                } else {
                    await opener.focus();
                }

                const card = await boxOf(opener);
                if (press === "touch") {
                    expect(card.y).toBeLessThan(0);
                    // what is in front is read by where a press lands, and a poster on its way leaves presses alone
                    await page.addStyleTag({
                        content: `:is(${travelPosterBox}) { pointer-events: auto !important; }`,
                    });
                }
                const readFrames = await samplePageFrames(
                    page,
                    {
                        card: 'main a[data-card-title]:has(img[alt="Movie 1"])',
                        back: 'main a[aria-label="Back to Results"]',
                        poster: travelPosterBox,
                        title: "main h1",
                        top: "header",
                        bottom: '#bottom-bar[aria-label="Main"]',
                        details:
                            'main section[aria-label="Your film"], main button[aria-haspopup="dialog"]',
                    },
                    press === "touch"
                        ? { overlap: { front: "top", behind: "poster" } }
                        : {},
                );
                const readFades = await samplePartFades(page, {
                    title: "main h1",
                    poster: travelPosterBox,
                });
                const readTravels = await samplePartAnimations(
                    page,
                    {
                        box: travelPosterBox,
                    },
                    "transform",
                );
                const travel = await holdTravel(
                    page,
                    press === "touch"
                        ? { top: "header", bottom: "#bottom-bar" }
                        : {},
                );
                if (press === "Enter") {
                    await page.keyboard.press("Enter");
                } else {
                    const x = card.x + card.width / 2;
                    const y = (Math.max(0, card.y) + card.y + card.height) / 2;
                    if (press === "touch") await page.touchscreen.tap(x, y);
                    else await page.mouse.click(x, y);
                }
                const parts =
                    press === "touch"
                        ? ["bottom", "poster", "top"]
                        : ["poster"];
                await expect
                    .poll(async () => Object.keys(await travel.began()).sort())
                    .toEqual(parts);
                const began = Object.values(await travel.began());
                expect(Math.max(...began) - Math.min(...began)).toBeLessThan(2);
                await travel.moveTo(40);
                if (press !== "touch") {
                    // the details neither restart the travel nor stop it, and move nothing that shows
                    const shown = [
                        page.locator(travelPosterBox),
                        filmTitle(page),
                    ];
                    const places = await boxesAtOnce(page, shown);
                    answer();
                    await waitForFilmReady(page);
                    expect(Object.keys(await travel.began())).toEqual(parts);
                    expect(await boxesAtOnce(page, shown)).toEqual(places);
                }
                await travel.release();
                await waitForPosterToSettle(page);
                answer();
                await waitForFilmReady(page);
                await scanPage(page, info);
                const frames = await readFrames();
                const source = frames.filter(({ parts }) => parts.card).at(-1)
                    ?.parts.card;
                const arrived = framesFrom(
                    frames.filter(({ path }) => path === "/movie/1"),
                    "back",
                    "poster",
                );
                const first = arrived[0]?.parts.poster;
                const last = arrived.at(-1)?.parts.poster;
                expect(source).toBeTruthy();
                expect(first).toBeTruthy();
                expect(last).toBeTruthy();
                if (!source || !first || !last)
                    throw new Error("Missing poster boxes");
                const edges: (keyof typeof first)[] = [
                    "left",
                    "top",
                    "right",
                    "bottom",
                ];
                for (const edge of edges)
                    expect(Math.abs(first[edge] - source[edge])).toBeLessThan(
                        2,
                    );
                expect(last).not.toEqual(source);
                for (const { parts } of framesFrom(arrived, "title"))
                    expect(parts.title).toEqual(arrived.at(-1)?.parts.title);
                const between = arrived.filter(
                    ({ parts }) =>
                        parts.poster &&
                        parts.poster.top !== first.top &&
                        parts.poster.top !== last.top,
                );
                expect(between.length).toBeGreaterThan(1);
                if (press !== "touch")
                    expect(between.some(({ parts }) => parts.details)).toBe(
                        true,
                    );
                expect(await readTravels()).toEqual([
                    { part: "box", duration: 240, time: expect.any(Number) },
                ]);
                expect(await readFades()).toEqual([
                    { part: "title", duration: 200, time: expect.any(Number) },
                ]);
                if (press === "touch") {
                    const overlap = arrived.flatMap(({ frontAtOverlap }) =>
                        frontAtOverlap === undefined ? [] : [frontAtOverlap],
                    );
                    expect(overlap.length).toBeGreaterThan(0);
                    expect(overlap).not.toContain(false);
                    expect(arrived.at(-1)?.parts.top?.top).toBe(0);
                    // held at the same moment, each has come the same share of its way. the bottom bar grows from its left end.
                    const held = between[0];
                    const share = (part: string, edge: "top" | "right") => {
                        const [from, now, to] = [
                            arrived[0],
                            held,
                            arrived.at(-1),
                        ].map((frame) => frame?.parts[part]?.[edge] ?? NaN);
                        return (
                            ((now ?? NaN) - (from ?? NaN)) /
                            ((to ?? NaN) - (from ?? NaN))
                        );
                    };
                    const way = share("poster", "top");
                    expect(way).toBeGreaterThan(0.1);
                    expect(way).toBeLessThan(0.9);
                    expect(share("top", "top")).toBeCloseTo(way, 1);
                    expect(share("bottom", "right")).toBeCloseTo(way, 1);
                }
            } finally {
                answer();
            }
        });
    });
}

async function expectStationaryPoster(
    page: Page,
    readFrames: Awaited<ReturnType<typeof samplePageFrames>>,
) {
    const { pathname } = new URL(page.url());
    const frames = framesFrom(
        (await readFrames()).filter(({ path }) => path === pathname),
        "poster",
    ).map(({ parts }) => parts.poster);
    expect(
        frames.every(
            (box) => JSON.stringify(box) === JSON.stringify(frames[0]),
        ),
    ).toBe(true);
}

for (const source of noteSources) {
    test(`poster travel is absent from ${source.kind}`, async ({
        page,
    }, info) => {
        await serveFilmImages(page);
        await page.route(`**${sessionPath}`, (route) =>
            route.fulfill(source.log ? signedIn : anonymous),
        );
        if (source.log) await serveFilmLog(page, source.log);
        const answer = await holdRead(page, `/api/movies/${source.id}`, {
            json: detailOf(source),
        });
        try {
            // frame sampling follows openers that begin with a document navigation
            const readFrames = await samplePageFrames(page, {
                poster: travelPosterBox,
            });
            await source.open(page);
            await expect(
                page.getByRole("heading", {
                    level: 1,
                    name: source.title,
                    exact: true,
                }),
            ).toBeVisible();
            if (source.poster) {
                await waitForPosterToSettle(page);
                await expectStationaryPoster(page, readFrames);
            } else {
                const frames = await readFrames();
                expect(
                    frames.some(
                        ({ path, parts }) =>
                            path === `/movie/${source.id}` && parts.poster,
                    ),
                ).toBe(false);
            }
            const readTravels = await samplePartAnimations(
                page,
                {
                    box: travelPosterBox,
                },
                "transform",
            );
            answer();
            await waitForFilmReady(page);
            if (source.log) await expectFilmLog(page, source.log);
            await scanPage(page, info);
            expect(await readTravels()).toEqual([]);
        } finally {
            answer();
        }
    });
}

for (const reason of ["a loading card", "reduced motion", "a return"]) {
    test.describe(`poster travel from ${reason}`, () => {
        test.use({
            reducedMotion:
                reason === "reduced motion" ? "reduce" : "no-preference",
        });

        test("the poster appears in its film page box", async ({
            page,
        }, info) => {
            await serveFilmImages(page);
            const picture = gate();
            if (reason === "a loading card") {
                await page.route("**/w342/poster-1.jpg", async (route) => {
                    await picture.wait;
                    await route.fallback();
                });
            }
            const answer = await holdPage(page, "a film");
            const opener = filmLink(page);
            try {
                await browseWithMatchingStill(page);
                await expect(
                    opener.getByRole("img", { name: "Movie 1" }),
                ).toHaveCSS("opacity", reason === "a loading card" ? "0" : "1");
                let readFrames = await samplePageFrames(page, {
                    poster: travelPosterBox,
                });
                await opener.click();
                await expect(filmTitle(page)).toBeVisible();
                if (reason === "a return") {
                    await readFrames();
                    await page.goBack();
                    await expect(opener).toBeVisible();
                    readFrames = await samplePageFrames(page, {
                        poster: travelPosterBox,
                    });
                    await page.goForward();
                    await expect(filmTitle(page)).toBeVisible();
                }
                await waitForPosterToSettle(page);
                await expectStationaryPoster(page, readFrames);
                answer();
                picture.release();
                await waitForFilmReady(page);
                await scanPage(page, info);
            } finally {
                answer();
                picture.release();
            }
        });
    });
}

test("Home asks for its featured film while the session answer is held", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    const releaseSession = await holdRead(page, sessionPath, anonymous);
    const filmAnswer = gate();
    const film = {
        tmdb_id: 947,
        title: "Lawrence of Arabia",
        release_date: "1962-12-11",
        backdrop_path: "/home-still.jpg",
        tagline: null,
        focus_point: null,
        mirrored: false,
        directors: ["David Lean"],
    } satisfies components["schemas"]["FeaturedMovieSchema"];
    let reads = 0;
    await page.route("**/api/movies/featured", async (route) => {
        reads++;
        await filmAnswer.wait;
        await route.fulfill({ json: film });
    });

    try {
        await page.goto("/", { waitUntil: "domcontentloaded" });
        await expect.poll(() => reads).toBe(1);
        const headline = page.getByRole("heading", {
            name: "Track what you watch. Find what's next.",
        });
        await expect(headline).toHaveCount(0);
        releaseSession();
        await expect(headline).toBeVisible();
        filmAnswer.release();
        await expect(
            page.getByRole("link", { name: film.title }),
        ).toBeVisible();
        expect(reads).toBe(1);
        await scanPage(page, info);
    } finally {
        releaseSession();
        filmAnswer.release();
    }
});

for (const { width, height, signedIn, timeout } of [
    { width: 1280, height: 800, signedIn: false, timeout: false },
    { width: 1280, height: 800, signedIn: true, timeout: false },
    { width: 390, height: 844, signedIn: false, timeout: false },
    { width: 390, height: 844, signedIn: true, timeout: false },
    { width: 1280, height: 800, signedIn: true, timeout: true },
]) {
    const phone = width === 390;
    test.describe(() => {
        test.use({ viewport: { width, height }, hasTouch: phone });
        test(`the top bar at ${width}px ${timeout ? "releases its wait after a second" : `settles when ${signedIn ? "the profile" : "the signed-out session"} arrives`}`, async ({
            page,
        }, info) => {
            // load the bar's font before the entry module draws its first frame
            await page.route("**/src/main.tsx", async (route) => {
                const entry = await route.fetch();
                await route.fulfill({
                    response: entry,
                    body: `await document.fonts.load('16px "Work Sans"');\n${await entry.text()}`,
                });
            });
            if (signedIn) {
                await page.addInitScript((userId) => {
                    const claims = btoa(
                        JSON.stringify({
                            user_id: userId,
                            exp: Math.floor(Date.now() / 1000) + 300,
                            token_type: "access",
                        }),
                    );
                    sessionStorage.setItem(
                        "access_token",
                        `e30.${claims}.fixture`,
                    );
                    sessionStorage.setItem("isAuthenticated", "true");
                }, viewer.id);
            }
            const release = await holdRead(
                page,
                signedIn ? "/api/profile/" : sessionPath,
                signedIn ? { json: viewer } : anonymous,
            );
            const banner = topBar(page);
            const wordmark = banner.getByRole("link", { name: "CineXplorer" });
            const search = banner.getByRole(phone ? "button" : "combobox", {
                name: "Search films",
            });
            const log = banner.getByRole("button", {
                name: phone ? "Log a film" : "Log",
                exact: true,
            });
            const account = signedIn
                ? banner.getByRole("button", {
                      name: viewer.username,
                      exact: true,
                  })
                : banner.getByRole("link", { name: "Sign in", exact: true });
            const pages = phone
                ? []
                : signedIn
                  ? ["explore", "watchlist", "library", "history"]
                  : ["explore"];
            const parts = {
                wordmark: 'header a[aria-label="CineXplorer"]',
                ...Object.fromEntries(
                    pages.map((name) => [
                        name,
                        `header a[href="/${name === "explore" ? "browse" : name}"]`,
                    ]),
                ),
                search: 'header [role="combobox"], header button[aria-label="Search films"]',
                log: 'header button[id$="-nav-log"]',
                account: signedIn
                    ? `header button[aria-label="${viewer.username}"]`
                    : 'header a[href^="/login"]',
                pendingAccount: 'header button[aria-label="Account"]',
            };
            const readFrames = await samplePageFrames(
                page,
                parts,
                timeout
                    ? {}
                    : { onFirstDraw: { part: "wordmark", report: release } },
            );
            try {
                await page.goto("/privacy", { waitUntil: "commit" });
                await expect(wordmark).toBeVisible();
                if (timeout) {
                    await expect(search).toBeVisible();
                    await expect(log).toBeVisible();
                    await expect(
                        banner.getByRole("button", {
                            name: "Account",
                            exact: true,
                        }),
                    ).toBeVisible();
                    await expect(account).toHaveCount(0);
                    await page.evaluate(
                        () => new Promise(requestAnimationFrame),
                    );
                    release();
                }
                await expect(async () => {
                    await expect(search).toBeVisible({ timeout: 100 });
                    await expect(account).toBeVisible({ timeout: 100 });
                    if (signedIn)
                        await expect(log).toBeVisible({ timeout: 100 });
                }).toPass();

                await page.evaluate(() => new Promise(requestAnimationFrame));
                const frames = framesFrom(await readFrames(), "wordmark");
                const first = (name: string) =>
                    frames.findIndex(({ parts }) => parts[name] !== null);
                const expectStill = (
                    names: string[],
                    from: number,
                    to?: number,
                ) => {
                    const drawn = frames.slice(from, to);
                    expect(drawn.length).toBeGreaterThan(1);
                    for (const name of names) {
                        const place = drawn[0]?.parts[name];
                        expect(place, name).toBeTruthy();
                        for (const { parts } of drawn)
                            expect(parts[name], name).toEqual(place);
                    }
                };
                const firstSearch = first("search");
                expect(
                    firstSearch,
                    "the bar draws before its controls",
                ).toBeGreaterThan(0);
                const together = [
                    "search",
                    timeout ? "pendingAccount" : "account",
                ];
                if (signedIn) together.push("log");
                for (const name of together)
                    expect(first(name), name).toBe(firstSearch);
                expectStill(["wordmark", ...pages], 0);
                if (timeout) {
                    const named = first("account");
                    expect(named).toBeGreaterThan(firstSearch);
                    expectStill(together, firstSearch, named);
                    expectStill(["search", "log", "account"], named);
                } else {
                    expect(first("pendingAccount")).toBe(-1);
                    expectStill(together, firstSearch);
                }
                await expect(
                    page.getByRole("heading", {
                        name: "CineXplorer Privacy Policy",
                        level: 1,
                    }),
                ).toBeVisible();
                await scanPage(page, info);
            } finally {
                release();
            }
        });
    });
}

const openingHomeFilm = {
    tmdb_id: 947,
    title: "Lawrence of Arabia",
    release_date: "1962-12-11",
    backdrop_path: "/opening-home-still.jpg",
    tagline: "An epic of the desert.",
    focus_point: null,
    mirrored: false,
    directors: ["David Lean"],
} satisfies components["schemas"]["FeaturedMovieSchema"];
const homeFilmPath = "/api/movies/featured";

function homePitch(page: Page) {
    const main = page.getByRole("main");
    return {
        headline: main.getByRole("heading", {
            name: "Track what you watch. Find what's next.",
        }),
        register: main.getByRole("link", { name: "Create account" }).first(),
        signIn: main.getByRole("link", { name: "Sign in" }).first(),
        credit: main.getByRole("link", { name: openingHomeFilm.title }),
        still: filmStill(page, openingHomeFilm.backdrop_path),
    };
}

const homeFadeParts = {
    still: `main img[alt=""][src$="${openingHomeFilm.backdrop_path}"]`,
    credit: `main a[aria-label="${openingHomeFilm.title}"]`,
};

for (const [width, height] of [
    [390, 844],
    [1280, 800],
]) {
    test.describe(`the opening Home hero at ${width}×${height}`, () => {
        test.use({
            viewport: { width, height },
            hasTouch: width === 390,
            reducedMotion: "no-preference",
        });

        for (const last of ["the film", "Home's code", "the session"]) {
            test(`keeps the pitch still and usable when ${last} answers last`, async ({
                page,
            }, info) => {
                test.slow();
                const stillAnswer = await serveFilmImages(page, {
                    still: "hold",
                });
                const releaseFilm = await holdRead(page, homeFilmPath, {
                    json: openingHomeFilm,
                });
                const releaseSession = await holdRead(
                    page,
                    sessionPath,
                    anonymous,
                );
                const homeCode = /\/src\/pages\/home\/Home\.tsx(?:\?|$)/;
                const codeRequested = gate();
                const codeAnswer = gate();
                await page.route(homeCode, async (route) => {
                    codeRequested.release();
                    await codeAnswer.wait;
                    await route.continue();
                });
                const { headline, register, signIn, credit, still } =
                    homePitch(page);
                const readFrames = await samplePageFrames(page, {
                    headline: "main [data-hero-presentation] h1",
                    register:
                        'main [data-hero-presentation] a[href="/register"]',
                    signIn: 'main [data-hero-presentation] a[href^="/login"]',
                });
                try {
                    await page.goto("/", { waitUntil: "commit" });
                    await page.getByRole("banner").waitFor();
                    // its fonts are in before a frame is measured, so no word changes width in one
                    await page.evaluate(async () => {
                        await Promise.all([
                            document.fonts.load('16px "Work Sans"'),
                            document.fonts.load('16px "Space Grotesk"'),
                        ]);
                    });
                    await expect(headline).toHaveCount(0);
                    if (last === "Home's code") {
                        await codeRequested.wait;
                        releaseSession();
                        await expect(
                            page
                                .getByRole("banner")
                                .getByRole("link", { name: "Sign in" }),
                        ).toBeVisible();
                        await expect(headline).toHaveCount(0);
                        codeAnswer.release();
                    } else if (last === "the session") {
                        const code = page.waitForResponse(homeCode);
                        codeAnswer.release();
                        await page.evaluate(
                            async (url) => {
                                await import(url);
                            },
                            (await code).url(),
                        );
                        await expect(headline).toHaveCount(0);
                        releaseSession();
                    } else {
                        releaseSession();
                        codeAnswer.release();
                    }
                    await expect(headline).toBeVisible();
                    await expect(async () => {
                        await expect(register).toBeVisible();
                        await expect(signIn).toBeVisible();
                        expect(
                            await boxesAtOnce(page, [
                                headline,
                                register,
                                signIn,
                            ]),
                        ).toHaveLength(3);
                    }).toPass();
                    await expect(still).toHaveCount(0);
                    releaseFilm();
                    await stillAnswer.requested;
                    await expect(still).toHaveCSS("opacity", "0");
                    await expect(credit).toHaveCount(0);
                    await expect(
                        page.getByText(openingHomeFilm.title, { exact: true }),
                    ).toBeHidden();
                    await expect(page.getByText(/^David Lean/)).toBeHidden();
                    const besideCredit = width === 390 ? register : signIn;
                    await besideCredit.focus();
                    await page.keyboard.press(
                        width === 390 ? "Shift+Tab" : "Tab",
                    );
                    await expect(
                        page.getByRole("link", {
                            name: openingHomeFilm.title,
                            includeHidden: true,
                        }),
                    ).not.toBeFocused();
                    await focused(page).blur();
                    await scanPage(page, info);

                    await signIn.click();
                    await expect(page).toHaveURL(/\/login(?:\?|$)/);
                    await expect(
                        page.getByRole("heading", { name: "Sign in" }),
                    ).toBeVisible();
                    await scanPage(page, info);
                    await page.goBack();
                    await expect(headline).toBeVisible();
                    await expect(still).toHaveCSS("opacity", "0");
                    await expect(credit).toHaveCount(0);

                    const readFades = await samplePartFades(
                        page,
                        homeFadeParts,
                    );
                    stillAnswer.release();
                    await expect(credit).toBeVisible();
                    await expect(still).toHaveCSS("opacity", "1");
                    await scanPage(page, info);

                    const fades = await readFades();
                    expect(fades.map(({ part }) => part).sort()).toEqual([
                        "credit",
                        "still",
                    ]);
                    expect(fades.map(({ duration }) => duration)).toEqual([
                        400, 400,
                    ]);
                    expect(new Set(fades.map(({ time }) => time)).size).toBe(1);
                    const frames = framesFrom(
                        (await readFrames()).filter(({ path }) => path === "/"),
                        "headline",
                    );
                    const places = await boxesAtOnce(page, [
                        headline,
                        register,
                        signIn,
                    ]);
                    expect(frames.length).toBeGreaterThan(1);
                    for (const { parts } of frames) {
                        expect([
                            parts.headline,
                            parts.register,
                            parts.signIn,
                        ]).toEqual(places);
                    }
                } finally {
                    releaseSession();
                    codeAnswer.release();
                    releaseFilm();
                    stillAnswer.release();
                }
            });
        }
    });
}

for (const { size, test } of atTextSizes(12, 16, 24)) {
    test(`the opening Home hero holds room for the credit at ${size}px text`, async ({
        page,
    }, info) => {
        const stillAnswer = await serveFilmImages(page, { still: "hold" });
        await page.route(`**${sessionPath}`, (route) =>
            route.fulfill(anonymous),
        );
        await page.route(`**${homeFilmPath}`, (route) =>
            route.fulfill({ json: openingHomeFilm }),
        );
        const { headline, credit, still } = homePitch(page);
        await page.setViewportSize({ width: 320, height: 844 });
        try {
            await page.goto("/", { waitUntil: "domcontentloaded" });
            await expect(headline).toBeVisible();
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            const [pitchBox, stillBox] = await boxesAtOnce(page, [
                headline,
                still,
            ]);
            expect(pitchBox.top - stillBox.bottom).toBeCloseTo(7 * size);
            stillAnswer.release();
            await expect(credit).toBeVisible();
            expect(await boxesAtOnce(page, [headline, still])).toEqual([
                pitchBox,
                stillBox,
            ]);
            await scanPage(page, info);

            await page.setViewportSize({ width: 48 * size, height: 60 * size });
            const tagline = page.getByText(openingHomeFilm.tagline, {
                exact: true,
            });
            await expect(tagline).toBeVisible();
            await expect(async () => {
                const [pitchBox, stillBox, creditBox, taglineBox] =
                    await boxesAtOnce(page, [headline, still, credit, tagline]);
                expect(pitchBox.top - stillBox.bottom).toBeCloseTo(8 * size);
                expect(creditBox.top).toBeGreaterThanOrEqual(stillBox.bottom);
                expect(taglineBox.bottom).toBeLessThanOrEqual(pitchBox.top);
            }).toPass();
            await scanPage(page, info);
        } finally {
            stillAnswer.release();
        }
    });
}

test("the opening Home hero shows a loaded still and its credit without fading for reduced motion or on return", async ({
    page,
}, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route(`**${sessionPath}`, (route) => route.fulfill(anonymous));
    await page.route(`**${homeFilmPath}`, (route) =>
        route.fulfill({ json: openingHomeFilm }),
    );
    const stillAnswer = await serveFilmImages(page, { still: "hold" });
    const { credit, still, signIn } = homePitch(page);
    try {
        await page.goto("/", { waitUntil: "domcontentloaded" });
        await stillAnswer.requested;
        await expect(credit).toHaveCount(0);
        const readFirstFades = await samplePartFades(page, homeFadeParts);
        stillAnswer.release();
        await expect(still).toHaveCSS("opacity", "1");
        await expect(credit).toBeVisible();
        expect(await readFirstFades()).toEqual([]);
        await scanPage(page, info);

        await signIn.click();
        await expect(
            page.getByRole("heading", { name: "Sign in" }),
        ).toBeVisible();
        await scanPage(page, info);
        await page.emulateMedia({ reducedMotion: "no-preference" });
        const readReturnFades = await samplePartFades(page, homeFadeParts);
        await page.goBack();
        await expect(still).toHaveCSS("opacity", "1");
        await expect(credit).toBeVisible();
        expect(await readReturnFades()).toEqual([]);
        await scanPage(page, info);
    } finally {
        stillAnswer.release();
    }
});

for (const { width, deviceScaleFactor, size } of [
    { width: 390, deviceScaleFactor: 3, size: "w1280" },
    { width: 390, deviceScaleFactor: 6, size: "w1280" },
    { width: 820, deviceScaleFactor: 2, size: "original" },
]) {
    test.describe(`the opening Home hero at ${width}px and ${deviceScaleFactor}x`, () => {
        test.use({ viewport: { width, height: 844 }, deviceScaleFactor });

        test(`requests only the ${size} still`, async ({ page }, info) => {
            await serveFilmImages(page);
            await page.route(`**${sessionPath}`, (route) =>
                route.fulfill(anonymous),
            );
            await page.route(`**${homeFilmPath}`, (route) =>
                route.fulfill({ json: openingHomeFilm }),
            );
            const requests: string[] = [];
            page.on("request", (request) => {
                const url = new URL(request.url());
                if (
                    url.hostname === "image.tmdb.org" &&
                    url.pathname.endsWith(openingHomeFilm.backdrop_path)
                )
                    requests.push(url.href);
            });
            const { still, credit } = homePitch(page);
            const picked = `https://image.tmdb.org/t/p/${size}${openingHomeFilm.backdrop_path}`;

            await page.goto("/", { waitUntil: "domcontentloaded" });
            await expect(still).toHaveCSS("opacity", "1");
            await expect(credit).toBeVisible();
            expect(requests).toEqual([picked]);
            await expect(still).toHaveJSProperty("currentSrc", picked);
            await scanPage(page, info);
        });
    });
}

for (const arrival of ["Back", "the Home link"]) {
    test(`signed-in Home waits and fades on ${arrival} after a film is marked`, async ({
        page,
    }, info) => {
        test.setTimeout(60_000);
        await serveFilmImages(page);
        (await holdPage(page, "signed-in Home"))();
        const log = loggedFilm(1, { user_on_watchlist: true });
        const { record } = log;
        await serveFilmLog(page, log);
        const film = { ...filmDetail(1), user_movie_data: record };
        await page.route(
            (url) => url.pathname === "/api/movies/1",
            (route) => route.fulfill({ json: film }),
        );
        await page.route("**/api/user-movie-data/1", (route) => {
            if (route.request().method() !== "PATCH") return route.fallback();
            expect(route.request().postDataJSON()).toMatchObject({
                user_on_watchlist: false,
            });
            return route.fulfill({
                json: mockMovieSave(
                    { ...record, user_on_watchlist: false },
                    record,
                ),
            });
        });

        const watchlist = page.getByRole("region", { name: "Your watchlist" });
        const activity = page.getByRole("region", { name: "Recently watched" });
        await page.goto("/");
        const savedFilm = watchlist.getByRole("link", {
            name: "Movie 1",
            exact: true,
        });
        await expect(savedFilm).toBeVisible();
        await scanPage(page, info);
        await savedFilm.click();
        await waitForFilmReady(page);
        const mark = filmControls(page).getByRole("button", {
            name: "Watchlist",
            exact: true,
        });
        await expectFilmLog(page, log);
        await scanPage(page, info);

        const release = await holdRead(page, "/api/user-movie-data/movies", {
            json: moviePage(1, 0),
        });
        try {
            await mark.click();
            await expect(
                page.getByText("Removed from watchlist.", { exact: true }),
            ).toBeVisible();
            if (arrival === "Back") await page.goBack();
            else
                await page
                    .getByRole("banner")
                    .getByRole("link", {
                        name: "CineXplorer",
                        exact: true,
                    })
                    .click();
            await expect(
                page.getByRole("main").getByText("Loading...", { exact: true }),
            ).toBeVisible();
            await expect(watchlist).toHaveCount(0);
            await expect(activity).toHaveCount(0);
            await expect(async () => {
                expect(await readScroll(page)).toBe(0);
                expect(
                    await topOf(page.getByRole("contentinfo")),
                ).toBeGreaterThanOrEqual(
                    page.viewportSize()?.height ?? Infinity,
                );
            }).toPass();
            await scanPage(page, info, { waiting: true });

            const readFade = await samplePageFades(page);
            release();
            await expect(
                activity.getByRole("link", { name: "Movie 2", exact: true }),
            ).toBeVisible();
            await expect(watchlist).toHaveCount(0);
            expect(await readFade()).toEqual([
                { path: "/", heading: true, back: false, shell: false },
            ]);
            await scanPage(page, info);
        } finally {
            release();
        }
    });
}

test("cached signed-in Home returns without drawing a held frame or fading", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    (await holdPage(page, "signed-in Home"))();
    const log = loggedFilm(1, { user_on_watchlist: true });
    await serveFilmLog(page, log);
    await page.route("**/api/movies/1", (route) =>
        route.fulfill({
            json: { ...filmDetail(1), user_movie_data: log.record },
        }),
    );
    const watchlist = page.getByRole("region", { name: "Your watchlist" });
    const savedFilm = watchlist.getByRole("link", {
        name: "Movie 1",
        exact: true,
    });
    await page.goto("/");
    await expect(savedFilm).toBeVisible();
    await scanPage(page, info);
    await savedFilm.click();
    await waitForFilmReady(page);
    await expectFilmLog(page, log);
    await scanPage(page, info);

    const readFrames = await samplePageFrames(page, {
        heading: "main h1",
        watchlist: 'main section:has(a[href="/watchlist"])',
    });
    const readFades = await samplePageFades(page);
    await page.goBack();
    await expect(savedFilm).toBeVisible();
    await expect(
        watchlist.getByRole("button", { name: "Watchlist", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const frames = (await readFrames()).filter(({ path }) => path === "/");
    framesFrom(frames, "watchlist");
    // the film and settled Home both have headings, so a frame without one shows a held area
    expect(frames.filter(({ parts }) => !parts.heading)).toEqual([]);
    expect(await readFades()).toEqual([]);
    await scanPage(page, info);
});

test("signed-in Home draws both row placeholders with the page and keeps the rows in place", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    (await holdPage(page, "signed-in Home"))();
    const catalogue = createCatalogueResponse();
    const nowPath = "/api/movies/now-playing";
    const nextPath = "/api/movies/upcoming";
    const now = catalogue(new URL(nowPath, target.baseURL));
    const next = catalogue(new URL(nextPath, target.baseURL));
    if (!now || !next) throw new Error("Expected Home row fixtures");
    const releaseNow = await holdRead(page, nowPath, { json: now });
    const releaseNext = await holdRead(page, nextPath, { json: next });
    const nowTitle = "Popular in theaters";
    const nextTitle = "Most anticipated";
    const nowRow = page.getByRole("region", { name: nowTitle });
    const nextRow = page.getByRole("region", { name: nextTitle });
    // the watchlist above shows a film of the first row too, so each row is looked for by its own link to the rest
    const inRow = (list: string) =>
        `main section:has(a[href="/browse/${list}"])`;
    const readFrames = await samplePageFrames(page, {
        heading: "main h1",
        now: `main [aria-label="Loading ${nowTitle}"] .chakra-skeleton`,
        nowFilm: `${inRow("now-playing")} a[href^="/movie/1?"]`,
        next: `main [aria-label="Loading ${nextTitle}"] .chakra-skeleton`,
        nextFilm: `${inRow("upcoming")} a[href^="/movie/21?"]`,
    });

    try {
        await page.goto("/");
        await expect(
            nowRow.getByRole("status", { name: `Loading ${nowTitle}` }),
        ).toBeVisible();
        await expect(
            nextRow.getByRole("status", { name: `Loading ${nextTitle}` }),
        ).toBeVisible();
        await scanPage(page, info);
        const rows = [nowRow, nextRow];
        const places = (await boxesAtOnce(page, rows)).map(({ top }) => top);
        releaseNow();
        await expect(
            nowRow.getByRole("link", { name: "Movie 1", exact: true }),
        ).toBeVisible();
        await expect(
            nextRow.getByRole("status", { name: `Loading ${nextTitle}` }),
        ).toBeVisible();
        expect((await boxesAtOnce(page, rows)).map(({ top }) => top)).toEqual(
            places,
        );
        releaseNext();
        await expect(
            nextRow.getByRole("link", { name: /^Movie 21\b/ }),
        ).toBeVisible();
        expect((await boxesAtOnce(page, rows)).map(({ top }) => top)).toEqual(
            places,
        );
        // each row has its placeholders with the page, and until its films
        const frames = framesFrom(await readFrames(), "heading");
        expect(frames[0]?.parts.now).toBeTruthy();
        expect(frames[0]?.parts.next).toBeTruthy();
        for (const { parts } of frames) {
            expect(parts.now ?? parts.nowFilm).toBeTruthy();
            expect(parts.next ?? parts.nextFilm).toBeTruthy();
        }
        await scanPage(page, info);
    } finally {
        releaseNow();
        releaseNext();
    }
});
