import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import type { components } from "@/types/api";
import {
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { listOrderAccount } from "./list-order-account";
import { submitLogin } from "./login";
import { target } from "./target";

const first = { id: 2000000001, title: "Library fixture one" };
const second = { id: 2000000002, title: "Library fixture two" };
const initialOrder = [first, second] as const;
const reversedOrder = [second, first] as const;
type Film = { id: number; title: string };
type Point = { x: number; y: number };

function filmCard(scope: Locator | Page, film: Film) {
    return scope.getByRole("article", { name: film.title, exact: true });
}

function placeField(scope: Locator, film: Film, listName = "Next Up") {
    return scope.getByRole("textbox", {
        name: `Place of ${film.title} in ${listName}`,
        exact: true,
    });
}

async function enterPlace(field: Locator, position: number) {
    await field.fill(String(position));
    await field.press("Enter");
}

async function expectOrder(
    list: Locator,
    order: readonly Film[],
    listName = "Next Up",
) {
    const items = list.getByRole("listitem");
    await expect(items).toHaveCount(order.length);
    for (const [index, film] of order.entries()) {
        const position = index + 1;
        await expect(
            placeField(items.nth(index), film, listName),
            `Expected ${film.title} at place ${position} in ${listName}`,
        ).toHaveValue(String(position));
    }
}

async function bounds(control: Locator) {
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    if (!box) throw new Error("Missing drag target bounds");
    return box;
}

async function dragByMouse(page: Page, from: Point, to: Point) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
}

async function dragByTouch(page: Page, from: Point, to: Point) {
    const session = await page.context().newCDPSession(page);
    try {
        await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [from],
        });
        for (let step = 1; step <= 8; step++) {
            await session.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: [
                    {
                        x: from.x + ((to.x - from.x) * step) / 8,
                        y: from.y + ((to.y - from.y) * step) / 8,
                    },
                ],
            });
        }
        await session.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
        });
    } finally {
        await session.detach();
    }
}

async function signIn(
    page: Page,
    info: TestInfo,
    username: string,
    password: string,
) {
    await page.goto("/login");
    const usernameField = page.getByLabel("Username or Email Address", {
        exact: true,
    });
    await expect(usernameField).toBeVisible();
    await scanPage(page, info);
    await usernameField.fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    await expect(
        page
            .getByRole("banner")
            .getByRole("button", { name: username, exact: true }),
    ).toBeVisible();
}

async function saveFixtureFilms(
    page: Page,
    changes: (
        film: Film,
    ) => Partial<components["schemas"]["UserMovieDataPatchSchema"]>,
    status: 200 | 201,
) {
    const access = await page.evaluate(
        () =>
            localStorage.getItem("access_token") ??
            sessionStorage.getItem("access_token"),
    );
    expect(access).toBeTruthy();
    const csrf = (await page.context().cookies()).find(
        (cookie) => cookie.name === "csrftoken",
    );
    const headers = {
        Authorization: `Bearer ${access}`,
        "X-CSRFToken": csrf?.value ?? "",
        Origin: new URL(target.baseURL).origin,
        Referer: page.url(),
    };
    for (const film of initialOrder) {
        const response = await page.request.patch(
            `/api/user-movie-data/${film.id}`,
            {
                headers,
                data: changes(film),
            },
        );
        expect(
            response.status(),
            `Save the fixture record for ${film.title}`,
        ).toBe(status);
    }
}

async function saveFromPage(
    page: Page,
    film: Film,
    action: () => Promise<void>,
) {
    const [save] = await Promise.all([
        page.waitForResponse(
            (response) =>
                new URL(response.url()).pathname ===
                    `/api/user-movie-data/${film.id}` &&
                response.request().method() === "PATCH",
        ),
        action(),
    ]);
    expect(save.ok(), `Save the change for ${film.title}`).toBe(true);
    return save;
}

async function hoverCard(card: Locator, film: Film) {
    await card.getByRole("img", { name: film.title, exact: true }).hover();
}

async function moveAndCheck(
    page: Page,
    film: Film,
    move: () => Promise<void>,
    list: Locator,
    order: readonly Film[],
    listName = "Next Up",
) {
    const [save] = await Promise.all([
        page.waitForResponse(
            (response) =>
                new URL(response.url()).pathname ===
                    `/api/user-movie-data/${film.id}/place` &&
                response.request().method() === "PUT",
        ),
        (async () => {
            await move();
            await expectOrder(list, order, listName);
        })(),
    ]);
    expect(save.ok(), `Save the new place for ${film.title}`).toBe(true);
}

