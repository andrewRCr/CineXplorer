import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import type { components } from "@/types/api";
import {
    createMockCatalogueFilm,
    createMockMovieListItem,
    createMockMoviePage,
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { listOrderAccount } from "./list-order-account";
import { submitLogin } from "./login";
import { boxOf, focused, paintsAt } from "./page-geometry";
import { bottomBar } from "./phone-shell";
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

function placeBadge(scope: Locator, film: Film, position: number) {
    return scope.getByRole("button", {
        name: `Place of ${film.title} in Next Up: ${position}`,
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
    arrangeList?: "Next Up" | "Favorites",
) {
    const items = list.getByRole("listitem");
    await expect(items).toHaveCount(order.length);
    for (const [index, film] of order.entries()) {
        const position = index + 1;
        const item = items.nth(index);
        if (arrangeList) {
            await expect(placeField(item, film, arrangeList)).toHaveValue(
                String(position),
            );
        } else {
            await expect(placeBadge(item, film, position)).toHaveText(
                String(position),
            );
        }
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
    const usernameField = page.getByLabel("Username or email address", {
        exact: true,
    });
    await expect(usernameField).toBeVisible();
    await scanPage(page, info);
    await usernameField.fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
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
    arrangeList?: "Next Up" | "Favorites",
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
            await expectOrder(list, order, arrangeList);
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
    const account = {
        username: `browser-${randomUUID()}`,
        password: randomUUID(),
    };
    listOrderAccount("create", account);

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

        await test.step("Add both pool films from their corner buttons", async () => {
            await page.goto("/watchlist");
            await expect(filmCard(pool, second)).toBeVisible();
            await expect(row).toHaveCount(0);
            for (const [index, film] of initialOrder.entries()) {
                const card = filmCard(pool, film);
                await hoverCard(card, film);
                const save = await saveFromPage(page, film, () =>
                    card
                        .getByRole("button", {
                            name: `Add ${film.title} to Next Up`,
                            exact: true,
                        })
                        .click(),
                );
                expect(save.request().postDataJSON()).not.toHaveProperty(
                    "next_up_position",
                );
                await expectOrder(row, initialOrder.slice(0, index + 1));
                await expect(card).toHaveCount(0);
            }
            await scanPage(page, info);
        });

        await test.step("Number the second card first and reload", async () => {
            await placeBadge(row, second, 2).click();
            const field = placeField(row, second);
            await moveAndCheck(
                page,
                second,
                () => enterPlace(field, 1),
                row,
                reversedOrder,
            );
            await expect(placeBadge(row, second, 1)).toBeFocused();
            await page.reload();
            await expectOrder(row, reversedOrder);
        });

        await test.step("Drag the card back in the desktop row and reload", async () => {
            const poster = (film: Film) =>
                filmCard(row, film).getByRole("link", {
                    name: film.title,
                    exact: true,
                });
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
            await expectOrder(list, initialOrder, "Next Up");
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
                "Next Up",
            );
            await page.reload();
            await expectOrder(row, reversedOrder);
            await nextUp
                .getByRole("button", { name: "Arrange", exact: true })
                .click();
            await expectOrder(list, reversedOrder, "Next Up");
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
            const row = homeWatchlist.getByRole("list");
            const cards = row.getByRole("article");
            await expect(cards).toHaveCount(2);
            await expect(cards.nth(0)).toHaveAccessibleName(second.title);
            await expect(cards.nth(1)).toHaveAccessibleName(first.title);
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
                    card.getByRole("img", { name: "Liked", exact: true }),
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
            await placeBadge(row, second, 1).click();
            await moveAndCheck(
                page,
                second,
                () => enterPlace(placeField(row, second), 2),
                row,
                initialOrder,
            );
        });
        await reverseLikeAt("last", initialOrder);

        await test.step("Mark a Next Up film Watched, then put it back with Undo", async () => {
            const card = filmCard(row, first);
            await hoverCard(card, first);
            await saveFromPage(page, first, () =>
                card
                    .getByRole("button", { name: "Watched", exact: true })
                    .click(),
            );
            const watched = page.getByRole("status", {
                name: "Watched.",
                exact: true,
            });
            await expect(watched).toBeVisible();
            await expect(
                watched.getByText("Off your watchlist.", { exact: true }),
            ).toBeVisible();
            await expectOrder(row, [second]);
            await saveFromPage(page, first, () =>
                watched.getByRole("button", { name: /^Undo/ }).click(),
            );
            await expect(
                page.getByRole("status", {
                    name: "Added to Next Up.",
                    exact: true,
                }),
            ).toBeVisible();
            await expectOrder(row, initialOrder);
        });

        const favorites = page.getByRole("region", {
            name: "Favorites",
            exact: true,
        });
        const search = favorites.getByRole("combobox", {
            name: "Add a film to Favorites",
        });
        const choices = page.getByRole("listbox", {
            name: "Add a film to Favorites",
        });
        await test.step("Find and add both rated films from the Favorites field without searching", async () => {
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
                .getByRole("button", { name: "Add a film to Favorites" })
                .click();
            expect(
                await page.evaluate(
                    () =>
                        document.activeElement?.getAttribute("role") ===
                            "combobox" &&
                        document.activeElement.getAttribute("placeholder") ===
                            "Search for a film",
                ),
            ).toBe(true);
            await expect(search).toHaveValue("");
            await expect(choices.getByText("Your highest rated")).toBeVisible();
            for (const film of initialOrder)
                await expect(
                    choices.getByRole("option", {
                        name: new RegExp(film.title),
                    }),
                ).toBeVisible();
            await scanPage(page, info);

            for (const film of initialOrder) {
                await search.click();
                const add = choices.getByRole("option", {
                    name: new RegExp(film.title),
                });
                const save = await saveFromPage(page, film, () => add.click());
                expect(save.request().postDataJSON()).toMatchObject({
                    user_favorite: true,
                    press: true,
                });
                await expect(choices).toBeHidden();
                await expect(search).toHaveValue("");
                await expect(search).toBeFocused();
            }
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
        await test.step("Move both films back to the pool from their corner buttons", async () => {
            for (const film of initialOrder) {
                const card = filmCard(row, film);
                await hoverCard(card, film);
                await saveFromPage(page, film, () =>
                    removeFromNextUp(row, film).click(),
                );
                await expect(card).toHaveCount(0);
                await expect(filmCard(pool, film)).toBeVisible();
            }
            await expect(row).toHaveCount(0);
        });
    } finally {
        listOrderAccount("remove", account);
    }
});

const listReadUrl = "**/api/user-movie-data/movies?*";
const moveUrl = "**/api/user-movie-data/*/place";

const longOrder = Array.from({ length: 14 }, (_, index) => ({
    id: index + 1,
    title: `Film ${index + 1}`,
}));

async function mockNextUp(page: Page, count = longOrder.length) {
    const films = Array.from(
        { length: Math.max(count, longOrder.length) },
        (_, index) => ({
            id: index + 1,
            title: `Film ${index + 1}`,
        }),
    );
    const seed = films.map(({ id, title }, index) =>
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
        await expectOrder(list, order, axis === "y" ? "Next Up" : undefined);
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

test("keeps the Arrange remove button in view when Tab moves its film to the end", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "This check uses a controlled list");
    const { moves } = await mockNextUp(page, 30);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const list = (await openArrange(page)).getByRole("list");
    const [film] = longOrder;
    const field = placeField(list, film);
    await field.fill("30");
    await field.press("Tab");
    await expect(
        placeField(list.getByRole("listitem").last(), film),
    ).toHaveValue("30");
    await expect
        .poll(() => moves)
        .toEqual([{ id: film.id, body: { list: "next_up", position: 30 } }]);
    const remove = list.getByRole("button", {
        name: `Move ${film.title} out of Next Up`,
    });
    await expect(remove).toBeFocused();
    await expectWhollyInList(list, remove, "y");
});

for (const { name, axis } of [
    { name: "the row", axis: "x" },
    { name: "Arrange", axis: "y" },
] as const) {
    test(`bounds a drag held at the trailing edge of ${name}`, async ({
        page,
    }, info) => {
        test.skip(
            target.name === "staging",
            "This check uses a controlled list",
        );
        await mockNextUp(page, 14);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const scope =
            axis === "x" ? nextUpRegion(page) : await openArrange(page);
        const list = scope.getByRole("list");
        const last = list.getByRole("listitem").last();
        await last.scrollIntoViewIfNeeded();
        const [port, source] = await Promise.all([bounds(list), bounds(last)]);
        const horizontal = axis === "x";
        const x = horizontal
            ? source.x + source.width / 3
            : source.x + source.width - 24;
        const y = source.y + source.height * (horizontal ? 0.23 : 0.5);
        const maximum = await list.evaluate(
            (element, horizontal) =>
                horizontal
                    ? element.scrollWidth - element.clientWidth
                    : element.scrollHeight - element.clientHeight,
            horizontal,
        );
        expect(maximum).toBeGreaterThan(0);
        await page.mouse.move(x, y);
        await page.mouse.down();
        try {
            await page.mouse.move(
                horizontal ? port.x + port.width - 2 : x,
                horizontal ? y : port.y + port.height - 2,
                { steps: 8 },
            );
            await expect(last).toHaveAttribute("data-dragging", "");
            const end = await list.evaluate(async (element, horizontal) => {
                for (let frame = 0; frame < 36; frame++)
                    await new Promise(requestAnimationFrame);
                return horizontal
                    ? {
                          offset: element.scrollLeft,
                          maximum: element.scrollWidth - element.clientWidth,
                      }
                    : {
                          offset: element.scrollTop,
                          maximum: element.scrollHeight - element.clientHeight,
                      };
            }, horizontal);
            expect(end.offset).toBeLessThanOrEqual(maximum + 1);
            expect(end.maximum).toBeLessThanOrEqual(maximum + 1);
        } finally {
            await page.keyboard.press("Escape");
            await page.mouse.up();
        }
    });
}

test("keeps the first Next Up poster's full focus ring inside its row", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "This check uses a controlled list");
    await page.setViewportSize({ width: 1280, height: 844 });
    await mockNextUp(page);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const row = nextUpRegion(page).getByRole("list");
    const [first] = longOrder;
    const poster = filmCard(row, first).getByRole("link", {
        name: first.title,
        exact: true,
    });
    await page.keyboard.press("Tab");
    await poster.focus();
    await expect(poster).toBeFocused();
    await expect(poster).toHaveCSS("outline-width", "2px");
    await expect(poster).toHaveCSS("outline-offset", "2px");
    const listBox = await boxOf(row);
    const linkBox = await boxOf(poster);
    expect(linkBox.x - 4).toBeGreaterThanOrEqual(listBox.x);
    expect(linkBox.y - 4).toBeGreaterThanOrEqual(listBox.y);
    expect(linkBox.x + linkBox.width + 4).toBeLessThanOrEqual(
        listBox.x + listBox.width,
    );
    expect(linkBox.y + linkBox.height + 4).toBeLessThanOrEqual(
        listBox.y + listBox.height,
    );
    await scanPage(page, info);
});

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
            await placeBadge(row, film, 1).click();
            const field = placeField(row, film);
            await enterPlace(field, position);
            await expect(
                row
                    .getByRole("listitem")
                    .nth(position - 1)
                    .getByRole("article"),
            ).toHaveAccessibleName(film.title);
            await expectWhollyInList(row, card, "x");
            await expect(placeBadge(row, film, position)).toBeFocused();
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
                if (axis === "x") await placeBadge(list, film, 1).click();
                const field = placeField(list, film);
                const focused =
                    axis === "x"
                        ? placeBadge(list, next, 1)
                        : scope.getByRole("button", { name: "Done" });
                await field.fill("14");
                if (otherControl) {
                    if (axis === "x") await placeBadge(list, next, 2).focus();
                    else await focused.focus();
                } else {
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
                    if (axis === "x")
                        await expect(placeBadge(item, film, 14)).toBeFocused();
                    else await expect(field).not.toBeFocused();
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
        const badge = placeBadge(card, film, 2);
        const actions = card.getByRole("group", {
            name: `Your actions for ${film.title}`,
        });
        await placeBadge(card, film, 1).click();
        await page.mouse.move(0, 0);
        await enterPlace(placeField(card, film), 2);
        await expect(badge).toBeFocused();
        await expect.soft(actions).toHaveCSS("opacity", "0");
        await card.hover();
        await expect(actions).toHaveCSS("opacity", "1");
        await page.mouse.move(0, 0);
        await badge.press("Tab");
        await expect(removeFromNextUp(nextUpRegion(page), film)).toBeFocused();
        await expect(actions).toHaveCSS("opacity", "1");
    });
});

