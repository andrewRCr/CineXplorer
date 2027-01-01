import type { Locator, Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { scanPage } from "./axe";
import { moviePage } from "./catalogue";
import { signIn } from "./home-watchlist-fixture";
import { signInToHome } from "./login";
import {
    ancestor,
    boxOf,
    iconOf,
    letters,
    markSelectionOnNextClick,
    menuOpened,
    overlaps,
    pageWidth,
    paintedBoxes,
    paintsAt,
    placeholderText,
    underPointer,
} from "./page-geometry";
import { openShell, pageRoom, scrollPageBy } from "./phone-shell";
import { longestTitle, placeholderTitles } from "./placeholder-titles";
import { withRing } from "./settled-focus";
import { target } from "./target";
import { color } from "./tracking-input";
import {
    serveWatchlistCards,
    signInForWatchlist,
    visibleBox,
    watchlistCard,
} from "./watchlist-cards-fixture";
import { createMockMoviePage } from "../tests/mocks/movieData";

// on touch, Firefox draws its own handles under a focused field's selected text, and they take the taps meant for the
// field; these checks measure the page's own targets, so the handles stay off
test.use({
    launchOptions: {
        firefoxUserPrefs: {
            "layout.accessiblecaret.enabled": false,
            "layout.accessiblecaret.enabled_on_touch": false,
        },
    },
});

async function tapTargetEdges(
    page: Page,
    control: Locator,
    room?: Awaited<ReturnType<typeof pageRoom>>,
) {
    await control.scrollIntoViewIfNeeded();
    const box = await visibleBox(control);
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
    for (const [dx, dy] of [
        [-22, 0],
        [22, 0],
        [0, -22],
        [0, 22],
    ] as const) {
        const y = box.y + box.height / 2 + dy;
        if (room) {
            expect(y).toBeGreaterThanOrEqual(room.top);
            expect(y).toBeLessThan(room.bottom);
        }
        await control.evaluate((element) => {
            element.removeAttribute("data-touch-hit");
            // record the actual click target without changing the card for the next tap
            window.addEventListener(
                "click",
                (event) => {
                    element.setAttribute(
                        "data-touch-hit",
                        String(
                            event.isTrusted &&
                                event.composedPath().includes(element),
                        ),
                    );
                    event.preventDefault();
                    event.stopImmediatePropagation();
                },
                { capture: true, once: true },
            );
        });
        await page.touchscreen.tap(box.x + box.width / 2 + dx, y);
        await expect(control).toHaveAttribute("data-touch-hit", "true");
    }
}

test.describe("touch targets", () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 900 } });

    test("answers edge taps on the card menu button and each menu item", async ({
        page,
        browserName,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        // the menu cancels each pointerdown and opens on the click that follows, which iOS Safari fires
        test.skip(
            browserName === "webkit",
            "Playwright's WebKit fires no click after a tap whose pointerdown was cancelled",
        );
        await serveWatchlistCards(page, undefined, true);
        await signInForWatchlist(page, info);
        const trigger = page.getByRole("button", {
            name: "Actions for Pool film",
            exact: true,
        });
        await tapTargetEdges(page, trigger, await pageRoom(page));
        await trigger.tap();
        const menu = page.getByRole("menu");
        await expect(menu).toBeVisible();
        await scanPage(page, info);
        for (const [role, name] of [
            ["menuitemcheckbox", "Watched"],
            ["menuitemcheckbox", "Like"],
            ["menuitemcheckbox", "Watchlist"],
            ["menuitem", "Review or log"],
            ["menuitem", "Add to Next Up"],
        ] as const) {
            await test.step(name, () =>
                tapTargetEdges(
                    page,
                    menu.getByRole(role, { name, exact: true }),
                ),
            );
        }
        const log = menu.getByRole("menuitem", {
            name: "Review or log",
            exact: true,
        });
        const logCircle = ancestor(iconOf(log));
        expect((await boxOf(logCircle)).width).toBe(32);
        await expect(logCircle).toHaveCSS(
            "background-color",
            await color(log, "foreground/6"),
        );
        const watched = menu.getByRole("menuitemcheckbox", {
            name: "Watched",
            exact: true,
            checked: true,
        });
        await expect(watched).toHaveAttribute("aria-disabled", "true");
        const explanation = "Rated or logged films stay watched.";
        await expect(menu.getByText(explanation, { exact: true })).toBeHidden();
        await watched.tap({ force: true });
        await expect(
            menu.getByText(explanation, { exact: true }),
        ).toBeVisible();
        await expect(watched).toHaveAccessibleDescription(explanation);
        await scanPage(page, info);
    });

    test("shows no hover look on a card left hovered on a touch screen", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        await serveWatchlistCards(page);
        await signInForWatchlist(page, info);
        const poster = page
            .getByRole("article", { name: "Pool film", exact: true })
            .getByRole("img", { name: "Pool film", exact: true });
        // iOS leaves what was last tapped hovered; an emulated tap doesn't, so a mouse sets the same state
        await poster.hover();
        expect(await underPointer(poster)).toBe(true);
        expect(
            await page.evaluate(() => matchMedia("(hover: none)").matches),
        ).toBe(true);
        await expect(ancestor(poster)).toHaveCSS("transform", "none");
        expect(
            await ancestor(poster, 2).evaluate(
                (frame) => getComputedStyle(frame, "::after").content,
            ),
        ).toBe("none");
    });

    test("fits the long-title touch menu and its action row on a 320px phone", async ({
        page,
        browserName,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        test.skip(
            browserName === "webkit",
            "Playwright's WebKit fires no click after a tap whose pointerdown was cancelled",
        );
        await page.setViewportSize({ width: 320, height: 900 });
        await serveWatchlistCards(page, [longestTitle, "Next Up film"]);
        await signInForWatchlist(page, info);
        await page
            .getByRole("button", {
                name: `Actions for ${longestTitle}`,
                exact: true,
            })
            .tap();
        const menu = page.getByRole("menu");
        await expect(
            menu.getByText(longestTitle, { exact: true }),
        ).toBeVisible();
        await expect(menu).toBeInViewport({ ratio: 1 });
        await scanPage(page, info);

        const row = menu.getByRole("group");
        const rowBox = await boxOf(row);
        const marks = ["Watched", "Like", "Watchlist"].map((name) =>
            row.getByRole("menuitemcheckbox", { name, exact: true }),
        );
        const log = row.getByRole("menuitem", {
            name: "Review or log",
            exact: true,
        });
        for (const item of [...marks, log]) {
            const box = await boxOf(item);
            expect(box.width).toBeGreaterThanOrEqual(48);
            expect(box.height).toBeGreaterThanOrEqual(48);
            expect(box.y + box.height / 2).toBeCloseTo(
                rowBox.y + rowBox.height / 2,
            );
            await expect(item).toBeInViewport({ ratio: 1 });
        }
    });

    test("answers edge taps on the place badge and field and focuses within one tap", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        await serveWatchlistCards(page);
        await signInForWatchlist(page, info);
        const card = page.getByRole("article", {
            name: "Next Up film",
            exact: true,
        });
        const badge = card.getByRole("button", {
            name: "Place of Next Up film in Next Up: 1",
            exact: true,
        });
        const field = card.getByRole("textbox", {
            name: "Place of Next Up film in Next Up",
            exact: true,
        });
        const poster = card.getByRole("link", {
            name: "Next Up film",
            exact: true,
        });
        await badge.scrollIntoViewIfNeeded();
        const posterBox = await visibleBox(poster);
        const badgeBox = await visibleBox(badge);
        expect(badgeBox.x - posterBox.x).toBeCloseTo(6);
        expect(badgeBox.y - posterBox.y).toBeCloseTo(6);
        await tapTargetEdges(page, badge, await pageRoom(page));

        await markSelectionOnNextClick(page);
        await badge.tap();
        await expect(field).toBeFocused();
        await expect(field).toHaveAttribute("data-selection-on-tap", "0,1");
        const fieldBox = await visibleBox(field);
        expect(fieldBox.x).toBeCloseTo(badgeBox.x);
        expect(fieldBox.y).toBeCloseTo(badgeBox.y);
        await tapTargetEdges(page, field, await pageRoom(page));
        await expect(page).toHaveURL(/\/watchlist$/);
    });

    /** a phone's Next Up of six films, and the card its row's edge cuts */
    async function openPartShownCard(page: Page, info: TestInfo) {
        await page.setViewportSize({ width: 360, height: 800 });
        const films = Array.from({ length: 6 }, (_, index) =>
            watchlistCard(`Ranked film ${index + 1}`, index + 1, true),
        );
        await page.route("**/api/user-movie-data/movies?*", (route) => {
            const nextUp =
                new URL(route.request().url()).searchParams.get("next_up") ===
                "true";
            return route.fulfill({
                json: createMockMoviePage(nextUp ? films : []),
            });
        });
        await page.route("**/api/user-movie-data/*/place", (route) => {
            // the app always sends the place as a number
            const { position } = route.request().postDataJSON() as {
                position: number;
            };
            const tmdbId = Number(
                new URL(route.request().url()).pathname.split("/").at(-2),
            );
            const from = films.findIndex((film) => film.tmdb_id === tmdbId);
            if (from < 0) {
                return route.fulfill({
                    status: 409,
                    json: { detail: "This film is not in Next Up." },
                });
            }
            const [film] = films.splice(from, 1);
            films.splice(position - 1, 0, film);
            return route.fulfill({ json: film.user_movie_data });
        });
        await signInForWatchlist(page, info);
        const row = page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("list");
        await row.scrollIntoViewIfNeeded();
        // the row draws the numbers once it has measured which cards show
        await expect(
            row.getByRole("button", { name: /^Place of / }).first(),
        ).toBeVisible();
        const rowBox = await boxOf(row);
        const rowEnd = rowBox.x + rowBox.width;
        // the first card the row's edge cuts while its number still shows whole: which one depends on the engine's
        // layout, and the row snaps to whole cards, so no pan can make one
        let partial: Locator | undefined;
        for (const film of films) {
            const card = row.getByRole("article", {
                name: film.title,
                exact: true,
            });
            const number = card.getByRole("button", { name: /^Place of / });
            if (!(await number.count())) continue;
            const [cardBox, numberBox] = await Promise.all([
                boxOf(card),
                boxOf(number),
            ]);
            // the number shows in the badge's first 24px, its touch square reaching past it
            if (
                cardBox.x + cardBox.width > rowEnd + 1 &&
                numberBox.x + 24 <= rowEnd
            ) {
                partial = card;
                break;
            }
        }
        if (!partial) throw new Error("No Next Up card shows its number cut");
        // a tap on the number itself, where a locator's tap would first scroll the whole badge into view
        const number = partial.getByRole("button", { name: /^Place of / });
        return {
            row,
            card: partial,
            field: partial.getByRole("textbox", { name: /^Place of / }),
            rowBox,
            rowEnd,
            tapNumber: async () => {
                const box = await boxOf(number);
                const room = await pageRoom(page);
                const y = box.y + 12;
                expect(y).toBeGreaterThanOrEqual(room.top);
                expect(y).toBeLessThan(room.bottom);
                await page.touchscreen.tap(box.x + 12, y);
            },
        };
    }

    test("brings a part-shown Next Up card whole into its row as its place field opens", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        const { card, field, rowBox, rowEnd, tapNumber } =
            await openPartShownCard(page, info);
        await tapNumber();
        await expect(field).toBeFocused();
        await expect
            .poll(async () => {
                const box = await boxOf(card);
                return box.x >= rowBox.x - 1 && box.x + box.width <= rowEnd + 1;
            })
            .toBe(true);
        await expect(field).toBeFocused();
        await expect(field).toHaveJSProperty("selectionStart", 0);
        await expect(field).toHaveJSProperty("selectionEnd", 1);
        const fieldBox = await boxOf(field);
        expect(fieldBox.x + fieldBox.width).toBeLessThanOrEqual(rowEnd + 1);
        await scanPage(page, info);
    });

    test("keeps a part-shown card's place field in the row when the tap that opens it ends an edit that moves its film", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        const { row, field, rowBox, rowEnd, tapNumber } =
            await openPartShownCard(page, info);
        await row
            .getByRole("button", {
                name: "Place of Ranked film 1 in Next Up: 1",
                exact: true,
            })
            .tap();
        await page.keyboard.type("6");
        await tapNumber();
        await expect(field).toBeFocused();
        // still for half a second, so a scroll that starts late shows
        let still = 0;
        let previous = Number.NaN;
        await expect
            .poll(
                async () => {
                    const { x, width } = await boxOf(field);
                    still = x === previous ? still + 1 : 0;
                    previous = x;
                    return (
                        still >= 5 &&
                        x >= rowBox.x - 1 &&
                        x + width <= rowEnd + 1
                    );
                },
                { intervals: [100] },
            )
            .toBe(true);
        await expect(field).toBeFocused();
    });

    test("keeps a long placeholder title clear of the card's corner controls", async ({
        page,
    }, info) => {
        test.skip(
            target.name !== "local",
            "Controlled card geometry uses local catalogue fixtures",
        );
        // as long as a stored title can be, so each fills its placeholder up to the corners
        const poolTitle = placeholderTitles[1];
        const nextUpTitle = `Next Up ${poolTitle.slice(0, 247)}`;
        await serveWatchlistCards(page, [poolTitle, nextUpTitle]);
        await signInForWatchlist(page, info);
        for (const title of [poolTitle, nextUpTitle]) {
            const card = page.getByRole("article", {
                name: title,
                exact: true,
            });
            await card.scrollIntoViewIfNeeded();
            const placeholder = card.getByRole("img", {
                name: title,
                exact: true,
            });
            await expect(placeholder).toHaveText(title);
            const drawnLetters = await letters(placeholderText(placeholder));
            expect(drawnLetters.length).toBeGreaterThan(0);
            const menuButton = card.getByRole("button", {
                name: `Actions for ${title}`,
                exact: true,
            });
            const controls = [menuButton];
            if (title === nextUpTitle)
                controls.push(
                    card.getByRole("button", {
                        name: `Place of ${title} in Next Up: 1`,
                        exact: true,
                    }),
                );
            for (const control of controls) {
                const painted = await paintedBoxes(control);
                expect(painted.length).toBeGreaterThan(0);
                expect(
                    drawnLetters.filter((letter) =>
                        painted.some((box) => overlaps(box, letter)),
                    ),
                ).toEqual([]);
            }
        }
    });
});