test("orders Next Up and Favorites and keeps those orders across pages", async ({
    page,
    browserName,
}, info) => {
    test.skip(
        target.name === "staging",
        "This journey uses local database fixtures",
    );
    test.setTimeout(60000);
    const suppliedAccount =
        process.env.E2E_USERNAME !== undefined ||
        process.env.E2E_PASSWORD !== undefined;
    if (
        suppliedAccount &&
        (!process.env.E2E_USERNAME || !process.env.E2E_PASSWORD)
    )
        throw new Error(
            "Set both E2E_USERNAME and E2E_PASSWORD for a host-created account",
        );
    const account = suppliedAccount
        ? { username: target.username, password: target.password }
        : { username: `browser-${randomUUID()}`, password: randomUUID() };
    if (!suppliedAccount) listOrderAccount("create", account);

    try {
        await signIn(page, info, account.username, account.password);
        await saveFixtureFilms(page, () => ({ user_on_watchlist: true }), 201);
        const banner = page.getByRole("banner");
        const navigate = (name: string) =>
            banner.getByRole("link", { name, exact: true }).click();
        const nextUp = page.getByRole("region", {
            name: "Next Up",
            exact: true,
        });
        const row = nextUp.getByRole("list");
        const pool = page.getByRole("region", {
            name: "Rest of your watchlist",
            exact: true,
        });

        await test.step("Join Next Up from the pool by number", async () => {
            await page.goto("/watchlist");
            const firstCard = filmCard(pool, first);
            await expect(filmCard(pool, second)).toBeVisible();
            await expect(row).toHaveCount(0);
            await hoverCard(firstCard, first);
            await saveFromPage(page, first, () =>
                enterPlace(placeField(firstCard, first), 1),
            );
            await expectOrder(row, [first]);
            await expect(firstCard).toHaveCount(0);
        });

        await test.step("Add the other pool card to the end of Next Up", async () => {
            const secondCard = filmCard(pool, second);
            await hoverCard(secondCard, second);
            await saveFromPage(page, second, () =>
                secondCard
                    .getByRole("button", {
                        name: `Add ${second.title} to Next Up`,
                        exact: true,
                    })
                    .click(),
            );
            await expectOrder(row, initialOrder);
            await expect(secondCard).toHaveCount(0);
            await scanPage(page, info);
        });

        await test.step("Number the second card first and reload", async () => {
            const field = placeField(row, second);
            await moveAndCheck(
                page,
                second,
                () => enterPlace(field, 1),
                row,
                reversedOrder,
            );
            await page.reload();
            await expectOrder(row, reversedOrder);
        });

        await test.step("Drag the card back in the desktop row and reload", async () => {
            const poster = (film: Film) =>
                filmCard(row, film)
                    .getByRole("link", { name: film.title, exact: true })
                    .first();
            const [from, to] = await Promise.all([
                bounds(poster(second)),
                bounds(poster(first)),
            ]);
            await moveAndCheck(
                page,
                second,
                () =>
                    dragByMouse(
                        page,
                        {
                            x: from.x + from.width / 2,
                            y: from.y + from.height / 2,
                        },
                        { x: to.x + to.width / 2, y: from.y + from.height / 2 },
                    ),
                row,
                initialOrder,
            );
            await page.reload();
            await expectOrder(row, initialOrder);
        });

        await test.step("Drag the Arrange handle at phone width and reload", async () => {
            await page.setViewportSize({ width: 390, height: 800 });
            await nextUp
                .getByRole("button", { name: "Arrange", exact: true })
                .click();
            const dialog = page.getByRole("dialog", {
                name: "Arrange Next Up",
                exact: true,
            });
            const list = dialog.getByRole("list");
            await expectOrder(list, initialOrder);
            await scanPage(page, info);

            const items = list.getByRole("listitem");
            const grip = async (index: number) => {
                const box = await bounds(items.nth(index));
                // The pointer-only grip is 32px wide after 8px of end padding.
                return { x: box.x + box.width - 24, y: box.y + box.height / 2 };
            };
            const [from, to] = await Promise.all([grip(1), grip(0)]);
            const drag = browserName !== "chromium" ? dragByMouse : dragByTouch;
            await moveAndCheck(
                page,
                second,
                () => drag(page, from, to),
                list,
                reversedOrder,
            );
            await page.reload();
            await expectOrder(row, reversedOrder);
            await nextUp
                .getByRole("button", { name: "Arrange", exact: true })
                .click();
            await expectOrder(list, reversedOrder);
            await dialog
                .getByRole("button", { name: "Done", exact: true })
                .click();
            await expect(dialog).toBeHidden();
        });

        await test.step("See the saved Next Up order on Home", async () => {
            await page.setViewportSize({ width: 1280, height: 800 });
            await navigate("CineXplorer");
            const homeWatchlist = page.getByRole("region", {
                name: "Your watchlist",
                exact: true,
            });
            await expect(
                homeWatchlist.getByRole("heading", {
                    level: 3,
                    name: second.title,
                    exact: true,
                }),
            ).toBeVisible();
            await expect(homeWatchlist.getByRole("article")).toHaveCount(1);
            await expect(filmCard(homeWatchlist, first)).toBeVisible();
            await scanPage(page, info);
        });

        async function reverseLikeAt(
            place: "first" | "last",
            order: readonly Film[],
        ) {
            await test.step(`Like the ${place} Next Up card and see it leave the watchlist`, async () => {
                await expectOrder(row, order);
                const card = filmCard(row, second);
                await hoverCard(card, second);
                await saveFromPage(page, second, () =>
                    card
                        .getByRole("button", { name: "Like", exact: true })
                        .click(),
                );
                await expectOrder(row, [first]);
                await expect(filmCard(page, second)).toHaveCount(0);
            });

            await test.step(`Un-like the film and find it back at its ${place} place after reload`, async () => {
                await navigate("Library");
                const card = filmCard(page, second);
                await expect(
                    card.getByRole("img", { name: "Watched", exact: true }),
                ).toBeVisible();
                await hoverCard(card, second);
                const like = card.getByRole("button", {
                    name: "Like",
                    exact: true,
                    pressed: true,
                });
                const save = await saveFromPage(page, second, () =>
                    like.click(),
                );
                expect(await save.json()).toMatchObject({ reversed: true });
                await navigate("Watchlist");
                await expectOrder(row, order);
                await page.reload();
                await expectOrder(row, order);
            });
        }

        await navigate("Watchlist");
        await reverseLikeAt("first", reversedOrder);
        await test.step("Move the restored film to the end of Next Up", async () => {
            await moveAndCheck(
                page,
                second,
                () => enterPlace(placeField(row, second), 2),
                row,
                initialOrder,
            );
        });
        await reverseLikeAt("last", initialOrder);

        const favorites = page.getByRole("region", {
            name: "Favorites",
            exact: true,
        });
        const picker = page.getByRole("dialog", {
            name: "Add a film",
            exact: true,
        });
        await test.step("Find both rated films in the Favorites picker without searching", async () => {
            await saveFixtureFilms(
                page,
                (film) => ({
                    user_watched: true,
                    user_on_watchlist: true,
                    user_rating: film === first ? 5 : 4,
                }),
                200,
            );
            await page.goto("/library");
            await expect(filmCard(page, first)).toBeVisible();
            await expect(filmCard(page, second)).toBeVisible();
            await scanPage(page, info);
            await favorites
                .getByRole("button", { name: "Add a film", exact: true })
                .click();
            await expect(
                picker.getByRole("textbox", { name: "Film", exact: true }),
            ).toHaveValue("");
            await expect(
                picker.getByRole("heading", {
                    name: "Your highest rated",
                    exact: true,
                }),
            ).toBeVisible();
            for (const film of initialOrder) {
                await expect(
                    picker.getByRole("button", {
                        name: `Add to Favorites, ${film.title}`,
                        exact: true,
                    }),
                ).toBeVisible();
            }
            await scanPage(page, info);
        });

        await test.step("Add both suggested films to Favorites in order", async () => {
            for (const [index, film] of initialOrder.entries()) {
                const add = picker.getByRole("button", {
                    name: `Add to Favorites, ${film.title}`,
                    exact: true,
                });
                const item = picker
                    .getByRole("listitem")
                    .filter({ hasText: film.title });
                await saveFromPage(page, film, () => add.click());
                await expect(
                    item.getByText(`In Favorites at #${index + 1}`, {
                        exact: true,
                    }),
                ).toBeVisible();
            }
            await page.keyboard.press("Escape");
            await expect(picker).toBeHidden();
        });

        await test.step("Arrange Favorites by number and reload both lists", async () => {
            await favorites
                .getByRole("button", { name: "Arrange", exact: true })
                .click();
            const dialog = page.getByRole("dialog", {
                name: "Arrange Favorites",
                exact: true,
            });
            const list = dialog.getByRole("list");
            await expectOrder(list, initialOrder, "Favorites");
            await scanPage(page, info);
            await moveAndCheck(
                page,
                second,
                () => enterPlace(placeField(list, second, "Favorites"), 1),
                list,
                reversedOrder,
                "Favorites",
            );
            await page.reload();
            const cards = favorites.getByRole("list").getByRole("article");
            await expect(cards).toHaveCount(2);
            await expect(cards.nth(0)).toHaveAccessibleName(second.title);
            await expect(cards.nth(1)).toHaveAccessibleName(first.title);
            await navigate("Watchlist");
            await expect(page).toHaveURL(/\/watchlist$/);
            await page.reload();
            await expectOrder(row, initialOrder);
        });
    } finally {
        if (!suppliedAccount) listOrderAccount("remove", account);
    }
});

