import { scanPage } from "./axe";
import { fullMovieDetail } from "./catalogue";
import { serveFilmImages } from "./film-images";
import { expect, test } from "./fixtures";
import { revealGridPoster } from "./page-geometry";
import { target } from "./target";
import { controls } from "./tracking-input";

const film = fullMovieDetail(1);
const nextFilm = fullMovieDetail(8);
const [star] = film.cast ?? [];
const [director] = film.crew ?? [];
if (!star?.character || !director?.job)
    throw new Error("Expected a starring role and a director");

const places = [
    { name: "credit line", person: director },
    { name: "credits band", person: star, region: "Film credits" },
    { name: "cast row", person: star, region: "Cast", detail: star.character },
    {
        name: "crew row",
        person: director,
        region: "Crew",
        detail: director.job,
    },
];

test.skip(target.name !== "local", "Uses the local person catalogue");

for (const mode of ["mouse", "keyboard", "touch"] as const) {
    test.describe(mode, () => {
        const phone = mode === "touch";
        test.use({
            hasTouch: phone,
            viewport: { width: phone ? 390 : 1280, height: 800 },
        });

        for (const place of places) {
            if (phone && place.region === "Film credits") continue;

            test(`Explore opens a second film through the ${place.name}`, async ({
                page,
            }, info) => {
                const input = controls(page, mode);
                await serveFilmImages(page);
                await page.goto("/browse");
                const explorePoster = page.getByRole("link", {
                    name: film.title,
                    exact: true,
                });
                await expect(explorePoster).toBeVisible();
                await scanPage(page, info);
                await input.activate(explorePoster);
                await expect(page).toHaveURL(
                    (url) => url.pathname === `/movie/${film.tmdb_id}`,
                );
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: film.title,
                        exact: true,
                    }),
                ).toBeVisible();
                await scanPage(page, info);

                if (phone)
                    await expect(
                        page.getByRole("region", {
                            name: "Film credits",
                            exact: true,
                        }),
                    ).toHaveCount(0);
                const scope = place.region
                    ? page.getByRole("region", {
                          name: place.region,
                          exact: true,
                      })
                    : page
                          .getByRole("paragraph")
                          .filter({ hasText: /^Directed by / });
                const personLink = scope.getByRole("link", {
                    name: place.person.name,
                    exact: true,
                });
                const personPath = `/person/${place.person.id}`;
                await expect(personLink).toHaveAttribute(
                    "href",
                    new RegExp(`^${personPath}(?:\\?|$)`),
                );
                await input.activate(
                    place.detail && mode !== "keyboard"
                        ? personLink.getByText(place.detail, { exact: true })
                        : personLink,
                );
                await expect(page).toHaveURL(
                    (url) => url.pathname === personPath,
                );
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: place.person.name,
                        exact: true,
                    }),
                ).toBeVisible();
                await scanPage(page, info);

                const grid = page.getByRole("region", {
                    name: "Films",
                    exact: true,
                });
                const personPoster = grid.getByRole("link", {
                    name: nextFilm.title,
                    exact: true,
                });
                if (place.person.id === director.id) {
                    await revealGridPoster(page, grid, personPoster);
                    if (mode === "keyboard")
                        await grid
                            .getByRole("link", {
                                name: film.title,
                                exact: true,
                            })
                            .focus();
                }
                await input.activate(personPoster);
                await expect(page).toHaveURL(
                    (url) => url.pathname === `/movie/${nextFilm.tmdb_id}`,
                );
                await expect(
                    page.getByRole("heading", {
                        level: 1,
                        name: nextFilm.title,
                        exact: true,
                    }),
                ).toBeVisible();
                await scanPage(page, info);
            });
        }
    });
}
