import { test, expect } from "./tracking-fixture";
import { color, controls, signIn, tabTo } from "./tracking-input";
import { scanPage } from "./axe";
import { ancestor, menuOpened } from "./page-geometry";
import { scrollIntoRoom } from "./phone-shell";
import { cardLayout } from "@/components/movie/cardLayout";

for (const mode of ["mouse", "keyboard", "touch"] as const) {
    test.describe(mode, () => {
        test.use({
            viewport: { width: mode === "touch" ? 390 : 1280, height: 900 },
            hasTouch: mode === "touch",
            isMobile: mode === "touch",
            timezoneId: "America/Chicago",
        });

        test("logs two viewings, updates the watchlist and preserves each review", async ({
            page,
            tracking,
        }, info) => {
            test.setTimeout(150000);
            const input = controls(page, mode);
            await signIn(
                page,
                mode,
                tracking.username,
                tracking.password,
                info,
            );
            const banner = page.getByRole("banner");
            const openMenu = banner.getByRole("button", {
                name: "Open menu",
                exact: true,
            });
            const navigate = async (name: string) => {
                if (mode === "touch") {
                    await input.activate(openMenu);
                    await input.activate(
                        page
                            .getByRole("dialog", { name: "Menu", exact: true })
                            .getByRole("link", { name, exact: true }),
                    );
                } else {
                    await input.activate(
                        banner.getByRole("link", { name, exact: true }),
                    );
                }
                if (name === "Explore") {
                    // the outgoing Watchlist can still show a link to the same film
                    await expect(
                        page.getByRole("heading", {
                            name: "Popular films",
                            level: 1,
                            exact: true,
                        }),
                    ).toBeVisible();
                }
            };
            await navigate("Explore");
            const title = page
                .getByRole("link", { name: tracking.title, exact: true })
                .first();
            await expect(title).toBeVisible();
            await scanPage(page, info);
            const actionGroup = page.getByRole("group", {
                name: `Your actions for ${tracking.title}`,
            });
            const touchTrigger = page.getByRole("button", {
                name: `Actions for ${tracking.title}`,
            });
            const touchMenu = page.getByRole("menu");
            const cardAction = async (name: string) => {
                if (mode === "touch") {
                    await input.activate(
                        touchMenu.getByRole(
                            name === "Review or log"
                                ? "menuitem"
                                : "menuitemcheckbox",
                            { name, exact: true },
                        ),
                    );
                } else {
                    if (mode === "mouse")
                        await page
                            .getByRole("img", {
                                name: tracking.title,
                                exact: true,
                            })
                            .hover();
                    await input.activate(
                        actionGroup.getByRole("button", { name, exact: true }),
                    );
                }
            };
            const card = page.getByRole("article", {
                name: tracking.title,
                exact: true,
            });
            const box = await card.boundingBox();
            const gridWidth = await ancestor(card, 2).evaluate((grid) => {
                if (!(grid instanceof HTMLElement))
                    throw new Error("Expected an HTML grid element");
                return grid.offsetWidth;
            });
            const { cardWidth } = cardLayout(gridWidth, "grid");
            expect(box?.width).toBeCloseTo(cardWidth, 1);
            expect(box?.height).toBeCloseTo(cardWidth * 1.5 + 28, 1);
            if (mode === "mouse") {
                await page
                    .getByRole("img", { name: tracking.title, exact: true })
                    .hover();
                const surface = await color(actionGroup, "popover");
                expect(surface).not.toBe("rgba(0, 0, 0, 0)");
                await expect(actionGroup).toHaveCSS(
                    "background-color",
                    surface,
                );
                for (const button of await actionGroup
                    .getByRole("button")
                    .all()) {
                    await expect(button).toHaveCSS(
                        "background-color",
                        "rgba(0, 0, 0, 0)",
                    );
                    await button.hover();
                    await expect(button).toHaveCSS(
                        "color",
                        await color(button, "tertiary"),
                    );
                }
                const tooltip = page.getByRole("tooltip", {
                    name: "Review or log",
                    exact: true,
                });
                await expect(tooltip).toBeVisible();
                const tooltipBox = await tooltip.boundingBox();
                const buttonBox = await actionGroup
                    .getByRole("button", { name: "Review or log" })
                    .boundingBox();
                expect(tooltipBox).not.toBeNull();
                expect(buttonBox).not.toBeNull();
                if (!tooltipBox || !buttonBox)
                    throw new Error(
                        "Tooltip and control must have layout boxes",
                    );
                expect(tooltipBox.y + tooltipBox.height).toBeLessThanOrEqual(
                    buttonBox.y,
                );
            }
            if (mode === "touch") {
                await input.activate(touchTrigger);
                await expect(
                    touchMenu.getByText(tracking.title, { exact: true }),
                ).toBeVisible();
                await menuOpened(touchMenu);
                for (const mark of ["Watched", "Like", "Watchlist"]) {
                    await cardAction(mark);
                    await expect(
                        touchMenu.getByRole("menuitemcheckbox", {
                            name: mark,
                            exact: true,
                        }),
                    ).toBeChecked();
                }
            } else {
                await cardAction("Watchlist");
                await expect(
                    actionGroup.getByRole("button", { name: "Watchlist" }),
                ).toHaveAttribute("aria-pressed", "true");
            }
            const fillLog = async (
                rating: number,
                review: string,
                rewatch: boolean,
            ) => {
                const dialog = page.getByRole("dialog", {
                    name: "Review or log",
                    exact: true,
                });
                await expect(dialog).toBeVisible();
                await expect(
                    dialog.getByRole("textbox", {
                        name: "Review",
                        exact: true,
                    }),
                ).toBeEnabled();
                await scanPage(page, info);
                await expect(
                    dialog.getByRole("checkbox", { name: "Rewatch" }),
                ).toBeChecked({ checked: rewatch });
                const date = await page.evaluate(() => {
                    const today = new Date();
                    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
                });
                await expect(dialog.getByLabel("Date watched")).toHaveValue(
                    date,
                );
                const stars = dialog.getByRole("radiogroup", {
                    name: "Rating",
                    exact: true,
                });
                if (mode === "keyboard") {
                    // Tab enters the radio group at its currently selected star (the first item when unrated)
                    const selected = stars.getByRole("radio", {
                        checked: true,
                    });
                    const radio = (await selected.count())
                        ? selected
                        : stars.getByRole("radio").first();
                    await tabTo(page, radio);
                    for (let step = 0; step < (rating === 7 ? 7 : 3); step++)
                        await page.keyboard.press("ArrowRight");
                } else {
                    const star = stars.getByRole("radio", {
                        name: rating === 7 ? "4 stars" : "5 stars",
                        exact: true,
                    });
                    const bounds = await star.boundingBox();
                    if (!bounds)
                        throw new Error("Rating star has no layout box");
                    const position = {
                        x: bounds.width * (rating === 7 ? 0.25 : 0.75),
                        y: bounds.height / 2,
                    };
                    if (mode === "touch") await star.tap({ position });
                    else await star.click({ position });
                }
                await expect(
                    stars.getByRole("radio", { checked: true }),
                ).toHaveAccessibleName(rating === 7 ? "3.5 stars" : "5 stars");
                await input.type(
                    dialog.getByRole("textbox", {
                        name: "Review",
                        exact: true,
                    }),
                    review,
                );
                await input.activate(
                    dialog.getByRole("button", { name: "Save", exact: true }),
                );
                await expect(dialog).toBeHidden();
            };
            await cardAction("Review or log");
            if (mode === "touch") await expect(touchMenu).toBeHidden();
            await fillLog(7, "First browser viewing", false);
            const logged = page.getByRole("status", {
                name: "Logged",
                exact: true,
            });
            await expect(
                logged.getByText("Also removed from your watchlist.", {
                    exact: true,
                }),
            ).toBeVisible();
            await expect(
                logged.getByRole("button", { name: "Undo", exact: true }),
            ).toBeVisible();
            if (mode === "touch") await expect(touchTrigger).toBeFocused();
            else
                await expect(
                    actionGroup.getByRole("button", { name: "Review or log" }),
                ).toBeFocused();
            await expect(
                card.getByRole("img", {
                    name: "Rated 3.5 out of 5 stars",
                    exact: true,
                }),
            ).toBeVisible();
            for (const mark of ["Watched", "Liked", "On your watchlist"])
                await expect(
                    card.getByRole("img", { name: mark, exact: true }),
                ).toHaveCount(0);
            const checkWatchlist = async (present: boolean) => {
                await navigate("Watchlist");
                await expect(
                    page.getByRole("heading", {
                        name: "Watchlist",
                        exact: true,
                    }),
                ).toBeVisible();
                if (present)
                    await expect(
                        page.getByRole("article", {
                            name: tracking.title,
                            exact: true,
                        }),
                    ).toBeVisible();
                else
                    await expect(
                        page.getByText("Your watchlist is empty", {
                            exact: true,
                        }),
                    ).toBeVisible();
                await scanPage(page, info);
            };
            await checkWatchlist(false);
            await navigate("Explore");
            await input.activate(title);
            const log = page.getByRole("region", {
                name: "Your log",
                exact: true,
            });
            await expect(
                log.getByText("First browser viewing", { exact: true }),
            ).toBeVisible();
            await expect(log.getByRole("listitem")).toHaveCount(1);
            await scanPage(page, info);
            const panel = page.getByRole(
                mode === "touch" ? "dialog" : "region",
                {
                    name: "Your film",
                    exact: true,
                },
            );
            const openFilmControls = async () => {
                const button = page.getByRole("button", {
                    name: /^(Your film:|Mark, rate or log$)/,
                });
                await scrollIntoRoom(
                    page,
                    button,
                    "The controls button scrolls clear of the bars",
                );
                await input.activate(button);
            };
            const closeFilmControls = () =>
                input.activate(
                    panel.getByRole("button", { name: "Close", exact: true }),
                );
            if (mode === "touch") await openFilmControls();
            await input.activate(
                panel.getByRole("button", { name: "Watchlist", exact: true }),
            );
            await expect(
                panel.getByRole("button", { name: "Watchlist", exact: true }),
            ).toHaveAttribute("aria-pressed", "true");
            if (mode === "touch") await closeFilmControls();
            await checkWatchlist(true);
            await navigate("Explore");
            await input.activate(title);
            await expect(
                page.getByRole("heading", {
                    name: tracking.title,
                    level: 1,
                    exact: true,
                }),
            ).toBeVisible();
            if (mode === "touch") await openFilmControls();
            await expect(
                panel.getByRole("button", { name: "Watchlist", exact: true }),
            ).toHaveAttribute("aria-pressed", "true");
            if (mode === "touch") {
                await closeFilmControls();
                await input.activate(openMenu);
                await input.activate(
                    page
                        .getByRole("dialog", { name: "Menu", exact: true })
                        .getByRole("button", {
                            name: "Log a film",
                            exact: true,
                        }),
                );
            } else
                await input.activate(
                    banner.getByRole("button", { name: "Log", exact: true }),
                );
            await fillLog(10, "Second browser viewing", true);
            if (mode === "touch") await expect(openMenu).toBeFocused();
            else
                await expect(
                    banner.getByRole("button", { name: "Log", exact: true }),
                ).toBeFocused();
            const rows = log.getByRole("listitem");
            await expect(rows).toHaveCount(2);
            await expect(
                rows
                    .nth(0)
                    .getByText("Second browser viewing", { exact: true }),
            ).toBeVisible();
            await expect(
                rows.nth(0).getByRole("img", {
                    name: "Rated 5 out of 5 stars",
                    exact: true,
                }),
            ).toBeVisible();
            await expect(
                rows.nth(0).getByRole("img", { name: "Rewatch", exact: true }),
            ).toBeVisible();
            await expect(
                rows.nth(1).getByText("First browser viewing", { exact: true }),
            ).toBeVisible();
            await expect(
                rows.nth(1).getByRole("img", {
                    name: "Rated 3.5 out of 5 stars",
                    exact: true,
                }),
            ).toBeVisible();
            await scanPage(page, info);
            await checkWatchlist(false);
            await navigate("Explore");
            await expect(
                page.getByRole("img", {
                    name: "Rated 5 out of 5 stars",
                    exact: true,
                }),
            ).toBeVisible();
            await page.reload();
            await expect(
                page.getByRole("img", {
                    name: "Rated 5 out of 5 stars",
                    exact: true,
                }),
            ).toBeVisible();
            await scanPage(page, info);
        });
    });
}
