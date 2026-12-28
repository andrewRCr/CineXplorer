import type { Locator, Page } from "@playwright/test";
import type { components } from "@/types/api";
import { gate } from "../tests/helpers/web-locks";
import { scanPage } from "./axe";
import {
    createCatalogueResponse,
    fullMovieDetail,
    moviePage,
} from "./catalogue";
import { serveFilmImages } from "./film-images";
import { pageSpinner, samplePageFrames, textLines } from "./page-geometry";
import { expect as baseExpect, test } from "./fixtures";
import { target } from "./target";

test.skip(target.name !== "local", "Page opening uses held local responses");

// the first page a run opens can wait several seconds for the development server to build its code
const expect = baseExpect.configure({ timeout: 15_000 });

async function holdRead(
    page: Page,
    path: string,
    response: { json: object; status?: number },
) {
    const answer = gate();
    await page.route(
        (url) => url.pathname === path,
        async (route) => {
            await answer.wait;
            await route.fulfill(response);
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
            json: moviePage(1, 1),
        });
    }
    if (name === "signed-out Home" || name === "the Watchlist redirect")
        return holdRead(page, sessionPath, anonymous);

    if (name === "a film")
        return holdRead(page, "/api/movies/1", { json: fullMovieDetail(1) });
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
                    const waiting = frames
                        .slice(0, firstReady)
                        .filter(({ parts }) => parts.main);
                    expect(waiting.some(({ parts }) => parts.spinner)).toBe(
                        true,
                    );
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