const listReadUrl = "**/api/user-movie-data/movies?*";
const moveUrl = "**/api/user-movie-data/*/place";

const longOrder = Array.from({ length: 14 }, (_, index) => ({
    id: index + 1,
    title: `Film ${index + 1}`,
}));

async function mockNextUp(page: Page, count = longOrder.length) {
    const seed = longOrder.map(({ id, title }, index) =>
        createMockMovieListItem({
            tmdb_id: id,
            title,
            user_movie_data: createMockUserMovieData({
                tmdb_id: id,
                user_on_watchlist: true,
                user_next_up: index < count,
            }),
        }),
    );
    const ordered = seed.slice(0, count);
    const pool = seed.slice(count);
    const moves: { id: number; body: unknown }[] = [];
    await page.route(listReadUrl, (route) => {
        const params = new URL(route.request().url()).searchParams;
        const films = params.get("sort") === "place" ? ordered : pool;
        const size = Number(params.get("page_size") ?? 20);
        return route.fulfill({
            json: {
                ...createMockMoviePage(films.slice(0, size)),
                total_results: films.length,
                total_pages: Math.ceil(films.length / size),
            },
        });
    });
    await page.route(moveUrl, async (route) => {
        expect(route.request().method()).toBe("PUT");
        const pathname = new URL(route.request().url()).pathname;
        const id = Number(pathname.split("/").at(-2));
        const body = route.request().postDataJSON() as {
            list: string;
            position: number;
        };
        moves.push({ id, body });
        const index = ordered.findIndex((film) => film.tmdb_id === id);
        const film = ordered[index];
        if (
            !film ||
            body.list !== "next_up" ||
            !Number.isInteger(body.position)
        )
            return route.fulfill({
                status: 400,
                json: { detail: "Invalid move" },
            });
        ordered.splice(index, 1);
        ordered.splice(body.position - 1, 0, film);
        await route.fulfill({ json: film.user_movie_data });
    });
    return { moves, ordered, pool };
}