test.describe("the touch menu's place", () => {
    // a phone's scrollbar overlays the page; a desktop window's gutter leaves a 320px window one column
    test.use({ hasTouch: true, isMobile: true });
    test.skip(
        target.name !== "local",
        "Controlled card geometry uses local catalogue fixtures",
    );
    test.skip(
        ({ browserName }) => browserName !== "chromium",
        "Emulates a phone in Chromium",
    );

    const edges = async (element: Locator) => {
        const { x, width } = await boxOf(element);
        return { left: x, right: x + width };
    };
    const posterEdges = (card: Locator, title: string) =>
        edges(card.getByRole("link", { name: title, exact: true }));

    /** a film's poster and its open menu, each as its left and right edge */
    async function openMenuBeside(page: Page, title: string) {
        const card = page.getByRole("article", { name: title, exact: true });
        const poster = await posterEdges(card, title);
        await card
            .getByRole("button", { name: `Actions for ${title}`, exact: true })
            .tap();
        const menu = page.getByRole("menu");
        await menuOpened(menu);
        return { poster, menu: await edges(menu) };
    }

    // a tablet's page stands further from the window's edge than a menu may come, so there the last poster's edge and
    // the window's are told apart
    for (const { width, columns, column, edge } of [
        { width: 390, columns: 2, column: 1, edge: "left" },
        { width: 320, columns: 2, column: 1, edge: "left" },
        { width: 390, columns: 2, column: 2, edge: "right" },
        { width: 320, columns: 2, column: 2, edge: "right" },
        { width: 820, columns: 4, column: 4, edge: "right" },
    ] as const)
        test(`takes its poster's ${edge} edge in column ${column} of ${columns} at ${width}px`, async ({
            page,
        }, info) => {
            await page.setViewportSize({ width, height: 900 });
            const films = Array.from({ length: columns + 1 }, (_, index) =>
                watchlistCard(`Film ${index + 1}`, index + 1),
            );
            await page.route("**/api/user-movie-data/movies?*", (route) => {
                const { searchParams } = new URL(route.request().url());
                return route.fulfill({
                    json: createMockMoviePage(
                        searchParams.get("next_up") === "true" ? [] : films,
                    ),
                });
            });
            await signInForWatchlist(page, info);
            const cards = page
                .getByRole("grid", { name: "Films", exact: true })
                .getByRole("article");
            await expect(cards).toHaveCount(films.length);
            // the row ends at the last column: the next film starts another
            const tops = await cards.evaluateAll((articles) =>
                articles.map((card) => card.getBoundingClientRect().top),
            );
            expect(tops.filter((top) => top === tops[0])).toHaveLength(columns);

            const { poster, menu } = await openMenuBeside(
                page,
                `Film ${column}`,
            );
            expect(menu[edge]).toBeCloseTo(poster[edge], 0);
            await scanPage(page, info);
        });

    test("moves only as far as the window takes where it fits from neither of its poster's edges", async ({
        page,
    }, info) => {
        const windowWidth = 390;
        // a long title makes the menu as wide as it gets, and it stays this far inside the window
        const menuWidth = 320;
        const margin = 8;
        await page.setViewportSize({ width: windowWidth, height: 900 });
        const films = moviePage(1, 6);
        films.results[2].title = longestTitle;
        await page.route("**/api/movies/now-playing*", (route) =>
            route.fulfill({ json: films }),
        );
        await signIn(page, info);
        const row = page.getByRole("list", {
            name: "Popular in theaters",
            exact: true,
        });
        const card = row.getByRole("article", {
            name: longestTitle,
            exact: true,
        });
        // the row, unsnapped so it rests wherever it is moved, as under a finger, with the poster 100px into the window
        const { left } = await posterEdges(card, longestTitle);
        await row.evaluate((element, distance) => {
            element.style.scrollSnapType = "none";
            element.scrollLeft += distance;
        }, left - 100);
        await expect
            .poll(async () => (await posterEdges(card, longestTitle)).left)
            .toBeCloseTo(100, 0);
        const before = await posterEdges(card, longestTitle);
        expect(before.left + menuWidth).toBeGreaterThan(windowWidth - margin);
        expect(before.right - menuWidth).toBeLessThan(margin);

        const { poster, menu } = await openMenuBeside(page, longestTitle);
        expect(poster).toEqual(before);
        expect(menu.right - menu.left).toBeCloseTo(menuWidth, 0);
        // the left edge is the nearer to fitting, so the menu leaves it only until it meets the window's right
        expect(menu.right).toBeCloseTo(windowWidth - margin, 0);
        await scanPage(page, info);
    });
});

