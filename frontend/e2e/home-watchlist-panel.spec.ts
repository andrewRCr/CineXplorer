import type { MovieListItem } from "@/types/movie";
import {
    createMockUserMovieData,
    mockMovieSave,
} from "../tests/mocks/movieData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import {
    id,
    baseFacts,
    wideContent,
    watchlistFilm,
    supplyWatchlist,
    serveStill,
    signIn,
    lead,
    textLines,
    expectWholeTitle,
    referenceLines,
    expectPanelPadding,
    expectTextInsidePadding,
    expectLeadStill,
    expectedPanelWidth,
    panelLayout,
} from "./home-watchlist-fixture";
import { ancestor, boxOf, textLines as textFragments } from "./page-geometry";
import { target } from "./target";
import { atTextSizes } from "./text-size";

test.skip(target.name !== "local", "Uses a controlled watchlist and still");

for (const [from, to] of [
    [1008, 1024],
    [1024, 1008],
]) {
    test(`matches a fresh panel after resizing from ${from}px to ${to}px at the same card width`, async ({
        page,
    }, info) => {
        const film = watchlistFilm("Up", false);
        await page.setViewportSize({ width: from, height: 844 });
        await supplyWatchlist(page, () => [film]);
        await serveStill(page);
        await signIn(page, info);
        const card = await expectLeadStill(page, film.title);
        const width = (await boxOf(card)).width;

        await page.setViewportSize({ width: to, height: 844 });
        await expect(card).toHaveCSS("height", to === 1024 ? "320px" : "260px");
        expect((await boxOf(card)).width).toBe(width);
        const resized = {
            ...(await panelLayout(card, film.title)),
            text: await card.innerText(),
        };

        await page.reload();
        const fresh = await expectLeadStill(page, film.title);
        expect(resized).toEqual({
            ...(await panelLayout(fresh, film.title)),
            text: await fresh.innerText(),
        });
        await scanPage(page, info);
    });
}

