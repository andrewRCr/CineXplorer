import { randomUUID } from "node:crypto";
import type { Locator, Page, TestInfo } from "@playwright/test";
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

function placeField(scope: Locator, film: Film) {
    return scope.getByRole("textbox", {
        name: `Place of ${film.title} in Next Up`,
        exact: true,
    });
}

async function expectOrder(list: Locator, order: readonly Film[]) {
    const items = list.getByRole("listitem");
    await expect(items).toHaveCount(order.length);
    for (const [index, film] of order.entries()) {
        const position = index + 1;
        await expect(
            placeField(items.nth(index), film),
            `Expected ${film.title} at place ${position}`,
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

async function addFilmsToNextUp(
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
                data: { user_next_up: true },
            },
        );
        expect(
            response.status(),
            `Create a Next Up record for ${film.title}`,
        ).toBe(201);
    }
}

async function moveAndCheck(
    page: Page,
    film: Film,
    move: () => Promise<void>,
    list: Locator,
    order: readonly Film[],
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
            await expectOrder(list, order);
        })(),
    ]);
    expect(save.ok(), `Save the new place for ${film.title}`).toBe(true);
}

test("orders Next Up by number and drag and keeps each order after reload", async ({
    page,
    browserName,
}, info) => {
    test.skip(
        target.name === "staging",
        "This journey uses local database fixtures",
    );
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
        await addFilmsToNextUp(page, info, account.username, account.password);
        await page.goto("/watchlist");
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: "Watchlist",
                exact: true,
            }),
        ).toBeVisible();
        const nextUp = page.getByRole("region", {
            name: "Next Up",
            exact: true,
        });
        const row = nextUp.getByRole("list");
        await expectOrder(row, initialOrder);
        await scanPage(page, info);

        await test.step("Number the second card first and reload", async () => {
            const field = placeField(row, second);
            await moveAndCheck(
                page,
                second,
                async () => {
                    await field.fill("1");
                    await field.press("Enter");
                },
                row,
                reversedOrder,
            );
            await page.reload();
            await expectOrder(row, reversedOrder);
        });

        await test.step("Drag the card back in the desktop row and reload", async () => {
            const poster = (film: Film) =>
                row
                    .getByRole("article", { name: film.title, exact: true })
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
            const drag = browserName === "webkit" ? dragByMouse : dragByTouch;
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
        });
    } finally {
        if (!suppliedAccount) listOrderAccount("remove", account);
    }
});