function nextUpRegion(page: Page) {
    return page.getByRole("region", { name: "Next Up", exact: true });
}

async function openArrange(page: Page) {
    await nextUpRegion(page)
        .getByRole("button", { name: "Arrange", exact: true })
        .click();
    const dialog = page.getByRole("dialog", {
        name: "Arrange Next Up",
        exact: true,
    });
    await expect(dialog.getByRole("button", { name: "Done" })).toBeFocused();
    return dialog;
}

async function watchDropFrames(
    list: Locator,
    from: number,
    to: number,
    axis: "x" | "y",
) {
    return list.evaluateHandle(
        (element, { from, to, axis }) => {
            const original = Array.from(element.children);
            const dragged = original[from];
            if (!dragged || !original[to])
                throw new Error("Missing drag items");
            const capture = {
                preview: false,
                settled: false,
                oldOrderFrames: [] as number[],
            };
            const visuallyBefore = (a: Element, b: Element) =>
                a.getBoundingClientRect()[axis] <
                b.getBoundingClientRect()[axis];
            const oldOrder = () =>
                original
                    .slice(1)
                    .every((item, index) =>
                        visuallyBefore(original[index], item),
                    );

            window.addEventListener(
                "pointerup",
                () => {
                    capture.preview = !oldOrder();
                    const released = performance.now();
                    function sample(now: number) {
                        if (oldOrder())
                            capture.oldOrderFrames.push(now - released);
                        capture.settled = element.children[to] === dragged;
                        if (!capture.settled && now - released < 1000)
                            requestAnimationFrame(sample);
                    }
                    requestAnimationFrame(sample);
                },
                { once: true, capture: true },
            );
            return capture;
        },
        { from, to, axis },
    );
}