test.describe("the wide watchlist panel", () => {
    test.use({ viewport: { width: 1280, height: 844 }, deviceScaleFactor: 1 });

    for (const { title, wrapping } of [
        { title: "Up", wrapping: "one line" },
        {
            title: "The Lord of the Rings: The Fellowship of the Ring",
            wrapping: "multiple lines",
        },
        {
            title: "The Two Towers — A Night at the Opera",
            wrapping: "different breaks after narrowing",
        },
    ]) {
        test(`fits the width measured at 500px for a title with ${wrapping}`, async ({
            page,
        }, info) => {
            await supplyWatchlist(page, () => [watchlistFilm(title, true)]);
            await serveStill(page);
            await signIn(page, info);
            const card = await expectLeadStill(page, title);
            const heading = card.getByRole("heading", { name: title });
            const label = card.getByText("Next up", { exact: true });
            const panel = ancestor(label);
            const [full] = await referenceLines(heading, wideContent, [title]);
            const [, expectedWidth] = await expectedPanelWidth(full, label);
            const actual = (await boxOf(panel)).width;
            expect(Math.abs(actual - expectedWidth)).toBeLessThanOrEqual(1);
            if (wrapping === "one line") expect(full).toHaveLength(1);
            else expect(full.length).toBeGreaterThan(1);
            const narrowed = await textLines(heading);
            expect(narrowed.widths).toHaveLength(full.length);
            if (wrapping === "different breaks after narrowing") {
                expect(narrowed.widths).not.toEqual(full);
            }
            await expectWholeTitle(heading);
            await scanPage(page, info);
        });
    }

    test("keeps the full panel when the narrower balanced title would gain a line", async ({
        page,
    }, info) => {
        const title = "The Lord of the Rings: The Fellowship of the Ring";
        // the gain hangs on a system font's metrics, so a test style stands in for it: the title's letters widen once
        // its box is narrower than the full panel's, and the narrowed title takes another line. the reference titles
        // set their own spacing, so the style can't reach them.
        const [unspaced, narrowed] = [
            { letterSpacing: "normal" },
            { letterSpacing: "2px" },
        ];
        await page.addInitScript((id) => {
            document.addEventListener("DOMContentLoaded", () => {
                const style = document.createElement("style");
                style.textContent = `a[href^="/movie/${id}?"] :has(> h3) { container-type: inline-size }
                    @container (max-width: 451px) { a[href^="/movie/${id}?"] h3 { letter-spacing: 2px } }`;
                document.head.append(style);
            });
        }, id);
        await supplyWatchlist(page, () => [watchlistFilm(title, true)]);
        await serveStill(page);
        await signIn(page, info);
        const card = await expectLeadStill(page, title);
        const heading = card.getByRole("heading", { name: title });
        const label = card.getByText("Next up", { exact: true });
        const [full] = await referenceLines(
            heading,
            wideContent,
            [title],
            unspaced,
        );
        const [contentWidth] = await expectedPanelWidth(full, label);
        expect(contentWidth).toBeLessThan(wideContent);
        const [gained] = await referenceLines(
            heading,
            contentWidth,
            [title],
            narrowed,
        );
        expect(gained.length).toBeGreaterThan(full.length);
        await expect(ancestor(label)).toHaveCSS("width", "500px");
        await expect(heading).toHaveCSS("letter-spacing", "normal");
        expect((await textLines(heading)).widths).toEqual(full);
        await expectWholeTitle(heading);
        await scanPage(page, info);
    });

    for (const direction of ["short to long", "long to short"]) {
        test(`matches a fresh panel when the mounted card changes from ${direction}`, async ({
            page,
        }, info) => {
            const short = watchlistFilm("Up", false);
            const long = watchlistFilm(
                "The Two Towers — A Night at the Opera",
                false,
                id + 1,
            );
            const [first, second] =
                direction === "short to long" ? [short, long] : [long, short];
            const inRow = watchlistFilm("In the row", false, id + 2);
            let films = [first, second, inRow];
            await supplyWatchlist(page, () => films);
            await serveStill(page);
            await page.route(
                `**/api/user-movie-data/${inRow.tmdb_id}`,
                async (route) => {
                    if (route.request().method() !== "PATCH")
                        return route.fallback();
                    expect(route.request().postDataJSON()).toMatchObject({
                        user_on_watchlist: false,
                    });
                    // the lead film has left too, as from another tab
                    films = [second];
                    const record = createMockUserMovieData({
                        ...inRow.user_movie_data,
                        user_on_watchlist: false,
                    });
                    await route.fulfill({
                        json: mockMovieSave(record, inRow.user_movie_data),
                    });
                },
            );
            await signIn(page, info);
            const card = await expectLeadStill(page, first.title);
            const original = await card.elementHandle();
            const poster = page
                .getByRole("region", { name: "Your watchlist" })
                .getByRole("article", { name: inRow.title });
            await poster.hover();
            await poster
                .getByRole("button", { name: "Watchlist", pressed: true })
                .click();

            const updated = await expectLeadStill(page, second.title);
            expect(
                await updated.evaluate(
                    (element, original) => element === original,
                    original,
                ),
            ).toBe(true);
            const updatedLayout = await panelLayout(updated, second.title);

            await page.reload();
            const fresh = await expectLeadStill(page, second.title);
            expect(await panelLayout(fresh, second.title)).toEqual(
                updatedLayout,
            );
            await scanPage(page, info);
        });
    }

    test("shows only whole genres that fit and omits an empty facts line", async ({
        page,
    }, info) => {
        let film = {
            ...watchlistFilm("A Winter Sea", true),
            genre_ids: [10752, 878, 18],
        };
        await supplyWatchlist(page, () => [film]);
        await serveStill(page);
        await signIn(page, info);
        let card = await expectLeadStill(page, film.title);
        const facts = card.getByText(`${baseFacts} · War`, { exact: true });
        const panel = ancestor(card.getByText("Next up", { exact: true }));
        await expect(facts).toBeVisible();
        await expectTextInsidePadding(facts, panel);
        await expect(card).not.toContainText(/Science Fiction|Drama/);
        await expect(card).toHaveAccessibleName(
            `Next up ${film.title} ${baseFacts} · War`,
        );
        await scanPage(page, info);

        film = {
            ...watchlistFilm("Up", true),
            release_date: null,
            runtime: null,
            genre_ids: [878, 10752],
        };
        await page.reload();
        card = await expectLeadStill(page, film.title);
        await expect(card).toHaveText("Next upUp");
        await expect(card).toHaveAccessibleName("Next up Up");
        const heading = card.getByRole("heading", { name: "Up" });
        const emptyFactsPanel = ancestor(heading);
        const [titleBox, panelBox, padding] = await Promise.all([
            boxOf(heading),
            boxOf(emptyFactsPanel),
            emptyFactsPanel.evaluate((element) =>
                parseFloat(getComputedStyle(element).paddingBottom),
            ),
        ]);
        const titleBottom = titleBox.y + titleBox.height;
        const contentBottom = panelBox.y + panelBox.height - padding;
        expect(Math.abs(titleBottom - contentBottom)).toBeLessThanOrEqual(1);
        await scanPage(page, info);
    });
});

