import type { components } from "@/types/api";
import { gate } from "../tests/helpers/web-locks";
import {
    createMockCatalogueFilm,
    createMockUserMovieData,
} from "../tests/mocks/movieData";
import { person } from "../tests/mocks/personData";
import { scanPage } from "./axe";
import { expect, test } from "./fixtures";
import { serveSession } from "./film-log-fixture";
import { target } from "./target";
import { tabTo } from "./tracking-input";

test.skip(target.name !== "local", "Uses a controlled person refresh");

const films = Array.from(
    { length: 13 },
    (_, index): components["schemas"]["PersonFilmSchema"] => ({
        ...createMockCatalogueFilm({
            title: index === 0 ? "Lead credit" : `Other credit ${index}`,
            tmdb_id: 901 + index,
            poster_path: null,
        }),
        roles: ["actor"],
        characters: ["Terry"],
        released: true,
    }),
);
const first = films[0];
if (!first) throw new Error("Expected the first credited film");
const full = {
    ...person,
    profile_path: null,
    roles: ["actor"],
    films,
    known_for: [first.tmdb_id],
} satisfies components["schemas"]["PersonDetailSchema"];

for (const { scenario, dialogOpen, outcome } of [
    {
        scenario: "Known for above a rendered match",
        dialogOpen: false,
        outcome: "rendered",
    },
    {
        scenario: "Known for above an undrawn match",
        dialogOpen: false,
        outcome: "undrawn",
    },
    {
        scenario: "Known for with the credit gone",
        dialogOpen: false,
        outcome: "gone",
    },
    { scenario: "the dialog opener", dialogOpen: true, outcome: "gone" },
    {
        scenario: "the dialog opener above an undrawn match",
        dialogOpen: true,
        outcome: "undrawn",
    },
] as const) {
    test(`places focus after a person refresh removes ${scenario}`, async ({
        page,
    }, info) => {
        if (outcome === "undrawn") {
            await page.setViewportSize({ width: 390, height: 700 });
        }
        if (dialogOpen && outcome === "undrawn") {
            await page.addInitScript(() => {
                let waiting = false;
                window.addEventListener("hold-grid-scroll", () => {
                    waiting = true;
                });
                window.addEventListener("release-grid-scroll", () => {
                    waiting = false;
                    window.dispatchEvent(new Event("scroll"));
                });
                window.addEventListener(
                    "scroll",
                    (event) => {
                        if (waiting) event.stopImmediatePropagation();
                    },
                    { capture: true },
                );
            });
        }
        if (dialogOpen) {
            await serveSession(page);
            await page.route(
                `**/api/user-movie-data/${first.tmdb_id}/entries`,
                (route) =>
                    route.fulfill({
                        json: {
                            record: createMockUserMovieData({
                                tmdb_id: first.tmdb_id,
                            }),
                            entries: [],
                        },
                    }),
            );
        }
        let mode = "full";
        const result = gate();
        const requested = gate();
        await page.route(`**/api/people/${person.id}`, async (route) => {
            if (mode === "full")
                return route.fulfill({
                    json:
                        outcome === "undrawn"
                            ? { ...full, films: [...films.slice(1), first] }
                            : full,
                });
            if (mode === "failed")
                return route.fulfill({
                    status: 429,
                    json: { detail: "Unavailable" },
                });
            requested.release();
            await result.wait;
            return dialogOpen && outcome === "gone"
                ? route.fulfill({
                      status: 404,
                      json: { detail: "Person not found" },
                  })
                : route.fulfill({
                      json: {
                          ...full,
                          films:
                              outcome === "undrawn"
                                  ? [...films.slice(2), first]
                                  : outcome === "gone"
                                    ? films.slice(1)
                                    : films.slice(0, 12),
                          known_for: [],
                      },
                  });
        });
        await page.goto(`/person/${person.id}`);
        const known = page.getByRole("region", { name: "Known for" });
        const poster = known.getByRole("link", { name: first.title });
        await expect(poster).toBeVisible();
        mode = "failed";
        await page.getByRole("link", { name: "Privacy", exact: true }).click();
        await expect(
            page.getByRole("heading", { name: /Privacy Policy/i }),
        ).toBeVisible();
        await page.clock.setFixedTime(Date.now() + 370_000);
        await page.goBack();

        try {
            const retry = page.getByRole("button", { name: "Try again" });
            await expect(retry).toBeVisible();
            await expect(poster).toBeVisible();
            mode = "complete";
            await retry.focus();
            await page.keyboard.press("Enter");
            await requested.wait;
            if (dialogOpen) {
                const log = known.getByRole("button", {
                    name: "Review or log",
                });
                await tabTo(page, log, "Shift+Tab");
                await page.keyboard.press("Enter");
                const dialog = page.getByRole("dialog", {
                    name: "Review or log",
                });
                await expect(dialog).toBeVisible();
                result.release();
                if (outcome === "gone") {
                    await expect(
                        page.getByText("Person not found", { exact: true }),
                    ).toBeVisible();
                } else {
                    await expect(known).toHaveCount(0);
                    await page.evaluate(() => {
                        window.dispatchEvent(new Event("hold-grid-scroll"));
                    });
                }
                await expect(dialog).toBeVisible();
                await page.keyboard.press("Escape");
                await expect(dialog).toHaveCount(0);
                if (outcome === "gone") {
                    await expect(
                        page.getByRole("link", { name: "Back to Results" }),
                    ).toBeFocused();
                } else {
                    // deliver the scroll after the dialog has returned focus and the page has painted
                    await page.evaluate(
                        () =>
                            new Promise<void>((resolve) => {
                                requestAnimationFrame(() =>
                                    requestAnimationFrame(() => {
                                        window.dispatchEvent(
                                            new Event("release-grid-scroll"),
                                        );
                                        resolve();
                                    }),
                                );
                            }),
                    );
                    const replacement = page
                        .getByRole("region", { name: "Films", exact: true })
                        .getByRole("link", { name: first.title, exact: true });
                    await expect(replacement).toBeFocused();
                    await expect(replacement).toBeInViewport();
                }
            } else {
                await tabTo(page, poster, "Shift+Tab");
                await expect(poster).toBeFocused();
                const replacement = page
                    .getByRole("region", { name: "Films", exact: true })
                    .getByRole("link", { name: first.title, exact: true });
                if (outcome === "undrawn")
                    await expect(replacement).toHaveCount(0);
                result.release();
                await expect(known).toHaveCount(0);
                const focus =
                    outcome === "gone"
                        ? page.getByRole("link", { name: "Back to Results" })
                        : replacement;
                await expect(focus).toBeFocused();
                await expect(focus).toBeInViewport();
            }
            await scanPage(page, info);
        } finally {
            result.release();
        }
    });
}
