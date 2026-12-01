import { randomUUID } from "node:crypto";
import type { Locator, Page, TestInfo } from "@playwright/test";
import type { components } from "@/types/api";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { listOrderAccount } from "./list-order-account";
import { submitLogin } from "./login";
import { target } from "./target";

const first = { id: 2000000001, title: "Library fixture one" };
const second = { id: 2000000002, title: "Library fixture two" };
const initialOrder = [first, second] as const;
const reversedOrder = [second, first] as const;
type Film = (typeof initialOrder)[number];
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
