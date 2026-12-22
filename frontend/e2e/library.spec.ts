import type { Page, TestInfo } from "@playwright/test";
import { scanPage } from "./axe";
import { movieDetail, moviePage } from "./catalogue";
import type { components } from "@/types/api";
import { createMockMoviePage } from "../tests/mocks/movieData";
import { test, expect } from "./fixtures";
import { submitLogin } from "./login";
import { dateSlots } from "./page-geometry";
import { target } from "./target";

const FIRST_FILM = 2000000001;
const SECOND_FILM = 2000000002;
const firstTitle = "Library fixture one";
const secondTitle = "Library fixture two";

async function signIn(page: Page, info: TestInfo, next: string) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await page
        .getByLabel("Username or Email Address", { exact: true })
        .fill(target.username);
    await scanPage(page, info);
    await page.getByLabel("Password", { exact: true }).fill(target.password);
    await submitLogin(page, info, () =>
        page.getByRole("button", { name: /^Login$/ }).click(),
    );
}

test("Last watched fits its date inside a phone-width Library card and row", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Dated Library cards use local film fixtures",
    );

    const films = moviePage(FIRST_FILM, 3).results.map((film, index) => ({
        ...film,
        poster_path: null,
        runtime: 100,
        user_movie_data: {
            tmdb_id: film.tmdb_id,
            user_watched: true,
            user_on_watchlist: false,
            user_liked: false,
            user_next_up: false,
            user_favorite: false,
            user_rating: null,
            has_entries: index === 0,
            last_logged_on: index === 0 ? "2026-11-14" : null,
        },
    }));
    await page.route("**/api/user-movie-data/movies?*", (route) => {
        const params = new URL(route.request().url()).searchParams;
        if (params.get("favorite") === "true")
            return route.fulfill({ json: createMockMoviePage([]) });
        if (params.get("watched") === "true") {
            // newest viewing first puts undated films last, the highest ID first
            const lastWatched =
                params.get("sort") === "watched" &&
                params.get("direction") !== "asc";
            return route.fulfill({
                json: createMockMoviePage(
                    lastWatched ? [films[0], films[2], films[1]] : films,
                ),
            });
        }
        return route.fallback();
    });
    await page.setViewportSize({ width: 320, height: 800 });
    // a phone's scrollbar overlays the page; the gutter kept beside a desktop scrollbar would take 15px of the window
    await page.addInitScript(() => {
        document.addEventListener("DOMContentLoaded", () => {
            const style = document.createElement("style");
            style.textContent = "html { scrollbar-gutter: auto; }";
            document.head.append(style);
        });
    });
    await signIn(page, info, "/library?sort=watched");

    const grid = page.getByRole("grid", { name: /^Films$/ });
    const cards = grid.getByRole("gridcell");
    const card = cards.filter({
        has: page.getByRole("article", { name: `Movie ${FIRST_FILM}` }),
    });
    const date = card.getByText("Nov 14, 2026", { exact: true });
    await expect(date).toBeVisible();
    await expect(date).toHaveAccessibleName("Last watched Nov 14, 2026");
    await expect(date).toHaveCSS("font-size", "12px");
    await expect(date).toHaveCSS("white-space", "nowrap");
    await expect(cards).toHaveCount(3);
    await expect(dateSlots(grid)).toHaveCount(3);
    await scanPage(page, info);

    const cardBox = await card.boundingBox();
    const dateBox = await date.boundingBox();
    if (!cardBox || !dateBox) throw new Error("Missing dated card bounds");
    expect(cardBox.width).toBe(144);
    expect(dateBox.x).toBeGreaterThanOrEqual(cardBox.x);
    expect(dateBox.x + dateBox.width).toBeLessThanOrEqual(
        cardBox.x + cardBox.width,
    );
    expect(dateBox.y).toBeGreaterThanOrEqual(cardBox.y);
    expect(dateBox.y + dateBox.height).toBeLessThanOrEqual(
        cardBox.y + cardBox.height,
    );

    const gridRows = grid.getByRole("row");
    await expect(gridRows).toHaveCount(2);
    const rows = await gridRows.all();
    for (const [index, row] of rows.entries()) {
        const rowBox = await row.boundingBox();
        if (!rowBox) throw new Error("Missing film row bounds");
        const rowBottom = rowBox.y + rowBox.height;
        for (const slot of await dateSlots(row).all()) {
            const slotBox = await slot.boundingBox();
            if (!slotBox) throw new Error("Missing date slot bounds");
            expect(slotBox.height).toBeGreaterThanOrEqual(dateBox.height);
            expect(slotBox.y).toBeGreaterThanOrEqual(rowBox.y);
            expect(slotBox.y + slotBox.height).toBeLessThanOrEqual(
                rowBottom + 1,
            );
        }
        const nextRow = rows[index + 1];
        if (!nextRow) continue;
        const nextPoster = await nextRow
            .getByRole("link")
            .first()
            .boundingBox();
        if (!nextPoster) throw new Error("Missing next row poster bounds");
        expect(nextPoster.y - rowBottom).toBeCloseTo(20, 0);
    }

    const sort = page.getByRole("combobox", { name: "Sort by" });
    // focus on the button stops clear of the bar; its list scrolls inside itself, where that room would be wrong
    await expect(sort).toHaveCSS("scroll-margin-top", "73px");
    await sort.click();
    for (const option of await page.getByRole("option").all())
        await expect(option).toHaveCSS("scroll-margin-top", "0px");
    await page.getByRole("option", { name: "Title: A–Z" }).click();
    await expect(page).toHaveURL(/\/library\?sort=title&direction=asc$/);
    await expect(cards).toHaveCount(3);
    await expect(grid.getByText(/Nov 14, 2026/)).toHaveCount(0);
    await expect(dateSlots(grid)).toHaveCount(0);
});