test("shows no frame of the old order after dropping in the row or Arrange", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "This check uses a controlled list");
    const { moves } = await mockNextUp(page, 5);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");

    const row = nextUpRegion(page).getByRole("list");
    const order = longOrder.slice(0, 5);
    await expectOrder(row, order);
    for (const axis of ["x", "y"] as const) {
        const list =
            axis === "x" ? row : (await openArrange(page)).getByRole("list");
        const items = list.getByRole("listitem");
        const from = axis === "x" ? 1 : 3;
        const to = axis === "x" ? 3 : 1;
        const source = await bounds(items.nth(from));
        const middle = await bounds(items.nth(to));
        // Arrange's grip is 32px wide after 8px of end padding.
        const x =
            axis === "x"
                ? source.x + source.width / 2
                : source.x + source.width - 24;
        const y = source.y + source.height * (axis === "x" ? 0.25 : 0.5);
        const capture = await watchDropFrames(list, from, to, axis);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(
            axis === "x" ? middle.x + middle.width / 2 : x,
            axis === "y" ? middle.y + middle.height / 2 : y,
            { steps: 8 },
        );
        await page.mouse.up();
        order.splice(to, 0, ...order.splice(from, 1));
        await expectOrder(list, order);
        await expect
            .poll(() => capture.evaluate((sample) => sample.settled))
            .toBe(true);
        const frames = await capture.jsonValue();
        expect(frames.preview, `${axis} drag preview at release`).toBe(true);
        expect
            .soft(
                frames.oldOrderFrames,
                `${axis} old order frames after release (ms)`,
            )
            .toEqual([]);
    }
    expect(moves).toEqual(
        [4, 2].map((position) => ({
            id: 2,
            body: { list: "next_up", position },
        })),
    );
});

async function expectWhollyInList(
    list: Locator,
    item: Locator,
    axis: "x" | "y",
) {
    await expect.soft
        .poll(async () => {
            const [port, box] = await Promise.all([
                list.boundingBox(),
                item.boundingBox(),
            ]);
            if (!port || !box) return false;
            const extent = axis === "x" ? "width" : "height";
            return (
                box[axis] >= port[axis] - 1 &&
                box[axis] + box[extent] <= port[axis] + port[extent] + 1
            );
        })
        .toBe(true);
}

test.describe("desktop list focus and scrolling", () => {
    test.use({
        viewport: { width: 2048, height: 1152 },
        deviceScaleFactor: 1.25,
    });

    test("reveals a long Enter move in the row and Arrange", async ({
        page,
    }, info) => {
        test.skip(
            target.name === "staging",
            "This check uses a controlled list",
        );
        const { moves, ordered } = await mockNextUp(page);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const [film] = longOrder;
        const row = nextUpRegion(page).getByRole("list");
        const card = filmCard(row, film);
        for (const position of [12, 14]) {
            const field = placeField(row, film);
            await enterPlace(field, position);
            await expect(
                row
                    .getByRole("listitem")
                    .nth(position - 1)
                    .getByRole("article"),
            ).toHaveAccessibleName(film.title);
            await expectWhollyInList(row, card, "x");
            await expect(field).toBeFocused();
            await expect
                .poll(() => moves.at(-1))
                .toEqual({
                    id: film.id,
                    body: { list: "next_up", position },
                });
            ordered.unshift(...ordered.splice(position - 1, 1));
            await page.reload();
        }

        const dialog = await openArrange(page);
        const list = dialog.getByRole("list");
        const field = placeField(list, film);
        await enterPlace(field, 14);
        await expect(
            list.getByRole("listitem").last().getByRole("textbox"),
        ).toHaveAccessibleName(`Place of ${film.title} in Next Up`);
        await expectWhollyInList(list, field, "y");
        await expect(field).toBeFocused();
        await expect.poll(() => moves).toHaveLength(3);
        expect(moves.at(-1)).toEqual({
            id: film.id,
            body: { list: "next_up", position: 14 },
        });
    });

    test("reveals a number left without focus and preserves another control's view", async ({
        page,
    }, info) => {
        test.skip(
            target.name === "staging",
            "This check uses a controlled list",
        );
        const { moves, ordered } = await mockNextUp(page);
        await signIn(page, info, target.username, target.password);
        const [film, next] = longOrder;
        for (const axis of ["x", "y"] as const) {
            for (const otherControl of [false, true]) {
                await page.goto("/watchlist");
                const scope =
                    axis === "x" ? nextUpRegion(page) : await openArrange(page);
                const list = scope.getByRole("list");
                const field = placeField(list, film);
                const focused =
                    axis === "x"
                        ? placeField(list, next)
                        : scope.getByRole("button", { name: "Done" });
                await field.fill("14");
                if (otherControl) await focused.focus();
                else {
                    const focus = await field.evaluate((input) => {
                        input.blur();
                        return (
                            document.activeElement?.getAttribute("role") ??
                            document.activeElement?.tagName
                        );
                    });
                    info.annotations.push({
                        type: "blur focus",
                        description: `${axis}: ${focus}`,
                    });
                    console.log(`${axis} blur focus: ${focus}`);
                    expect(["BODY", "dialog"]).toContain(focus);
                }
                const item = list.getByRole("listitem").last();
                if (axis === "x")
                    await expect(filmCard(item, film)).toBeAttached();
                else await expect(placeField(item, film)).toHaveValue("14");
                await expect.poll(() => moves).toHaveLength(1);
                expect(moves.pop()).toEqual({
                    id: film.id,
                    body: { list: "next_up", position: 14 },
                });
                if (otherControl) {
                    await expect(focused).toBeFocused();
                    const offset = await list.evaluate(async (element) => {
                        await new Promise<void>((done) =>
                            requestAnimationFrame(() =>
                                requestAnimationFrame(() => done()),
                            ),
                        );
                        return { x: element.scrollLeft, y: element.scrollTop };
                    });
                    expect(offset[axis]).toBe(0);
                } else {
                    await expectWhollyInList(
                        list,
                        axis === "x" ? item : field,
                        axis,
                    );
                    await expect(field).not.toBeFocused();
                }
                ordered.unshift(...ordered.splice(13, 1));
            }
        }
    });

    test("shows card actions on hover or when Tab enters the controls", async ({
        page,
    }, info) => {
        test.skip(
            target.name === "staging",
            "This check uses a controlled list",
        );
        await mockNextUp(page, 2);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const [film] = longOrder;
        const card = filmCard(nextUpRegion(page), film);
        const field = placeField(card, film);
        const actions = card.getByRole("group", {
            name: `Your actions for ${film.title}`,
        });
        await page.mouse.move(0, 0);
        await enterPlace(field, 2);
        await expect(field).toBeFocused();
        await expect.soft(actions).toHaveCSS("opacity", "0");
        await card.hover();
        await expect(actions).toHaveCSS("opacity", "1");
        await page.mouse.move(0, 0);
        await field.press("Tab");
        await expect(
            actions.getByRole("button", {
                name: `Move ${film.title} out of Next Up`,
            }),
        ).toBeFocused();
        await expect(actions).toHaveCSS("opacity", "1");
    });
});

