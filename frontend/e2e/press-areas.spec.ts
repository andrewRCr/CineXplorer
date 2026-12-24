import type { Locator, Page } from "@playwright/test";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect } from "./fixtures";
import { boxOf, dragHandle, paintsAt } from "./page-geometry";
import { atTextSizes } from "./text-size";
import { signInForWatchlist, watchlistCard } from "./watchlist-cards-fixture";

type Point = { x: number; y: number };

// a browser rounds a press to whole pixels, so a press this far inside an edge is surely on that side of it
const inside = 1.5;

async function centerOf(element: Locator): Promise<Point> {
    const { x, y, width, height } = await boxOf(element);
    return { x: x + width / 2, y: y + height / 2 };
}

/** checks that a press just inside each side of an area around the control's center lands on the control */
async function expectPressArea(
    control: Locator,
    name: string,
    { across, down }: { across: number; down: number },
) {
    const { x, y } = await centerOf(control);
    const right = across / 2 - inside;
    const below = down / 2 - inside;
    for (const [side, point] of Object.entries({
        left: { x: x - right, y },
        right: { x: x + right, y },
        above: { x, y: y - below },
        below: { x, y: y + below },
    }))
        expect
            .soft(await paintsAt(control, point), `${name}: pressed ${side}`)
            .toBe(true);
}

async function dragByFinger(page: Page, from: Point, to: Point) {
    const session = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: Point) =>
        session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: at ? [at] : [],
        });
    const steps = 8;
    await touch("touchStart", from);
    for (let step = 1; step <= steps; step++)
        await touch("touchMove", {
            x: from.x + ((to.x - from.x) * step) / steps,
            y: from.y + ((to.y - from.y) * step) / steps,
        });
    await touch("touchEnd");
    await session.detach();
}

/** serves a ranked Next Up, and keeps each move */
async function serveNextUp(page: Page) {
    const films = ["Heat", "Ran", "Alien"].map((title, index) =>
        watchlistCard(title, index + 1, true),
    );
    const moves: { title: string; position: number }[] = [];
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const { searchParams } = new URL(route.request().url());
        return route.fulfill({
            json: createMockMoviePage(
                searchParams.get("sort") === "place" ? films : [],
            ),
        });
    });
    await page.route("**/api/user-movie-data/*/place", (route) => {
        const id = Number(
            new URL(route.request().url()).pathname.split("/").at(-2),
        );
        const { position } = route.request().postDataJSON() as {
            position: number;
        };
        const from = films.findIndex((film) => film.tmdb_id === id);
        const [film] = films.splice(from, 1);
        films.splice(position - 1, 0, film);
        moves.push({ title: film.title, position });
        return route.fulfill({ json: film.user_movie_data });
    });
    return { films, moves };
}

for (const { size, test: sized } of atTextSizes(12, 16)) {
    // a touch screen's pointer can't hover, at any width
    const test = sized.extend({ hasTouch: true });

    test(`a finger beside Arrange's remove button or drag handle still reaches it at ${size}px default text`, async ({
        page,
    }, info) => {
        const { films, moves } = await serveNextUp(page);
        await signInForWatchlist(page, info);
        await page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("button", { name: "Arrange", exact: true })
            .tap();
        const rows = page
            .getByRole("dialog", { name: "Arrange Next Up", exact: true })
            .getByRole("listitem");

        for (const width of [390, 320, 1600])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await expect(rows).toHaveCount(films.length);
                // the scan waits until the dialog has finished opening
                await scanPage(page, info);

                const [film] = films;
                const remove = rows.first().getByRole("button", {
                    name: `Move ${film.title} out of Next Up`,
                    exact: true,
                });
                const handle = dragHandle(rows.first());
                const area = { across: 40, down: 48 };
                await expectPressArea(remove, "remove", area);
                await expectPressArea(handle, "handle", area);

                const from = await centerOf(remove);
                const to = await centerOf(handle);
                expect
                    .soft(to.x - from.x, "between the centers")
                    .toBeGreaterThanOrEqual(39.9);
                const halfway = (from.x + to.x) / 2;
                expect
                    .soft(
                        await paintsAt(remove, {
                            ...from,
                            x: halfway - inside,
                        }),
                        "nearer the remove button",
                    )
                    .toBe(true);
                expect
                    .soft(
                        await paintsAt(handle, { ...to, x: halfway + inside }),
                        "nearer the handle",
                    )
                    .toBe(true);

                // a drag from the corner of the handle's area, outside what is drawn of it
                const grip = { x: to.x + 20 - inside, y: to.y + 24 - inside };
                const stride =
                    (await boxOf(rows.nth(1))).y -
                    (await boxOf(rows.first())).y;
                await dragByFinger(page, grip, { ...grip, y: grip.y + stride });
                await expect.soft
                    .poll(() => moves.at(-1), "the dragged film")
                    .toEqual({ title: film.title, position: 2 });
                await expect(
                    rows.first().getByRole("textbox", {
                        name: `Place of ${films[0].title} in Next Up`,
                        exact: true,
                    }),
                ).toHaveValue("1");
            });
    });

    test(`a finger just under "Forgot password?" follows it, and one above it reaches the field at ${size}px default text`, async ({
        page,
    }, info) => {
        for (const width of [390, 320, 1600])
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 844 });
                await page.goto("/login");
                const link = page.getByRole("link", {
                    name: "Forgot password?",
                    exact: true,
                });
                const password = page.getByLabel("Password", { exact: true });
                await expect(link).toBeVisible();
                await scanPage(page, info);

                const { x, y } = await centerOf(link);
                const field = await boxOf(password);
                const foot = field.y + field.height;
                expect
                    .soft(
                        await paintsAt(password, { x, y: foot - inside }),
                        "the field's foot",
                    )
                    .toBe(true);
                // Chromium gives a tap nearer the foot than this to whichever control it judges closest
                await page.touchscreen.tap(x, foot - 5);
                await expect.soft(password).toBeFocused();

                await page.touchscreen.tap(x, y + 24 - inside);
                await expect.soft(page).toHaveURL(/\/forgot-password$/);
            });
    });
}

for (const { size, test } of atTextSizes(16)) {
    test(`a mouse gets the larger press only where the top bar is narrow at ${size}px default text`, async ({
        page,
    }, info) => {
        await page.goto("/login");
        const link = page.getByRole("link", {
            name: "Forgot password?",
            exact: true,
        });
        for (const [width, larger] of [
            [1024, false],
            [1023, true],
        ] as const) {
            await page.setViewportSize({ width, height: 844 });
            await expect(link).toBeVisible();
            expect(
                await page.evaluate(() => matchMedia("(hover: hover)").matches),
            ).toBe(true);
            await scanPage(page, info);
            const { x, y } = await centerOf(link);
            expect
                .soft(
                    await paintsAt(link, { x, y: y + 24 - inside }),
                    `under the link at ${width}px`,
                )
                .toBe(larger);
        }
    });
}
