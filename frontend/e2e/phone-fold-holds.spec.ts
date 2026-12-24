import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { signInToHome } from "./login";
import { focused, topOf } from "./page-geometry";
import {
    expectShellOpen,
    filterBar,
    foldShell,
    foldedButton,
    openExplore,
    scrollPageBy,
    topBar,
} from "./phone-shell";
import { target } from "./target";

test.skip(
    target.name !== "local",
    "The bars are checked before a merge, in the local stack",
);
test.use({ viewport: { width: 360, height: 800 } });

test("what a visitor has open keeps the bars open, and closing it leaves its button in view", async ({
    page,
}, info) => {
    test.slow();
    await signInToHome(page, info);
    await openExplore(page);
    const banner = page.getByRole("banner");
    const filters = filterBar(page);
    const advanced = filters.getByRole("button", {
        name: "Advanced filters",
        exact: true,
    });
    for (const { control, inFilters } of [
        ...["Genre", "Year", "Sort by"].map((name) => ({
            control: filters.getByRole("combobox", { name, exact: true }),
            inFilters: false,
        })),
        {
            control: filters.getByRole("combobox", { name: "Language" }),
            inFilters: true,
        },
        {
            control: filters.getByRole("button", { name: "All genres" }),
            inFilters: true,
        },
    ]) {
        if (inFilters) await advanced.click();
        await control.click();
        await expect(control).toHaveAttribute("aria-expanded", "true");
        await scrollPageBy(page, 600);
        await expectShellOpen(page);
        await page.keyboard.press("Escape");
        await expect(control).toHaveAttribute("aria-expanded", "false");
        await expect(control).toBeFocused();
        expect(await topOf(control)).toBeGreaterThanOrEqual(0);
        await scrollPageBy(page, 10);
        await expectShellOpen(page);
        await scrollPageBy(page, 10);
        await expect(foldedButton(page)).toBeFocused();
        await page.evaluate(() =>
            window.scrollTo({ top: 0, behavior: "instant" }),
        );
        await expectShellOpen(page);
        await expect(advanced).toHaveAttribute("aria-expanded", "false");
    }

    await banner.getByRole("button", { name: "Search films" }).click();
    await scrollPageBy(page, 600);
    await expectShellOpen(page);
    await banner.getByRole("button", { name: "Close search" }).click();
    await expect(
        banner.getByRole("button", { name: "Search films" }),
    ).toBeFocused();
    await foldShell(page, 20);
    await expect(foldedButton(page)).toBeFocused();
});

test("the account menu closes as the page scrolls, and its button stays in view a little longer", async ({
    page,
}, info) => {
    await signInToHome(page, info);
    await openExplore(page);
    const account = page
        .getByRole("banner")
        .getByRole("button", { name: target.username, exact: true });
    const menu = page.getByRole("menu");
    await account.click();
    await expect(menu).toBeVisible();
    await scrollPageBy(page, 5);
    await expect(menu).toBeVisible();
    await scrollPageBy(page, 300);
    await expect(menu).toBeHidden();
    await expect(account).toBeFocused();
    await expectShellOpen(page);
    await scrollPageBy(page, 10);
    await expectShellOpen(page);
    await scrollPageBy(page, 10);
    await expect(foldedButton(page)).toBeFocused();
    await scanPage(page, info);
});

test("a list closed as the page scrolls past the fold leaves focus on nothing the fold hides", async ({
    page,
}) => {
    await openExplore(page);
    const genre = filterBar(page).getByRole("combobox", {
        name: "Genre",
        exact: true,
        includeHidden: true,
    });
    await genre.click();
    await expect(genre).toHaveAttribute("aria-expanded", "true");
    // closes the list and scrolls past the fold in the same frame. the list gives focus back within the next ones
    await focused(page).evaluate(async (list) => {
        list.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
        for (let step = 0; step < 3; step += 1) {
            window.scrollBy({ top: 300, behavior: "instant" });
            await new Promise(requestAnimationFrame);
        }
    });
    await expect(genre).toHaveAttribute("aria-expanded", "false");
    await scrollPageBy(page, 100);
    await expect(foldedButton(page)).toBeVisible();
    await expect(
        topBar(page)
            .or(filterBar(page))
            .filter({ has: focused(page) }),
    ).toHaveCount(0);
});

test("suggestions left open in a wide window don't stop a phone's bars folding", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openExplore(page);
    const search = page
        .getByRole("banner")
        .getByRole("combobox", { name: "Search films" });
    await search.fill("movie");
    await expect(search).toHaveAttribute("aria-expanded", "true");
    await page.setViewportSize({ width: 360, height: 800 });
    // the window starts open as it becomes a phone's, wherever the page is by then, and folds as it scrolls on
    await expect(async () => {
        await scrollPageBy(page, 100);
        await expect(foldedButton(page)).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 5000 });
});

for (const { name, field, applied, edit, asked } of [
    { name: "year", field: 0, applied: "1980", edit: "1995", asked: "minYear" },
    { name: "rating", field: 2, applied: "6", edit: "7", asked: "minRating" },
]) {
    test(`a ${name} field keeps the bars open while a visitor types in it`, async ({
        page,
    }) => {
        await page.goto(
            "/browse?minYear=1980&maxYear=2010&minRating=6&maxRating=9",
        );
        await expect(page.getByRole("article").first()).toBeVisible();
        const advanced = filterBar(page).getByRole("button", {
            name: "Advanced filters",
            exact: true,
        });
        if ((await advanced.getAttribute("aria-expanded")) === "false")
            await advanced.click();
        const edited = filterBar(page).getByRole("spinbutton").nth(field);
        await expect(edited).toHaveValue(applied);
        await edited.click();
        // what a browser does to show the field above its keyboard
        await scrollPageBy(page, 600);
        await expectShellOpen(page);
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        await expect(edited).toBeFocused();

        await edited.fill(edit);
        await expect
            .poll(() => new URL(page.url()).searchParams.get(asked))
            .toBe(edit);
        await expect(page.getByRole("article").first()).toBeVisible();
        await expectShellOpen(page);
        await edited.blur();
        await foldShell(page);
    });
}