async function mockSlowPickerAdd(page: Page, readFirst: boolean) {
    const { ordered, pool } = await mockNextUp(page, 0);
    const [film] = pool;
    const saveUrl = `**/api/user-movie-data/${film.tmdb_id}`;
    let patchSent = false;
    let initialRead = true;
    let retryStarted = false;
    let releaseRead = () => {};
    const resumeRead = new Promise<void>((resolve) => {
        releaseRead = resolve;
    });
    const answers: string[] = [];

    await page.route(saveUrl, async (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        expect(route.request().postDataJSON()).toMatchObject({
            user_next_up: true,
        });
        patchSent = true;
        pool.shift();
        const record = createMockUserMovieData({
            tmdb_id: film.tmdb_id,
            user_next_up: true,
            user_on_watchlist: true,
        });
        ordered.push({ ...film, user_movie_data: record });
        await delay(readFirst ? 650 : 250);
        await route.fulfill({
            json: mockMovieSave(record, film.user_movie_data),
        });
        answers.push("save");
    });
    await page.route(listReadUrl, async (route) => {
        if (new URL(route.request().url()).searchParams.get("sort") !== "place")
            return route.fallback();
        if (readFirst && initialRead) {
            initialRead = false;
            return route.fulfill({
                status: 404,
                json: { detail: "Unavailable" },
            });
        }
        if (readFirst && !retryStarted) {
            // Opening the picker retries the unsuccessful first list read.
            retryStarted = true;
            await resumeRead;
            await delay(250);
        } else if (patchSent) {
            await delay(350);
        }
        await route.fulfill({ json: createMockMoviePage(ordered) });
        if (patchSent) answers.push("read");
    });
    return {
        film: { id: film.tmdb_id, title: film.title },
        answers,
        patchSent: () => patchSent,
        retryStarted: () => retryStarted,
        releaseRead,
        async unroute() {
            releaseRead();
            await page.unroute(listReadUrl);
            await page.unroute(moveUrl);
            await page.unroute(saveUrl);
        },
    };
}