for (const { width, density, limit } of [
    { width: 1280, density: 1, limit: 5 },
    { width: 390, density: 3, limit: 6 },
]) {
    test.describe(`long watchlist titles at ${width}px`, () => {
        test.use({
            viewport: { width, height: 844 },
            deviceScaleFactor: density,
        });

        test("cuts a title past its limit at its end and preserves the label and facts", async ({
            page,
        }, info) => {
            const word = "Commonwealth";
            let film: MovieListItem = {
                ...watchlistFilm(word, true),
                genre_ids: [],
            };
            await supplyWatchlist(page, () => [film]);
            await serveStill(page);
            await signIn(page, info);
            const initialCard = await expectLeadStill(page, word);
            const referenceWidth =
                width === 1280
                    ? wideContent
                    : (await boxOf(initialCard)).width - 32;
            const titles = Array.from({ length: 24 }, (_, index) =>
                Array(index + 1)
                    .fill(word)
                    .join(" "),
            );
            const reference = await referenceLines(
                initialCard.getByRole("heading", { name: word }),
                referenceWidth,
                titles,
            );
            const firstTooLong = reference.findIndex(
                (lines) => lines.length > limit,
            );
            expect(firstTooLong).toBeGreaterThan(0);
            expect(reference[firstTooLong - 1]).toHaveLength(limit);
            expect(reference[firstTooLong]).toHaveLength(limit + 1);

            for (const [index, clipped] of [
                [firstTooLong - 1, false],
                [firstTooLong, true],
            ] as const) {
                film = { ...film, title: titles[index] };
                await page.reload();
                const card = await expectLeadStill(page, film.title);
                const label = card.getByText("Next up", { exact: true });
                const panel = ancestor(label);
                const heading = card.getByRole("heading", { name: film.title });
                const facts = card.getByText(baseFacts, { exact: true });
                await expectPanelPadding(
                    panel,
                    width === 390 ? 12 : 16,
                    width === 390 ? 16 : 24,
                );
                await expectTextInsidePadding(label, panel);
                await expectTextInsidePadding(facts, panel);
                const lines = await textLines(heading);
                expect(lines.shown).toEqual([
                    ...Array.from({ length: limit }, () => true),
                    ...(clipped ? [false] : []),
                ]);
                expect(lines.belowBox).toEqual(
                    lines.shown.map((shown) => !shown),
                );
                if (clipped) expect(lines.overflow).toMatch(/^(hidden|clip)$/);
                await expect(card).toHaveAccessibleName(
                    `Next up ${film.title} ${baseFacts}`,
                );
                await scanPage(page, info);
            }

            if (width === 1280) {
                film = { ...film, release_date: null, runtime: null };
                await page.reload();
                const card = await expectLeadStill(page, film.title);
                const heading = card.getByRole("heading", { name: film.title });
                await expectWholeTitle(heading);
                expect((await textLines(heading)).widths).toHaveLength(
                    limit + 1,
                );
                await expect(card).toHaveAccessibleName(
                    `Next up ${film.title}`,
                );
                await scanPage(page, info);
            }
        });
    });
}

