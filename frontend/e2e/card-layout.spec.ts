import type { Locator } from "@playwright/test";
import { test, expect } from "./fixtures";
import { moviePage } from "./catalogue";
import { scanPage } from "./axe";
import { submitLogin } from "./login";
import { target } from "./target";

test("unknown-year cards preserve metadata and rating alignment at supported widths", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Controlled card geometry uses local catalogue fixtures",
    );
    const catalogue = moviePage(1, 2, null);
    if (!catalogue.results)
        throw new Error("Card catalogue must contain its fixtures");
    catalogue.results = catalogue.results.map((film, index) => ({
        ...film,
        title: index === 0 ? "Film without a year" : "Film with a year",
        release_date: index === 0 ? null : "1981-01-01",
        vote_average: 8.2,
        user_movie_data: {
            tmdb_id: film.tmdb_id,
            user_watched: true,
            user_on_watchlist: false,
            user_liked: false,
            user_next_up: false,
            user_favorite: false,
            user_rating: 7,
            has_entries: true,
            last_logged_on: null,
        },
    }));
    await page.route("**/api/movies/browse**", (route) =>
        route.fulfill({ json: catalogue }),
    );
    await page.goto("/browse");
    const unknown = page.getByRole("article", {
        name: "Film without a year",
        exact: true,
    });
    const known = page.getByRole("article", {
        name: "Film with a year",
        exact: true,
    });
    await expect(unknown).toBeVisible();
    await expect(known).toBeVisible();
    for (const width of [194, 138]) {
        // exercise the component's width contract; the Browse columns remain fixed at 194px
        for (const card of [unknown, known])
            await card.evaluate((element, width) => {
                element.style.transition = "none";
                element.style.width = `${width}px`;
            }, width);

        const measurements = [];
        for (const [card, year] of [
            [unknown, "Year unknown"],
            [known, "1981"],
        ] as const) {
            const yearLabel = card.getByText(year, { exact: true });
            const stars = card.getByRole("img", {
                name: "Rated 3.5 out of 5 stars",
                exact: true,
            });
            await expect(yearLabel).toHaveText(year);
            await expect(
                card.getByRole("img", { name: "Watched", exact: true }),
            ).toBeVisible();
            const cardBox = await card.boundingBox();
            const yearBox = await yearLabel.boundingBox();
            const starsBox = await stars.boundingBox();
            if (!cardBox || !yearBox || !starsBox)
                throw new Error("Card, year and rating must have layout boxes");
            expect(cardBox.width).toBe(width);
            expect(cardBox.height).toBe(width * 1.5 + 128);
            expect(starsBox.y + starsBox.height).toBeLessThanOrEqual(
                cardBox.y + cardBox.height,
            );
            measurements.push({
                yearHeight: yearBox.height,
                ratingOffset: starsBox.y - cardBox.y,
            });
        }
        const [unknownLayout, knownLayout] = measurements;
        if (!unknownLayout || !knownLayout)
            throw new Error("Both card layouts must be measured");
        expect(unknownLayout.yearHeight).toBe(knownLayout.yearHeight);
        expect(unknownLayout.ratingOffset).toBeCloseTo(
            knownLayout.ratingOffset,
            1,
        );
    }
    await scanPage(page, info);
});

async function visibleBox(control: Locator) {
    await expect(control).toBeVisible();
    await expect
        .poll(() =>
            control.evaluate((element) => {
                for (
                    let node: Element | null = element;
                    node;
                    node = node.parentElement
                ) {
                    if (getComputedStyle(node).opacity === "0") return false;
                }
                return true;
            }),
        )
        .toBe(true);
    const box = await control.boundingBox();
    if (!box) throw new Error("Missing target bounds");
    return box;
}

test("keeps hovered and focused Next Up card targets separate at 138px", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Controlled card geometry uses local catalogue fixtures",
    );
    const catalogue = moviePage(1, 2, null);
    if (!catalogue.results) throw new Error("Watchlist fixtures are missing");
    const films = catalogue.results.map((film, index) => ({
        ...film,
        title: index === 0 ? "Pool film" : "Next Up film",
        user_movie_data: {
            tmdb_id: film.tmdb_id,
            user_on_watchlist: true,
            user_next_up: index === 1,
            user_watched: false,
            user_liked: false,
            user_favorite: false,
            user_rating: null,
            has_entries: false,
            last_logged_on: null,
        },
    }));
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const nextUp =
            new URL(route.request().url()).searchParams.get("next_up") ===
            "true";
        return route.fulfill({
            json: {
                ...catalogue,
                total_results: 1,
                results: films.filter(
                    (film) => film.user_movie_data.user_next_up === nextUp,
                ),
            },
        });
    });
    await page.goto("/login?next=%2Fwatchlist");
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: "Login", exact: true }).click(),
    );
    await expect(
        page.getByRole("heading", { name: "Watchlist", level: 1 }),
    ).toBeVisible();

    for (const [title, action] of [
        ["Pool film", "Add Pool film to Next Up"],
        ["Next Up film", "Move Next Up film out of Next Up"],
    ]) {
        const card = page.getByRole("article", { name: title, exact: true });
        await expect(card).toBeVisible();
        await card.evaluate((element) => {
            element.style.transition = "none";
            element.style.width = "138px";
        });
        const place = card.getByRole("textbox", {
            name: `Place of ${title} in Next Up`,
        });
        const listAction = card.getByRole("button", { name: action });
        const marks = ["Watched", "Like", "Watchlist", "Review or log"].map(
            (name) => card.getByRole("button", { name, exact: true }),
        );
        for (const interaction of ["hover", "focus"]) {
            await test.step(`${title} on ${interaction}`, async () => {
                if (interaction === "hover") {
                    await card.hover();
                } else {
                    await page.mouse.move(0, 0);
                    const poster = card.getByRole("link", {
                        name: title,
                        exact: true,
                    });
                    await poster.focus();
                    await page.keyboard.press("Tab");
                    await expect(place).toBeFocused();
                    // the card's controls show once focus reaches them, not for its number's alone
                    await page.keyboard.press("Tab");
                    await expect(listAction).toBeFocused();
                }
                const frame = await visibleBox(card);
                expect(frame.width).toBe(138);
                const boxes = await Promise.all(
                    [place, listAction, ...marks].map(visibleBox),
                );
                for (const [index, box] of boxes.entries()) {
                    expect(box.width).toBeGreaterThanOrEqual(24);
                    expect(box.height).toBeGreaterThanOrEqual(24);
                    expect(box.x).toBeGreaterThanOrEqual(frame.x);
                    expect(box.y).toBeGreaterThanOrEqual(frame.y);
                    expect(box.x + box.width).toBeLessThanOrEqual(
                        frame.x + frame.width,
                    );
                    expect(box.y + box.height).toBeLessThanOrEqual(
                        frame.y + frame.height,
                    );
                    for (const other of boxes.slice(index + 1)) {
                        const overlapX =
                            Math.min(box.x + box.width, other.x + other.width) -
                            Math.max(box.x, other.x);
                        const overlapY =
                            Math.min(
                                box.y + box.height,
                                other.y + other.height,
                            ) - Math.max(box.y, other.y);
                        expect(
                            Math.min(overlapX, overlapY),
                        ).toBeLessThanOrEqual(0);
                    }
                }
            });
        }
    }
    await scanPage(page, info);
});