test.describe("phone picker", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
    });
    test.skip(
        ({ browserName }) =>
            target.name === "staging" || browserName !== "webkit",
        "Exercises phone-sized WebKit",
    );

    test("shows an editable place after tapping Add to Next Up with slow responses", async ({
        page,
    }, info) => {
        test.setTimeout(60000);
        await signIn(page, info, target.username, target.password);

        for (const focused of [false, true]) {
            for (const readFirst of [false, true]) {
                await test.step(`Search ${focused ? "focused" : "unfocused"}, ${readFirst ? "read" : "save"} answers first`, async () => {
                    const api = await mockSlowPickerAdd(page, readFirst);
                    try {
                        await page.goto("/watchlist");
                        await nextUpRegion(page)
                            .getByRole("button", { name: "Add a film" })
                            .tap();
                        const picker = page.getByRole("dialog", {
                            name: "Add a film",
                        });
                        const search = picker.getByRole("textbox", {
                            name: "Film",
                            exact: true,
                        });
                        if (readFirst)
                            await expect.poll(api.retryStarted).toBe(true);
                        await expect(search).toBeFocused();
                        if (focused) await search.tap();
                        else {
                            await search.blur();
                            await expect(search).not.toBeFocused();
                        }
                        await picker
                            .getByRole("button", {
                                name: `Add to Next Up, ${api.film.title}`,
                                exact: true,
                            })
                            .tap();
                        await expect.poll(api.patchSent).toBe(true);
                        api.releaseRead();
                        const place = placeField(picker, api.film);
                        await expect(place).toBeEditable();
                        await expect(place).toHaveValue("1");
                        expect(api.answers[0]).toBe(
                            readFirst ? "read" : "save",
                        );
                        await picker
                            .getByRole("button", { name: "Done" })
                            .tap();
                    } finally {
                        await api.unroute();
                    }
                });
            }
        }
    });
});

function nextUpActions(row: Locator, film: Film) {
    return filmCard(row, film).getByRole("group", {
        name: `Your actions for ${film.title}`,
    });
}

function removeFromNextUp(row: Locator, film: Film) {
    return nextUpActions(row, film).getByRole("button", {
        name: `Move ${film.title} out of Next Up`,
    });
}

async function mockNextUpMembership(
    page: Page,
    count: number,
    film: Film,
    adding: boolean,
) {
    const { ordered, pool } = await mockNextUp(page, count);
    const from = adding ? pool : ordered;
    const to = adding ? ordered : pool;
    const index = from.findIndex(({ tmdb_id }) => tmdb_id === film.id);
    await page.route(`**/api/user-movie-data/${film.id}`, async (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        expect(route.request().postDataJSON()).toMatchObject({
            user_next_up: adding,
        });
        const [item] = from.splice(index, 1);
        const record = createMockUserMovieData({
            ...item.user_movie_data,
            user_next_up: adding,
        });
        to.push({ ...item, user_movie_data: record });
        await delay(350);
        await route.fulfill({
            json: mockMovieSave(record, item.user_movie_data),
        });
    });
}

test.describe("Next Up card actions", () => {
    test.use({
        viewport: { width: 2048, height: 1050 },
        deviceScaleFactor: 1.25,
    });
    test.skip(target.name === "staging", "Uses a controlled list");

    test("shows only the hovered card's actions after a mouse removal at the end", async ({
        page,
    }, info) => {
        const hovered = longOrder[10];
        const removed = longOrder[11];
        const following = longOrder[12];
        const last = longOrder[13];
        await mockNextUpMembership(page, 14, removed, false);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const row = nextUpRegion(page).getByRole("list");
        await expect(row.getByRole("listitem")).toHaveCount(longOrder.length);
        await row.evaluate((element) => {
            element.scrollLeft = element.scrollWidth;
        });
        await expectWhollyInList(row, filmCard(row, last), "x");

        await hoverCard(filmCard(row, removed), removed);
        await saveFromPage(page, removed, () =>
            removeFromNextUp(row, removed).click(),
        );
        await expect(filmCard(row, removed)).toHaveCount(0);
        await expect(removeFromNextUp(row, following)).toBeFocused();
        await expect(nextUpActions(row, hovered)).toHaveCSS("opacity", "1");
        const shown = await row
            .getByRole("group", { name: /^Your actions for / })
            .evaluateAll((groups) =>
                groups
                    .filter((group) => getComputedStyle(group).opacity === "1")
                    .map((group) => group.getAttribute("aria-label")),
            );
        expect(shown).toEqual([`Your actions for ${hovered.title}`]);
    });

    for (const key of ["Enter", "Space"]) {
        test(`shows actions on Tab and keeps them visible after removing with ${key}`, async ({
            page,
        }, info) => {
            const [removed, following] = longOrder;
            await mockNextUpMembership(page, 3, removed, false);
            await signIn(page, info, target.username, target.password);
            await page.goto("/watchlist");
            const row = nextUpRegion(page).getByRole("list");
            const field = placeField(row, removed);
            await page.mouse.move(0, 0);
            await field.focus();
            await page.keyboard.press("Tab");
            await expect(removeFromNextUp(row, removed)).toBeFocused();
            await expect
                .soft(nextUpActions(row, removed))
                .toHaveCSS("opacity", "1");

            await saveFromPage(page, removed, () => page.keyboard.press(key));
            await expect(removeFromNextUp(row, following)).toBeFocused();
            await expect(nextUpActions(row, following)).toHaveCSS(
                "opacity",
                "1",
            );
        });
    }
});

