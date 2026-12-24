import type { Locator, Page } from "@playwright/test";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { boxOf, menuOpened, textLines } from "./page-geometry";
import { test, expect } from "./tracking-fixture";
import { signIn } from "./tracking-input";
import { target } from "./target";
import { signInForWatchlist } from "./watchlist-cards-fixture";

const add = "Add to Next Up";
const moveOut = "Move out of Next Up";

const cardOf = (scope: Page | Locator, title: string) =>
    scope.getByRole("article", { name: title, exact: true });

async function expectNotice(page: Page, name: string, description?: string) {
    const notice = page.getByRole("status", { name, exact: true });
    await expect(notice).toBeVisible();
    if (description)
        await expect(
            notice.getByText(description, { exact: true }),
        ).toBeVisible();
    return notice;
}

async function expectOnWatchlistPage(
    page: Page,
    section: "Next Up" | "Rest of your watchlist",
    title: string,
) {
    await page.goto("/watchlist");
    const region = page.getByRole("region", { name: section, exact: true });
    await expect(cardOf(region, title)).toBeVisible();
}

async function animationsDone(element: Locator) {
    await element.evaluate((target) =>
        Promise.allSettled(
            target.getAnimations().map((animation) => animation.finished),
        ),
    );
}

async function expectTextInside(control: Locator) {
    const box = await boxOf(control);
    for (const line of await textLines(control)) {
        expect(line.left).toBeGreaterThanOrEqual(box.x);
        expect(line.right).toBeLessThanOrEqual(box.x + box.width);
        expect(line.top).toBeGreaterThanOrEqual(box.y);
        expect(line.bottom).toBeLessThanOrEqual(box.y + box.height);
    }
}

/** rests the pointer on a card's corner control until its name shows */
async function expectCornerName(page: Page, control: Locator, name: string) {
    // a name doesn't open again on the control that was just pressed until the pointer has left it
    await page.mouse.move(1, 1);
    await control.hover();
    await expect(
        page.getByRole("tooltip", { name, exact: true }),
    ).toBeVisible();
}

test("adds an Explore film from its card's corner", async ({
    page,
    tracking: { title, username, password },
}, info) => {
    await signIn(page, "mouse", username, password, info);
    await page.goto("/browse");
    const card = cardOf(page, title);
    await card.getByRole("img", { name: title, exact: true }).hover();
    const join = card.getByRole("button", { name: `Add ${title} to Next Up` });
    await expectCornerName(page, join, add);
    await scanPage(page, info);
    await join.click();
    await expectNotice(page, "Added to Next Up.", "Also on your watchlist.");
    const leave = card.getByRole("button", {
        name: `Move ${title} out of Next Up`,
    });
    await expectCornerName(page, leave, moveOut);
    await scanPage(page, info);
    await expectOnWatchlistPage(page, "Next Up", title);
});

test.describe("on a phone", () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    async function openMenu(page: Page, title: string, browserName: string) {
        const trigger = page.getByRole("button", {
            name: `Actions for ${title}`,
            exact: true,
        });
        // Playwright's WebKit fires no click after a tap whose pointerdown was cancelled, as the menu's button does
        if (browserName === "webkit") await trigger.click();
        else await trigger.tap();
        const menu = page.getByRole("menu");
        await menuOpened(menu);
        return menu;
    }

    test("adds an Explore film from its card's menu", async ({
        page,
        browserName,
        tracking: { title, username, password },
    }, info) => {
        await signIn(page, "touch", username, password, info);
        await page.goto("/browse");
        const menu = await openMenu(page, title, browserName);
        const join = menu.getByRole("menuitem", {
            name: add,
            exact: true,
        });
        await expect(join).toBeVisible();
        await scanPage(page, info);
        await join.tap();
        await expect(menu).toBeHidden();
        await expectNotice(page, "Added to Next Up.");
        await openMenu(page, title, browserName);
        await expect(
            menu.getByRole("menuitem", { name: moveOut, exact: true }),
        ).toBeVisible();
        await scanPage(page, info);
        await expectOnWatchlistPage(page, "Next Up", title);
    });

    test("lists Next Up above Remove from Favorites in a Favorites card's menu", async ({
        page,
        browserName,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled cards use local catalogue fixtures",
        );
        const title = "Favorite film";
        const favorite = createMockMovieListItem({
            tmdb_id: 1,
            title,
            poster_path: null,
            user_movie_data: createMockUserMovieData({
                tmdb_id: 1,
                user_watched: true,
                user_liked: true,
                user_favorite: true,
            }),
        });
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const query = new URL(route.request().url()).searchParams;
            return route.fulfill({
                json: createMockMoviePage(
                    query.get("favorite") === "true" ? [favorite] : [],
                ),
            });
        });
        await signInForWatchlist(page, info);
        await page.goto("/library");
        const menu = await openMenu(page, title, browserName);
        await expect(menu.getByRole("menuitem")).toHaveText([
            "Log",
            add,
            "Remove from Favorites",
        ]);
        await scanPage(page, info);
    });
});

