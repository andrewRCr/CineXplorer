import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { expect, test } from "./fixtures";
import { ancestor, boxOf } from "./page-geometry";
import { firstWholeRowItem, isWholeRowItem } from "./row-focus-geometry";
import { target } from "./target";
import { tabTo } from "./tracking-input";

test.skip(target.name !== "local", "Uses the local film and person catalogue");

const cases = [
    { row: "Cast", arrow: "Next cast", from: 1280, to: 800 },
    { row: "Cast", arrow: "Next cast", from: 1280, to: 390 },
    { row: "Known for", arrow: "Next films", from: 1024, to: 376 },
] as const;

for (const { row, arrow, from, to } of cases) {
    test(`keeps keyboard focus in view in ${row} after paging and narrowing to ${to}px`, async ({
        page,
    }, info) => {
        const film = fullMovieDetail(1);
        await serveFilmImages(page);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: from, height: 800 });
        if (row === "Cast") {
            await page.route(
                (url) =>
                    url.pathname.replace(/\/$/, "") ===
                    `/api/movies/${film.tmdb_id}`,
                (route) =>
                    route.fulfill({
                        json: { ...film, cast: film.cast?.slice(0, 14) },
                    }),
            );
            await page.goto(`/movie/${film.tmdb_id}`);
        } else {
            await page.goto("/person/1");
        }
        await expect(
            page.getByRole("heading", {
                level: 1,
                name: row === "Cast" ? film.title : "Imani Cole",
                exact: true,
            }),
        ).toBeVisible();

        const region = page.getByRole("region", { name: row, exact: true });
        const list = region.getByRole("list");
        const next = region.getByRole("button", { name: arrow, exact: true });
        const item = list.getByRole("listitem").nth(5);
        const link = item.getByRole("link").first();
        const whole = async () => {
            const [port, card] = await Promise.all([boxOf(list), boxOf(item)]);
            return (
                card.x >= port.x - 1 &&
                card.x + card.width <= port.x + port.width + 1
            );
        };
        await tabTo(page, next);
        await page.keyboard.press("Enter");
        await expect(next).toHaveCount(0);
        await expect(link).toBeFocused();
        await expect.poll(whole).toBe(true);
        const oldWidth = (await boxOf(item)).width;

        if (row === "Cast") {
            await list.evaluate((element) => {
                // deliver the resize's scroll notification before the resize observer applies the new card widths
                window.addEventListener(
                    "resize",
                    () => {
                        element.scrollLeft = element.scrollWidth;
                        element.dispatchEvent(new Event("scroll"));
                    },
                    { once: true },
                );
            });
        }
        await page.setViewportSize({ width: to, height: 800 });
        await expect
            .poll(async () => Math.abs((await boxOf(item)).width - oldWidth))
            .toBeGreaterThan(1);
        await expect(link).toBeFocused();
        await expect.poll(whole).toBe(true);
        await scanPage(page, info);
    });
}

for (const { from, to, castSize, leaveEnd } of [
    { from: 767, to: 768, castSize: 20, leaveEnd: true },
    { from: 768, to: 390, castSize: 14, leaveEnd: false },
]) {
    test(`keeps the Cast paging position when the gap changes at ${from}px to ${to}px`, async ({
        page,
    }) => {
        const film = fullMovieDetail(1);
        await serveFilmImages(page);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: from, height: 800 });
        await page.route(
            (url) =>
                url.pathname.replace(/\/$/, "") ===
                `/api/movies/${film.tmdb_id}`,
            (route) =>
                route.fulfill({
                    json: { ...film, cast: film.cast?.slice(0, castSize) },
                }),
        );
        await page.goto(`/movie/${film.tmdb_id}`);

        const region = page.getByRole("region", { name: "Cast", exact: true });
        const list = region.getByRole("list");
        const items = list.getByRole("listitem");
        const last = items.last();
        const end = async () => {
            const [port, card] = await Promise.all([boxOf(list), boxOf(last)]);
            return card.x + card.width <= port.x + port.width + 1;
        };
        await expect(items).toHaveCount(castSize);
        await expect
            .poll(async () => (await boxOf(items.first())).width)
            .toBeGreaterThan(80);
        await list.evaluate((element) =>
            element.scrollTo({ left: element.scrollWidth }),
        );
        await expect.poll(end).toBe(true);
        let firstPerson: string | null = null;
        if (leaveEnd) {
            const [first, second] = await Promise.all([
                boxOf(items.nth(0)),
                boxOf(items.nth(1)),
            ]);
            await list.evaluate(
                (element, stride) => element.scrollBy({ left: -stride }),
                second.x - first.x,
            );
            await expect.poll(end).toBe(false);
            firstPerson = await (
                await firstWholeRowItem(list)
            )
                .getByRole("link")
                .getAttribute("href");
            expect(firstPerson).toBeTruthy();
        }
        await expect(last.getByRole("link")).not.toBeFocused();

        const oldWidth = (await boxOf(last)).width;
        await page.setViewportSize({ width: to, height: 800 });
        await expect
            .poll(async () => Math.abs((await boxOf(last)).width - oldWidth))
            .toBeGreaterThan(1);
        await expect.poll(end).toBe(!leaveEnd);
        if (leaveEnd) {
            await expect
                .poll(async () =>
                    (await firstWholeRowItem(list))
                        .getByRole("link")
                        .getAttribute("href"),
                )
                .toBe(firstPerson);
            await expect(
                region.getByRole("button", { name: "Next cast", exact: true }),
            ).toBeVisible();
        }
    });
}

test("keeps a scroll away from the focused Known for film when the row widens in the same frame", async ({
    page,
}, info) => {
    await serveFilmImages(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/person/1");
    const region = page.getByRole("region", { name: "Known for", exact: true });
    const list = region.getByRole("list");
    const first = list.getByRole("listitem").first();
    const link = list.getByRole("listitem").nth(5).getByRole("link").first();
    const next = region.getByRole("button", {
        name: "Next films",
        exact: true,
    });
    await tabTo(page, next);
    await page.keyboard.press("Enter");
    await expect(next).toHaveCount(0);
    await expect(link).toBeFocused();
    await expect.poll(() => isWholeRowItem(list, first)).toBe(false);

    const originalWidth = (await boxOf(first)).width;
    await ancestor(list).evaluate(
        (wrapper, row) => {
            row.scrollLeft = 0;
            wrapper.style.width = `${wrapper.getBoundingClientRect().width + 100}px`;
        },
        await list.elementHandle(),
    );

    await expect
        .poll(async () => Math.abs((await boxOf(first)).width - originalWidth))
        .toBeGreaterThan(1);
    await expect.poll(() => isWholeRowItem(list, first)).toBe(true);
    await expect(link).toBeFocused();
    await scanPage(page, info);
});