test("save from Explore and log from Watchlist across the Library", async ({
    page,
}, info) => {
    test.skip(
        target.name === "staging",
        "This journey changes the local development account's films",
    );
    await page.route("**/api/movies/browse?*", async (route) => {
        const response = moviePage(FIRST_FILM, 2, null);
        response.results = response.results.map((movie) => ({
            ...movie,
            title: movie.tmdb_id === FIRST_FILM ? firstTitle : secondTitle,
            release_date: "2020-01-01",
        }));
        await route.fulfill({ json: response });
    });
    await page.route(`**/api/movies/${FIRST_FILM}`, async (route) => {
        const authorization = route.request().headers().authorization;
        const response = await page.request.get(
            `/api/user-movie-data/${FIRST_FILM}`,
            {
                headers: authorization ? { authorization } : {},
            },
        );
        expect(response.status()).toBe(200);
        const record: components["schemas"]["UserMovieDataSchema"] =
            await response.json();
        await route.fulfill({
            json: {
                ...movieDetail(FIRST_FILM),
                title: firstTitle,
                release_date: "2020-01-01",
                user_movie_data: record,
            },
        });
    });
    await signIn(page, info, "/browse");
    const banner = page.getByRole("banner");
    await expect(
        banner.getByRole("button", { name: target.username, exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(new URL("/browse", target.baseURL).href);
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
        Referer: new URL("/browse", target.baseURL).href,
    };
    for (const id of [FIRST_FILM, SECOND_FILM]) {
        const response = await page.request.delete(
            `/api/user-movie-data/${id}`,
            { headers },
        );
        expect([200, 204, 404]).toContain(response.status());
    }
    const timeZone = await page.evaluate(
        () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    const watched = await page.request.patch(
        `/api/user-movie-data/${SECOND_FILM}`,
        {
            headers,
            data: {
                user_watched: true,
                user_on_watchlist: true,
                time_zone: timeZone,
            },
        },
    );
    expect([200, 201]).toContain(watched.status());
    await expect(
        page.getByRole("link", { name: firstTitle, exact: true }).first(),
    ).toBeVisible();
    const firstCard = page.getByRole("article", {
        name: firstTitle,
        exact: true,
    });
    await firstCard.getByRole("img", { name: firstTitle, exact: true }).hover();
    await firstCard
        .getByRole("button", { name: "Watchlist", exact: true })
        .click();
    await expect(
        firstCard.getByRole("button", { name: "Watchlist", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await scanPage(page, info);
    await banner.getByRole("link", { name: "Watchlist", exact: true }).click();
    await expect(page).toHaveURL(new URL("/watchlist", target.baseURL).href);
    await expect(
        page.getByRole("heading", { level: 2, name: "Later", exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: firstTitle, exact: true }).first(),
    ).toBeVisible();
    await scanPage(page, info);
    await banner.getByRole("link", { name: "Library", exact: true }).click();
    await expect(page).toHaveURL(new URL("/library", target.baseURL).href);
    await expect(
        page.getByRole("heading", { level: 2, name: "Watched", exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole("link", { name: secondTitle, exact: true }).first(),
    ).toBeVisible();
    await scanPage(page, info);
    const historyResponse = page.waitForResponse(
        (response) =>
            new URL(response.url()).pathname ===
                "/api/user-movie-data/history" &&
            response.request().method() === "GET",
        { timeout: 5000 },
    );
    await banner.getByRole("link", { name: "History", exact: true }).click();
    expect((await historyResponse).status()).toBe(200);
    await expect(page).toHaveURL(new URL("/history", target.baseURL).href);
    await expect(
        page.getByRole("region", { name: "History", exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole("status", { name: "Loading history" }),
    ).toBeHidden();
    const history = page.getByRole("region", { name: "History", exact: true });
    const watchedGroup = history
        .getByRole("group", { name: /^Marked \d+ films watched:/ })
        .first();
    if (await watchedGroup.count()) {
        await watchedGroup.getByRole("button", { name: /^Show all / }).click();
        await expect(
            watchedGroup.getByRole("article", {
                name: `Marked watched: ${secondTitle}`,
                exact: true,
            }),
        ).toBeVisible();
    } else {
        await expect(
            history.getByRole("article", {
                name: `Marked watched: ${secondTitle}`,
                exact: true,
            }),
        ).toBeVisible();
    }
    await scanPage(page, info);
    await banner.getByRole("link", { name: "Watchlist", exact: true }).click();
    await expect(page).toHaveURL(new URL("/watchlist", target.baseURL).href);
    const firstFilm = page
        .getByRole("grid", { name: "Films", exact: true })
        .getByRole("gridcell")
        .filter({
            has: page.getByRole("link", { name: firstTitle, exact: true }),
        });
    await expect(firstFilm).toHaveCount(1);
    await firstFilm.getByRole("img", { name: firstTitle, exact: true }).hover();
    await firstFilm
        .getByRole("button", { name: "Review or log", exact: true })
        .click();
    const dialog = page.getByRole("dialog", {
        name: "Review or log",
        exact: true,
    });
    await expect(dialog).toBeVisible();
    await expect(
        dialog.getByRole("switch", { name: "Watched on", exact: true }),
    ).toBeChecked();
    const today = await page.evaluate(() => {
        const date = new Date();
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    });
    await expect(
        dialog.getByLabel("Date watched", { exact: true }),
    ).toHaveValue(today);
    const rating = dialog.getByRole("radiogroup", {
        name: "Rating",
        exact: true,
    });
    const star = rating.getByRole("radio", { name: "4 stars", exact: true });
    const starBox = await star.boundingBox();
    if (!starBox) throw new Error("Missing rating bounds");
    await star.click({
        position: { x: starBox.width * 0.75, y: starBox.height / 2 },
    });
    await expect(
        rating.getByRole("radio", { checked: true }),
    ).toHaveAccessibleName("4 stars");
    const review = "Library browser viewing";
    await dialog
        .getByRole("textbox", { name: "Review", exact: true })
        .fill(review);
    await scanPage(page, info);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(
        page.getByRole("link", { name: firstTitle, exact: true }),
    ).toHaveCount(0);
    await expect(
        page.getByRole("link", { name: secondTitle, exact: true }).first(),
    ).toBeVisible();
    await banner.getByRole("link", { name: "Library", exact: true }).click();
    await page
        .getByRole("link", { name: firstTitle, exact: true })
        .first()
        .click();
    const filmLog = page.getByRole("region", { name: "Your log", exact: true });
    await expect(filmLog.getByText(review, { exact: true })).toBeVisible();
    await scanPage(page, info);
    await page
        .getByRole("link", { name: "Back to Library", exact: true })
        .click();
    await expect(
        page.getByRole("link", { name: firstTitle, exact: true }).first(),
    ).toBeVisible();
    await banner.getByRole("link", { name: "History", exact: true }).click();
    await expect(
        history.getByRole("link", { name: firstTitle, exact: true }).first(),
    ).toBeVisible();
    await expect(history.getByText(review, { exact: true })).toBeVisible();
});