test("adds a film from its page in each form, with nothing moving as the button's words change", async ({
    page,
    tracking: { id, title, username, password },
}, info) => {
    test.setTimeout(90000);
    await signIn(page, "mouse", username, password, info);
    for (const [form, width] of [
        ["panel", 1280],
        ["pop-up", 800],
        ["sheet", 390],
    ] as const) {
        await test.step(form, async () => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(`/movie/${id}`);
            const isPanel = form === "panel";
            if (!isPanel)
                await page
                    .getByRole("button", {
                        name: /^(Your film:|Mark, rate or log$)/,
                    })
                    .click();
            const controls = page.getByRole(isPanel ? "region" : "dialog", {
                name: "Your film",
                exact: true,
            });
            const nextUp = controls.getByRole("button", { name: /Next Up/ });
            const watchlist = controls.getByRole("button", {
                name: "Watchlist",
                exact: true,
            });
            const places = async () => {
                await animationsDone(controls);
                return {
                    marks: await boxOf(watchlist),
                    nextUp: await boxOf(nextUp),
                    stars: await boxOf(controls.getByRole("radiogroup")),
                };
            };

            await expect(nextUp).toHaveAccessibleName(add);
            const before = await places();
            // a finger needs more room than a mouse
            expect(before.nextUp.height).toBeGreaterThanOrEqual(
                isPanel ? 40 : 48,
            );
            expect(before.nextUp.y).toBeGreaterThan(
                before.marks.y + before.marks.height,
            );
            expect(before.stars.y).toBeGreaterThan(
                before.nextUp.y + before.nextUp.height,
            );
            await scanPage(page, info);
            await nextUp.click();
            await expectNotice(page, "Added to Next Up.");
            await expect(nextUp).toHaveAccessibleName(moveOut);
            expect(await places()).toEqual(before);
            await scanPage(page, info);
            await nextUp.click();
            await expectNotice(page, "Moved out of Next Up.");
            await expect(nextUp).toHaveAccessibleName(add);
            expect(await places()).toEqual(before);
            await watchlist.click();
            await expect(nextUp).toHaveAccessibleName(add);
            await expect(watchlist).toHaveAttribute("aria-pressed", "false");
        });
    }

    await test.step("larger browser text stays inside the button and moves nothing", async () => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/movie/${id}`);
        const panel = page.getByRole("region", {
            name: "Your film",
            exact: true,
        });
        const nextUp = panel.getByRole("button", { name: /Next Up/ });
        const stars = panel.getByRole("radiogroup");
        await expect(nextUp).toHaveAccessibleName(add);
        await page.evaluate(() => {
            document.documentElement.style.fontSize = "24px";
        });
        await animationsDone(nextUp);
        await expectTextInside(nextUp);
        const starsBefore = await boxOf(stars);
        await nextUp.click();
        await expectNotice(page, "Added to Next Up.");
        await expect(nextUp).toHaveAccessibleName(moveOut);
        await animationsDone(nextUp);
        await expectTextInside(nextUp);
        expect(await boxOf(stars)).toEqual(starsBefore);
    });
    await expectOnWatchlistPage(page, "Next Up", title);
});

test.describe("with Next Up full", () => {
    test.use({ rankedFilms: 10 });

    test("puts an Explore film on the watchlist and says why", async ({
        page,
        tracking: { title, username, password },
    }, info) => {
        await signIn(page, "mouse", username, password, info);
        await page.goto("/browse");
        const card = cardOf(page, title);
        await card.getByRole("img", { name: title, exact: true }).hover();
        const join = card.getByRole("button", {
            name: `Add ${title} to Next Up`,
        });
        await join.click();
        const added = await expectNotice(
            page,
            "Added to watchlist.",
            "Next Up is full.",
        );
        await expect(join).toBeVisible();
        await expect(
            card.getByRole("button", { name: "Watchlist", exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        await scanPage(page, info);
        await added
            .getByRole("button", { name: `Undo, ${title}`, exact: true })
            .click();
        await expectNotice(page, "Removed from watchlist.");

        await join.click();
        await expectNotice(page, "Added to watchlist.", "Next Up is full.");
        await join.click();
        const refused = await expectNotice(
            page,
            "Next Up is full.",
            "Move a film out to make room.",
        );
        await expect(refused.getByRole("button")).toHaveCount(0);
        await scanPage(page, info);

        await expectOnWatchlistPage(page, "Rest of your watchlist", title);
        await expect(
            page
                .getByRole("region", { name: "Next Up", exact: true })
                .getByRole("listitem"),
        ).toHaveCount(10);
    });
});
