import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const filterRow = (page: Page) =>
    page.getByRole("navigation", { name: "Film filters", includeHidden: true });

// the back-to-top button follows the same scroll threshold, so its arrival means the scroll has been seen
async function scrolledPastThreshold(page: Page) {
    await expect(
        page.getByRole("button", {
            name: "Scroll to top",
            includeHidden: true,
        }),
    ).toBeVisible();
}

test("keyboard focus keeps the filter row in view while the page scrolls", async ({
    page,
}) => {
    await page.goto("/browse");
    const advanced = page.getByRole("button", { name: "Advanced filters" });
    await advanced.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(advanced).toBeFocused();

    await page.keyboard.press("PageDown");
    await scrolledPastThreshold(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(advanced).toBeFocused();
    await expect(advanced).toBeInViewport();
});

test("a mouse choice leaves the filter row free to slide away, out of reach", async ({
    page,
}) => {
    await page.goto("/browse");
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option").nth(1).click();
    await expect(page.getByRole("listbox")).toBeHidden();

    await page.mouse.move(640, 600);
    await page.mouse.wheel(0, 600);
    await scrolledPastThreshold(page);
    await expect(filterRow(page)).toHaveAttribute("aria-hidden", "true");
    await expect(filterRow(page)).toHaveAttribute("inert");
    await expect(page.locator("body")).toBeFocused();
});

test("an open list keeps the filter row in view while the page scrolls", async ({
    page,
}) => {
    await page.goto("/browse");
    await page.getByRole("combobox", { name: "Genre" }).click();
    const list = page.getByRole("listbox");
    await expect(list).toBeVisible();

    await page.mouse.move(640, 700);
    await page.mouse.wheel(0, 600);
    await scrolledPastThreshold(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(list).toBeInViewport();
});
