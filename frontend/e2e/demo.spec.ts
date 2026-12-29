import type { Page } from "@playwright/test";
import { scanPage } from "./axe";
import { movieDetail } from "./catalogue";
import { filmControls } from "./film-ready";
import { expect, test } from "./fixtures";
import { pageLink } from "./phone-shell";
import { target } from "./target";
import { controls, tabTo } from "./tracking-input";

test.skip(target.name === "staging", "Would leave demos on a shared site");

/** for what shows only once a page has loaded, which a busy machine can take a while over */
const expectLoaded = expect.configure({ timeout: 15000 });

const lead = { id: 335984, title: "Blade Runner 2049" };
const second = { id: 666277, title: "Past Lives" };
const films = [lead, second];

/** serve the details of these films, with what the server has saved for whoever asks */
async function serveDetails(page: Page) {
    await page.context().route(/\/api\/movies\/\d+$/, async (route) => {
        const request = route.request();
        const id = Number(new URL(request.url()).pathname.split("/").pop());
        const film = films.find((film) => film.id === id);
        if (!film) return route.fallback();
        const authorization = await request.headerValue("authorization");
        const saved = authorization
            ? await page.request.get(
                  `${target.baseURL}/api/user-movie-data/${id}`,
                  {
                      headers: { authorization },
                  },
              )
            : undefined;
        return route.fulfill({
            json: {
                ...movieDetail(id),
                title: film.title,
                user_movie_data: saved?.ok()
                    ? ((await saved.json()) as unknown)
                    : null,
            },
        });
    });
}

const tryTheDemo = (page: Page) =>
    page.getByRole("button", { name: "Try the demo", exact: true });
const greeting = (page: Page) =>
    page.getByRole("heading", { name: "Welcome to the demo", level: 1 });
const nextUp = (page: Page) =>
    page.getByRole("region", { name: "Next Up", exact: true });

for (const { mode, width } of [
    { mode: "touch", width: 390 },
    { mode: "keyboard", width: 1280 },
] as const) {
    test.describe(`by ${mode} at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            hasTouch: mode === "touch",
            isMobile: mode === "touch",
        });

        test("a visitor starts a demo on Home and makes it their own", async ({
            page,
        }, info) => {
            test.setTimeout(120000);
            const input = controls(page, mode);
            await serveDetails(page);
            await page.goto("/");
            await expectLoaded(tryTheDemo(page)).toBeVisible();
            await scanPage(page, info);

            await input.activate(tryTheDemo(page));
            await expectLoaded(greeting(page)).toBeFocused();
            await expect(
                page.getByText(/It's all yours until (\w+day|later today)\.$/),
            ).toBeVisible();
            const watchlist = page.getByRole("region", {
                name: "Your watchlist",
                exact: true,
            });
            // after its heading's own link. a film with no still leads as the first poster, with no "Next up" on it
            await expect(
                watchlist.getByRole("link").nth(1),
            ).toHaveAccessibleName(new RegExp(lead.title));
            await scanPage(page, info);

            await test.step("rates a film", async () => {
                await input.activate(
                    watchlist.getByRole("link", { name: lead.title }).first(),
                );
                await expect(filmControls(page)).toBeVisible();
                if (mode === "touch") await filmControls(page).tap();
                const like = page.getByRole("button", {
                    name: "Like",
                    exact: true,
                });
                const stars = page.getByRole("radiogroup", {
                    name: "Your rating",
                    exact: true,
                });
                await expect(like).toBeVisible();
                await scanPage(page, info);
                const saved = page.waitForResponse(
                    (answer) =>
                        answer.request().method() === "PATCH" &&
                        answer
                            .url()
                            .endsWith(`/api/user-movie-data/${lead.id}`),
                );
                if (mode === "touch") {
                    const star = stars.getByRole("radio").nth(3);
                    const box = await star.boundingBox();
                    if (!box) throw new Error("The stars have no box");
                    await star.tap({
                        position: { x: box.width * 0.75, y: box.height / 2 },
                    });
                } else {
                    await tabTo(page, stars.getByRole("radio").first());
                    for (let half = 0; half < 8; half++)
                        await page.keyboard.press("ArrowRight");
                }
                expect((await saved).status()).toBe(200);
                await expect(
                    stars.getByRole("radio", { checked: true }),
                ).toHaveAccessibleName("4 stars");
                if (mode === "touch") await page.keyboard.press("Escape");
            });

            await test.step("moves a film in Next Up", async () => {
                await input.activate(pageLink(page, "Watchlist"));
                const place = nextUp(page).getByRole("button", {
                    name: `Place of In the Mood for Love in Next Up: 3`,
                    exact: true,
                });
                // the rated film is watched now, so it has left the watchlist
                await expect(place).toBeVisible();
                await scanPage(page, info);
                await input.activate(place);
                const field = nextUp(page).getByRole("textbox", {
                    name: "Place of In the Mood for Love in Next Up",
                    exact: true,
                });
                await field.fill("1");
                await field.press("Enter");
                await expect(
                    nextUp(page).getByRole("button", {
                        name: "Place of In the Mood for Love in Next Up: 1",
                        exact: true,
                    }),
                ).toBeVisible();
            });

            await test.step("opens a film in a second tab, signed in", async () => {
                const tab = await page.context().newPage();
                await tab.goto(`/movie/${lead.id}`);
                if (mode === "touch")
                    await expect(filmControls(tab)).toHaveAccessibleName(
                        /^Your film: .*rated 4 stars/,
                    );
                else
                    await expect(
                        filmControls(tab).getByRole("radio", { checked: true }),
                    ).toHaveAccessibleName("4 stars");
                await tab.close();
            });

            await test.step("finds both changes after a reload", async () => {
                await page.reload();
                await expect(
                    nextUp(page).getByRole("button", {
                        name: "Place of In the Mood for Love in Next Up: 1",
                        exact: true,
                    }),
                ).toBeVisible();
                await expect(
                    page.getByRole("article", {
                        name: lead.title,
                        exact: true,
                    }),
                ).toHaveCount(0);
                await input.activate(pageLink(page, "Library"));
                await expect(
                    page
                        .getByRole("article", {
                            name: lead.title,
                            exact: true,
                        })
                        .first(),
                ).toBeVisible();
                await scanPage(page, info);
            });
        });

        test("a refused start says so and leaves focus on its button", async ({
            page,
        }, info) => {
            await page.route("**/api/demo/", (route) =>
                route.fulfill({ status: 429, json: { detail: "Busy" } }),
            );
            await page.goto("/");
            const input = controls(page, mode);
            const main = page.getByRole("main");
            const line = main.getByText("The demo needs no sign-up.");
            await expect(line).toBeVisible();
            // the hero is measured once its fonts are drawn
            await page.evaluate(() =>
                document.fonts.ready.then(() => undefined),
            );
            const place = await line.boundingBox();
            await input.activate(tryTheDemo(page));

            const refusal = main.getByText(
                "The demo is busy. Try again later.",
            );
            await expect(refusal).toBeVisible();
            await expect(tryTheDemo(page)).toBeFocused();
            await expect(line).toHaveCount(0);
            const after = await refusal.boundingBox();
            expect(after?.y).toBeCloseTo(place?.y ?? 0, 0);
            await scanPage(page, info);
        });
    });
}