async function expectPickerCloseRevealsFilm(
    page: Page,
    info: TestInfo,
    touch: boolean,
) {
    const film = longOrder[13];
    await mockNextUpMembership(page, 13, film, true);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const region = nextUpRegion(page);
    const row = region.getByRole("list");
    const add = region.getByRole("button", { name: "Add a film" });
    const [port, before] = await Promise.all([
        bounds(row),
        bounds(filmCard(row, longOrder[12])),
    ]);
    expect(before.x).toBeGreaterThan(port.x + port.width);
    const scrollY = await row.evaluate(() => window.scrollY);
    const activate = (button: Locator) =>
        touch ? button.tap() : button.click();
    await activate(add);
    const picker = page.getByRole("dialog", { name: "Add a film" });
    await saveFromPage(page, film, () =>
        activate(
            picker.getByRole("button", {
                name: `Add to Next Up, ${film.title}`,
            }),
        ),
    );
    await expect(placeField(picker, film)).toHaveValue("14");
    if (touch) await activate(picker.getByRole("button", { name: "Done" }));
    else await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await expect(add).toBeFocused();
    await expectWhollyInList(row, filmCard(row, film), "x");
    expect(await row.evaluate(() => window.scrollY)).toBe(scrollY);
}

test("reveals the film added from the desktop picker when it closes", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "Uses a controlled list");
    await expectPickerCloseRevealsFilm(page, info, false);
});

test.describe("phone picker reveal", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
    });
    test.skip(
        ({ browserName }) =>
            target.name === "staging" || browserName !== "webkit",
        "Exercises phone-sized WebKit",
    );
    test("reveals the film added by tap when Done closes the picker", async ({
        page,
    }, info) => {
        await expectPickerCloseRevealsFilm(page, info, true);
    });
});

// A phone's browser zooms the page in when a text field under 16px takes focus, and stays zoomed.
test.describe("place fields on a touch screen", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
    });
    test.skip(
        ({ browserName }) =>
            target.name === "staging" || browserName === "firefox",
        "Uses a controlled list on an emulated phone",
    );

    test("uses 16px text in the row's and Arrange's place fields", async ({
        page,
    }, info) => {
        const [film] = longOrder;
        await mockNextUp(page, 3);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const row = nextUpRegion(page).getByRole("list");
        await expect(placeField(row, film)).toHaveCSS("font-size", "16px");

        await nextUpRegion(page)
            .getByRole("button", { name: "Arrange", exact: true })
            .tap();
        const dialog = page.getByRole("dialog", {
            name: "Arrange Next Up",
            exact: true,
        });
        await expect(placeField(dialog, film)).toHaveCSS("font-size", "16px");
    });
});

test("keeps the place fields' smaller text where the pointer can hover", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "Uses a controlled list");
    const [film] = longOrder;
    await mockNextUp(page, 3);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const row = nextUpRegion(page).getByRole("list");
    await expect(placeField(row, film)).toHaveCSS("font-size", "14px");
    const dialog = await openArrange(page);
    await expect(placeField(dialog, film)).toHaveCSS("font-size", "14px");
});

test("fades the row's arrows in and out, a hidden one out of reach", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "Uses a controlled list");
    await mockNextUp(page);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const region = nextUpRegion(page);
    const previous = region.locator('button[aria-label="Previous films"]');
    const next = region.getByRole("button", {
        name: "Next films",
        exact: true,
    });
    await expect(next).toHaveCSS("opacity", "1");
    await expect(previous).toHaveCSS("opacity", "0");
    await expect(previous).toHaveCSS("transition-duration", "0.15s");
    await expect(previous).toHaveCSS("pointer-events", "none");
    expect(
        await previous.evaluate((arrow) => {
            arrow.focus();
            return document.activeElement === arrow;
        }),
        "A hidden arrow can't take focus",
    ).toBe(false);
    await expect(
        region.getByRole("button", { name: "Previous films", exact: true }),
    ).toHaveCount(0);

    await next.click();
    await expect(previous).toHaveCSS("opacity", "1");
    await expect(previous).toHaveCSS("pointer-events", "auto");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(previous).toHaveCSS("transition-duration", "0s");
});