for (const { size, test } of atTextSizes(12, 16, 20, 24)) {
    test(`the large card grows with its title at ${size}px default text`, async ({
        page,
    }, info) => {
        const title =
            "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb";
        await supplyWatchlist(page, () => [watchlistFilm(title, true)]);
        await serveStill(page);
        await signIn(page, info);
        const card = lead(page, title);
        const heading = card.getByRole("heading", { name: title });

        // each layout's window, card height and line spacing at 16px text, and its title's size there
        for (const { width, height, spacing, letters } of [
            { width: 390, height: 260, spacing: 28, letters: 24 },
            { width: 1920, height: 320, spacing: 38, letters: 30 },
        ]) {
            await test.step(`${width}px wide`, async () => {
                await page.setViewportSize({ width, height: 1080 });
                await page.reload();
                await expect(card).toHaveCSS(
                    "height",
                    `${Math.max(height, (height / 16) * size)}px`,
                );
                await scanPage(page, info);
                const lines = await textFragments(heading);
                if (size === 16) expect(lines).toHaveLength(3);
                await expectWholeTitle(heading);
                for (const [index, line] of lines.slice(1).entries())
                    expect(
                        (line.top - lines[index].top) /
                            parseFloat(line.fontSize),
                    ).toBeCloseTo(spacing / letters, 1);
            });
        }
    });
}

const wideSpacing =
    "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";

for (const { size, test } of atTextSizes(16)) {
    test(`the large card cuts a title only at its line limit with wide text spacing at ${size}px default text`, async ({
        page,
    }, info) => {
        // each title is opened afresh in each window
        test.setTimeout(150000);
        let film = watchlistFilm("Up", true);
        await supplyWatchlist(page, () => [film]);
        await serveStill(page);
        await signIn(page, info);
        const words = (count: number) =>
            Array(count).fill("Commonwealth").join(" ");
        for (const { width, limit } of [
            { width: 320, limit: 6 },
            { width: 390, limit: 6 },
            { width: 1280, limit: 5 },
        ])
            for (const { title, cut } of [
                {
                    title: "The Assassination of Jesse James by the Coward Robert Ford",
                },
                {
                    title: "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb",
                },
                // one word to a line, up to the limit and past it
                { title: words(limit) },
                { title: words(2 * limit), cut: true },
            ])
                await test.step(`${title}, ${width}px wide`, async () => {
                    film = { ...watchlistFilm(title, true), genre_ids: [] };
                    await page.setViewportSize({ width, height: 844 });
                    await page.goto("/");
                    const card = await expectLeadStill(page, title);
                    await page.addStyleTag({
                        content: wideSpacing,
                    });
                    const heading = card.getByRole("heading", { name: title });
                    await expect(async () => {
                        const { shown } = await textLines(heading);
                        if (cut) {
                            expect(shown.length).toBeGreaterThan(limit);
                            expect(shown.slice(0, limit + 1)).toEqual([
                                ...Array<boolean>(limit).fill(true),
                                false,
                            ]);
                        } else {
                            expect(shown.length).toBeLessThanOrEqual(limit);
                            expect(shown.every(Boolean)).toBe(true);
                        }
                    }).toPass({ timeout: 5000 });
                    // nothing in the panel passes the card's own edges
                    const outer = await boxOf(card);
                    for (const text of ["Next up", baseFacts]) {
                        const box = await boxOf(
                            card.getByText(text, { exact: true }),
                        );
                        expect.soft(box.y).toBeGreaterThanOrEqual(outer.y);
                        expect
                            .soft(box.y + box.height)
                            .toBeLessThanOrEqual(outer.y + outer.height);
                    }
                    await scanPage(page, info);
                });
    });
}

for (const width of [320, 1280]) {
    test(`fits the large card's facts again when wide text spacing is turned on at ${width}px`, async ({
        page,
    }, info) => {
        await page.setViewportSize({ width, height: 844 });
        const film = {
            ...watchlistFilm("Up", true),
            // the wide panel is only as wide as its text, so there the facts have to widen it
            genre_ids: width === 320 ? [878, 10752] : [],
        };
        await supplyWatchlist(page, () => [film]);
        await serveStill(page);
        await signIn(page, info);
        const card = await expectLeadStill(page, film.title);
        const facts = card.getByText(/^2024 · 120 min/);
        await expect(facts).toHaveText(
            width === 320 ? `${baseFacts} · Science Fiction` : baseFacts,
        );
        await page.addStyleTag({ content: wideSpacing });
        await expect(async () => {
            const box = await boxOf(ancestor(facts));
            const [line] = await textFragments(facts);
            expect(line.right).toBeLessThanOrEqual(box.x + box.width);
        }).toPass({ timeout: 5000 });
        await expect(facts).toHaveText(baseFacts);
        await scanPage(page, info);
    });
}
