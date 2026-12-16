import { scanPage } from "./axe";
import { expect, test } from "./fixtures";

for (const path of ["/browse", "/browse/", "/browse/upcoming"]) {
    test(`closed advanced filters pass the accessibility scan on ${path}`, async ({
        page,
    }, info) => {
        await page.goto(path);
        const opener = page.getByRole("button", { name: "Advanced filters" });
        await expect(opener).toHaveAttribute("aria-expanded", "false");
        await scanPage(page, info);
    });
}

test("Tab moves from the filter row to the catalogue while the drawer is closed", async ({
    page,
}) => {
    await page.goto("/browse");
    const filters = page.getByRole("navigation", { name: "Film filters" });
    const sort = filters.getByRole("combobox", { name: "Sort by" });
    await sort.focus();
    await page.keyboard.press("Tab");
    const windows = page.getByRole("navigation", { name: "Release windows" });
    await expect(
        windows.getByRole("link", { name: "All films" }),
    ).toBeFocused();
});

test("Collapse returns keyboard focus to Advanced filters", async ({
    page,
}) => {
    await page.goto("/browse");
    const opener = page.getByRole("button", { name: "Advanced filters" });
    await opener.press("Enter");
    const collapse = page.getByRole("button", {
        name: "Collapse advanced filters",
    });
    await collapse.press("Enter");
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await expect(opener).toBeFocused();
});

test("a scroll-driven close releases drawer focus without refocusing the opener", async ({
    page,
}) => {
    await page.goto("/browse");
    const opener = page.getByRole("button", { name: "Advanced filters" });
    await opener.press("Enter");
    const collapse = page.getByRole("button", {
        name: "Collapse advanced filters",
    });
    await collapse.focus();
    await expect(collapse).toBeFocused();
    await page.mouse.wheel(0, 450);
    await expect(
        page.getByTestId("collapsible-sub-nav-drawer"),
    ).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("body")).toBeFocused();
});