function nextUpActions(row: Locator, film: Film) {
    return filmCard(row, film).getByRole("group", {
        name: `Your actions for ${film.title}`,
    });
}

function removeFromNextUp(row: Locator, film: Film) {
    return filmCard(row, film).getByRole("button", {
        name: `Move ${film.title} out of Next Up`,
        exact: true,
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
    return from[index];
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
            const badge = placeBadge(row, removed, 1);
            await page.mouse.move(0, 0);
            await badge.focus();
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

async function expectFocusRing(button: Locator) {
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS("outline-style", "solid");
    await expect(button).toHaveCSS("outline-width", "2px");
}

async function expectNoFocusRing(button: Locator) {
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS("outline-style", "none");
    await expect(button).toHaveCSS("box-shadow", "none");
}

async function expectFieldRevealsFilm(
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
    const search = region.getByRole("combobox", {
        name: "Add a film to Next Up",
    });
    const choices = page.getByRole("listbox", {
        name: "Add a film to Next Up",
    });
    const button = region.getByRole("button", {
        name: "Add a film to Next Up",
    });
    const arrange = region.getByRole("button", {
        name: "Arrange",
        exact: true,
    });
    const [port, before, heading, arrangeBefore, trigger] = await Promise.all([
        bounds(row),
        bounds(filmCard(row, longOrder[12])),
        bounds(region.getByRole("heading", { name: "Next Up" })),
        bounds(arrange),
        bounds(button),
    ]);
    expect(before.x).toBeGreaterThan(port.x + port.width);
    expect(trigger.x).toBeGreaterThanOrEqual(
        arrangeBefore.x + arrangeBefore.width,
    );
    expect(trigger.height).toBe(arrangeBefore.height);
    await expect(search).toBeHidden();
    const scrollY = await row.evaluate(() => window.scrollY);
    const activate = (control: Locator) =>
        touch ? control.tap() : control.click();
    await activate(button);
    expect(
        await page.evaluate(
            () =>
                document.activeElement?.getAttribute("role") === "combobox" &&
                document.activeElement.getAttribute("placeholder") ===
                    "Search for a film",
        ),
    ).toBe(true);

    if (touch) {
        await expect(arrange).toBeHidden();
    } else {
        await expect(arrange).toBeVisible();
        await expect(search).toHaveCSS("width", "256px");
    }
    const field = await bounds(search);
    expect(field.x).toBeGreaterThanOrEqual(heading.x + heading.width);
    expect(field.y).toBeLessThan(heading.y + heading.height);
    expect(field.y + field.height).toBeGreaterThan(heading.y);
    const size = touch ? "16px" : "14px";
    await expect(search).toHaveCSS("font-size", size);
    const save = await saveFromPage(page, film, () =>
        activate(choices.getByRole("option", { name: new RegExp(film.title) })),
    );
    expect(save.request().postDataJSON()).toMatchObject({ user_next_up: true });
    await expect(choices).toBeHidden();
    if (touch) {
        await expectNoFocusRing(button);
        await expect(search).toBeHidden();
        await expect(
            page.getByRole("tooltip", { name: "Add a film to Next Up" }),
        ).toBeHidden();
    } else {
        await expect(search).toHaveValue("");
        await expect(search).toBeFocused();
        await search.press("Escape");
        await expect(button).toBeFocused();
        // Whether a ring shows for focus moved by code is the browser's call; the app leaves it alone here.
        await expect(button).not.toHaveAttribute("data-hide-focus-ring");
    }
    await page.keyboard.press("Shift+Tab");
    await expect(button).not.toBeFocused();
    await page.keyboard.press("Tab");
    await expectFocusRing(button);
    await expect(
        page.getByRole("status", { name: "Added to Next Up." }),
    ).toBeVisible();
    await expectWhollyInList(row, filmCard(row, film), "x");
    expect(await row.evaluate(() => window.scrollY)).toBe(scrollY);
    await expect(arrange).toBeVisible();
    await page.goto("/library");
    await activate(
        page.getByRole("button", { name: "Add a film to Favorites" }),
    );
    await expect(
        page.getByRole("combobox", { name: "Add a film to Favorites" }),
    ).toHaveCSS("font-size", size);
}

test("reveals the film chosen after clicking the desktop add button and keeps the 16rem field focused", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "Uses a controlled list");
    await expectFieldRevealsFilm(page, info, false);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(
        reducedMotion === "reduce"
            ? "opens the full-width field and its list immediately under reduced motion"
            : "lays out the field at full width in its first frame and opens the list after the reveal",
        async ({ page }, info) => {
            test.skip(target.name === "staging", "Uses a controlled list");
            await page.setViewportSize({ width: 1280, height: 800 });
            await page.emulateMedia({ reducedMotion });
            await mockNextUpMembership(page, 13, longOrder[13], true);
            await signIn(page, info, target.username, target.password);
            await page.goto("/watchlist");
            const name = "Add a film to Next Up";
            const button = nextUpRegion(page).getByRole("button", { name });
            const probe = await button.evaluateHandle(() => {
                const completed = new Promise<{
                    width: number;
                    expandedOnClick: boolean;
                    expandedInFirstFrame: boolean;
                    elapsed: number;
                }>((resolve, reject) => {
                    // The click handler focuses the field before the event reaches the document.
                    document.addEventListener(
                        "click",
                        () => {
                            const input = document.activeElement;
                            if (!(input instanceof HTMLInputElement)) {
                                reject(
                                    new Error(
                                        "The click did not focus the field",
                                    ),
                                );
                                return;
                            }
                            const started = performance.now();
                            const expanded = () =>
                                input.getAttribute("aria-expanded") === "true";
                            const expandedOnClick = expanded();
                            requestAnimationFrame(() => {
                                const width =
                                    input.getBoundingClientRect().width;
                                const expandedInFirstFrame = expanded();
                                const sample = () => {
                                    const elapsed = performance.now() - started;
                                    if (expanded() || elapsed >= 1000) {
                                        resolve({
                                            width,
                                            expandedOnClick,
                                            expandedInFirstFrame,
                                            elapsed,
                                        });
                                    } else {
                                        requestAnimationFrame(sample);
                                    }
                                };
                                sample();
                            });
                        },
                        { once: true },
                    );
                });
                return { completed };
            });
            await button.click();
            const frame = await probe.evaluate(({ completed }) => completed);
            expect.soft(frame.width).toBe(256);
            expect.soft(frame.expandedOnClick).toBe(reducedMotion === "reduce");
            expect
                .soft(frame.expandedInFirstFrame)
                .toBe(reducedMotion === "reduce");
            if (reducedMotion === "no-preference") {
                expect(frame.elapsed).toBeGreaterThanOrEqual(170);
                expect(frame.elapsed).toBeLessThan(500);
            }
            await expect(page.getByRole("listbox", { name })).toBeVisible();
        },
    );
}

test.describe("film search on a touch screen", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
    });
    test.skip(
        ({ browserName }) =>
            target.name === "staging" || browserName === "firefox",
        "Uses an emulated phone",
    );
    test("closes and focuses the add button after a tap's choice, shows the toast and reveals the film", async ({
        page,
    }, info) => {
        await expectFieldRevealsFilm(page, info, true);
    });

    test("focuses the add button without a ring after typing and tapping a film, then restores the ring on a key press", async ({
        page,
    }, info) => {
        const film = longOrder[13];
        const stored = await mockNextUpMembership(page, 13, film, true);
        await page.route("**/api/movies/search?*", (route) => {
            const params = new URL(route.request().url()).searchParams;
            if (params.has("tmdb_page_start")) return route.fallback();
            return route.fulfill({
                json: createMockMoviePage(
                    params.get("query") === film.title
                        ? [
                              createMockCatalogueFilm({
                                  tmdb_id: film.id,
                                  title: film.title,
                                  user_movie_data: stored.user_movie_data,
                              }),
                          ]
                        : [],
                ),
            });
        });
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const name = "Add a film to Next Up";
        const button = nextUpRegion(page).getByRole("button", { name });
        await button.tap();
        const search = nextUpRegion(page).getByRole("combobox", { name });
        await search.pressSequentially(film.title);
        const choice = page.getByRole("listbox", { name }).getByRole("option", {
            name: new RegExp(film.title),
        });
        await expect(choice).toHaveAccessibleName(/\bOn your watchlist$/);
        await saveFromPage(page, film, () => choice.tap());
        await expectNoFocusRing(button);
        await page.keyboard.press("ArrowDown");
        await expectFocusRing(button);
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

    test("uses 16px text in the add field and the row's and Arrange's place fields", async ({
        page,
    }, info) => {
        const [film] = longOrder;
        await mockNextUp(page, 3);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const row = nextUpRegion(page).getByRole("list");
        await placeBadge(row, film, 1).tap();
        await expect(placeField(row, film)).toHaveCSS("font-size", "16px");

        await nextUpRegion(page)
            .getByRole("button", { name: "Arrange", exact: true })
            .tap();
        const dialog = page.getByRole("dialog", {
            name: "Arrange Next Up",
            exact: true,
        });
        await expect(placeField(dialog, film)).toHaveCSS("font-size", "16px");
        await dialog.getByRole("button", { name: "Done", exact: true }).tap();
        await expect(dialog).toBeHidden();

        // on a phone the open add field takes the place of the row's buttons
        const name = "Add a film to Next Up";
        await nextUpRegion(page).getByRole("button", { name }).tap();
        await expect(
            nextUpRegion(page).getByRole("combobox", { name }),
        ).toHaveCSS("font-size", "16px");
    });

    for (const [end, endEdit] of [
        ["Enter", (page: Page) => page.keyboard.press("Enter")],
        // the keypad's own button takes focus from the field without a key press or a tap on the page
        [
            "the keypad's Done",
            (page: Page) => focused(page).evaluate((field) => field.blur()),
        ],
    ] as const) {
        test(`focuses a moved film's badge without a ring when ${end} ends a tapped edit, then restores the ring on a key press`, async ({
            page,
        }, info) => {
            const [film, next, last] = longOrder;
            await mockNextUp(page, 3);
            await signIn(page, info, target.username, target.password);
            await page.goto("/watchlist");
            const row = nextUpRegion(page).getByRole("list");
            await placeBadge(row, film, 1).tap();
            await expect(placeField(row, film)).toBeFocused();
            await page.keyboard.type("2");
            await moveAndCheck(page, film, () => endEdit(page), row, [
                next,
                film,
                last,
            ]);
            const badge = placeBadge(row, film, 2);
            await expectNoFocusRing(badge);
            await page.keyboard.press("ArrowDown");
            await expectFocusRing(badge);
        });
    }

    test("keeps the ring on a moved film's badge after an edit opened from the keyboard", async ({
        page,
    }, info) => {
        const [film, next, last] = longOrder;
        await mockNextUp(page, 3);
        await signIn(page, info, target.username, target.password);
        await page.goto("/watchlist");
        const row = nextUpRegion(page).getByRole("list");
        // a tapped edit first, so its press can't be taken for the next one's
        await placeBadge(row, film, 1).tap();
        await page.keyboard.press("Escape");
        await expectNoFocusRing(placeBadge(row, film, 1));
        await page.keyboard.press("Enter");
        await expect(placeField(row, film)).toBeFocused();
        await page.keyboard.type("2");
        await moveAndCheck(
            page,
            film,
            () => page.keyboard.press("Enter"),
            row,
            [next, film, last],
        );
        await expectFocusRing(placeBadge(row, film, 2));
    });
});

test("keeps the add field's and the place fields' smaller text where the pointer can hover", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "Uses a controlled list");
    const [film] = longOrder;
    await mockNextUp(page, 3);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const name = "Add a film to Next Up";
    await nextUpRegion(page).getByRole("button", { name }).click();
    await expect(nextUpRegion(page).getByRole("combobox", { name })).toHaveCSS(
        "font-size",
        "14px",
    );
    const row = nextUpRegion(page).getByRole("list");
    await placeBadge(row, film, 1).click();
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
    await expect(previous).toHaveCSS("transition-duration", "0.25s");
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

test("draws the row's skip link under both of a narrow window's bars", async ({
    page,
}, info) => {
    test.skip(target.name === "staging", "Uses a controlled list");
    // a tablet's, whose bars stay open as the page scrolls
    await page.setViewportSize({ width: 800, height: 480 });
    await mockNextUp(page);
    await signIn(page, info, target.username, target.password);
    await page.goto("/watchlist");
    const skip = page.getByRole("link", {
        name: "Skip to the rest of your watchlist",
        exact: true,
    });
    await skip.focus();
    const middle = async (part: Locator) => {
        const { x, y, width, height } = await boxOf(part);
        return { x: x + width / 2, y: y + height / 2 };
    };

    // scrolled up until it meets the top bar
    const banner = page.getByRole("banner");
    const { y: linkMiddle } = await middle(skip);
    await page.evaluate(
        (top) => window.scrollBy({ top, behavior: "instant" }),
        linkMiddle - (await middle(banner)).y,
    );
    expect(await paintsAt(banner, await middle(skip))).toBe(true);

    // back where it started, in a window short enough for the bottom bar to meet it there, and moved across to it
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.setViewportSize({
        width: 800,
        height: Math.round(linkMiddle) + 42,
    });
    const bar = bottomBar(page);
    await skip.evaluate(
        (element, x) => {
            element.style.translate = `${x}px 0`;
        },
        (await middle(bar)).x - (await middle(skip)).x,
    );
    await expect
        .poll(async () =>
            Math.abs((await middle(skip)).y - (await middle(bar)).y),
        )
        .toBeLessThanOrEqual(1);
    expect(await paintsAt(bar, await middle(skip))).toBe(true);
});