for (const { pointer, widths, corner } of [
    { pointer: "touch", widths: [390, 820, 1600], corner: /^Actions for / },
    { pointer: "a mouse", widths: [1280, 1920], corner: /^Add .+ to Next Up$/ },
])
    test.describe(`back to top beside the cards, with ${pointer}`, () => {
        test.skip(target.name !== "local", "the films are served locally");
        test.use({ hasTouch: pointer === "touch" });

        for (const width of widths) {
            const placement =
                width < 1024
                    ? "stands 12px from the window's edge"
                    : "stands clear of every card's corner";
            test(`${placement} at ${width}px`, async ({ page }, info) => {
                await page.route("**/api/movies/browse?*", (route) =>
                    route.fulfill({ json: moviePage(1, 100, null) }),
                );
                await signInToHome(page, info);
                await page.setViewportSize({ width, height: 900 });
                await page.goto("/browse");
                const films = page.getByRole("article");
                await expect(films.first()).toBeVisible();
                await scrollPageBy(page, 1000);
                await openShell(page);
                const backToTop = page.getByRole("button", {
                    name: "Scroll to top",
                    exact: true,
                });
                const button = await boxOf(backToTop);
                if (width < 1024) {
                    expect(
                        (await pageWidth(page)) - (button.x + button.width),
                    ).toBeCloseTo(12, 0);
                    await scanPage(page, info);
                    return;
                }

                // the last-column film nearest the button, its corner's control brought level with it
                const ends = await films.evaluateAll((found) =>
                    found.map((film) => film.getBoundingClientRect().right),
                );
                const contentEnd = Math.max(...ends);
                const corners = films.getByRole("button", { name: corner });
                await expect(corners).toHaveCount(ends.length);
                const nearest = await corners.evaluateAll(
                    (found, { ends, contentEnd, y }) => {
                        const away = found.map((control, index) =>
                            ends[index] < contentEnd - 1
                                ? Infinity
                                : Math.abs(
                                      control.getBoundingClientRect().top - y,
                                  ),
                        );
                        return away.indexOf(Math.min(...away));
                    },
                    { ends, contentEnd, y: button.y },
                );
                const title =
                    (await films.nth(nearest).getAttribute("aria-label")) ?? "";
                const control = page
                    .getByRole("article", { name: title, exact: true })
                    .getByRole("button", { name: corner });
                const middle = ({ y, height }: { y: number; height: number }) =>
                    y + height / 2;
                await scrollPageBy(
                    page,
                    middle(await boxOf(control)) - middle(button) + 20,
                );
                await scrollPageBy(page, -20);
                await openShell(page);

                await expect(async () => {
                    const [there, box] = [
                        await boxOf(control),
                        await boxOf(backToTop),
                    ];
                    expect(
                        Math.abs(middle(there) - middle(box)),
                        `${title}'s corner is level with the button`,
                    ).toBeLessThanOrEqual(2);
                }).toPass({ timeout: 5000 });
                const { x, width: across } = await boxOf(backToTop);
                expect
                    .soft(contentEnd - (x + across), "in from the content")
                    .toBeCloseTo(56, 0);
                expect
                    .soft(
                        overlaps(
                            await withRing(control),
                            await withRing(backToTop),
                        ),
                        `${title}'s corner under the button`,
                    )
                    .toBe(false);
                const place = await boxOf(control);
                for (const dx of [1.5, place.width / 2, place.width - 1.5])
                    expect
                        .soft(
                            await paintsAt(control, {
                                x: place.x + dx,
                                y: middle(place),
                            }),
                            `${title}'s corner pressed ${dx}px in`,
                        )
                        .toBe(true);
                // any other card's corner can be scrolled level with the button too
                expect
                    .soft(
                        await corners.evaluateAll(
                            (found, [left, right]) =>
                                found.filter((element) => {
                                    const box = element.getBoundingClientRect();
                                    return box.left < right && box.right > left;
                                }).length,
                            [x, x + across],
                        ),
                        "corners in the button's column",
                    )
                    .toBe(0);
                await scanPage(page, info);
            });
        }
    });
