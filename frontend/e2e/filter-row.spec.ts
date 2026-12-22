import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const filterRow = (page: Page) =>
    page.getByRole("navigation", { name: "Film filters", includeHidden: true });

const control = (page: Page, role: "button" | "combobox", name: string) =>
    page.getByRole(role, { name, exact: true, includeHidden: true });

// the back-to-top button follows the same scroll threshold, so its arrival means the scroll has been seen
async function scrolledPastThreshold(page: Page) {
    await expect(control(page, "button", "Scroll to top")).toBeVisible();
}

// a scroll has settled once two readings of the position agree
async function scrollSettled(page: Page) {
    let last = -1;
    await expect
        .poll(async () => {
            const now = await page.evaluate(() => window.scrollY);
            const settled = now === last;
            last = now;
            return settled;
        })
        .toBe(true);
}

async function wheelDown(page: Page, distance = 600) {
    await page.mouse.move(640, 700);
    await page.mouse.wheel(0, distance);
    await scrolledPastThreshold(page);
    await scrollSettled(page);
}

// the page's own scroll handling runs in animation frames, so let two pass before reading what it did
async function framesPassed(page: Page) {
    await page.evaluate(
        () =>
            new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
    );
}

async function tabToAdvancedFilters(page: Page) {
    const advanced = control(page, "button", "Advanced filters");
    await control(page, "combobox", "Year").focus();
    await page.keyboard.press("Tab");
    await expect(advanced).toBeFocused();
    return advanced;
}

// a choice lands with the address it writes, which also returns the page to the top
async function chooseWithMouse(page: Page, name: string) {
    const select = control(page, "combobox", name);
    await select.click();
    const option = page.getByRole("option").nth(1);
    const label = await option.innerText();
    await option.click();
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(select).toContainText(label);
}

test.beforeEach(async ({ page }) => {
    await page.goto("/browse");
    await expect(control(page, "button", "Advanced filters")).toBeVisible();
});

test("keyboard focus keeps the filter row in view while the page scrolls", async ({
    page,
}) => {
    const advanced = await tabToAdvancedFilters(page);

    await page.keyboard.press("PageDown");
    await scrolledPastThreshold(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(advanced).toBeFocused();
    await expect(advanced).toBeInViewport();
});

test("a mouse choice leaves the filter row free to slide away, out of reach", async ({
    page,
}) => {
    await chooseWithMouse(page, "Sort by");

    await wheelDown(page);
    await expect(filterRow(page)).toHaveAttribute("aria-hidden", "true");
    await expect(filterRow(page)).toHaveAttribute("inert");
    await expect(control(page, "combobox", "Sort by")).not.toBeFocused();
});

test("a scroll up of 15 px brings the slid-away row back, however far the page went down first", async ({
    page,
}) => {
    // instant steps, so each is one scroll of exactly that distance
    const scrollBy = (top: number) =>
        page.evaluate(
            (top) => window.scrollBy({ top, behavior: "instant" }),
            top,
        );
    await scrollBy(300);
    await scrolledPastThreshold(page);
    await expect(filterRow(page)).toHaveAttribute("aria-hidden", "true");
    await scrollBy(14);
    await framesPassed(page);
    await scrollBy(-15);
    await framesPassed(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
});

test("an open list keeps the filter row in view while the page scrolls", async ({
    page,
}) => {
    await control(page, "combobox", "Genre").click();
    const list = page.getByRole("listbox");
    await expect(list).toBeVisible();

    await wheelDown(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(list).toBeInViewport();
});

test("a list left open by a cancelled press keeps the filter row in view, and its choices work", async ({
    page,
}) => {
    const year = control(page, "combobox", "Year");
    await year.click();
    const list = page.getByRole("listbox");
    await expect(list).toBeFocused();
    // pressing the trigger again and releasing away from it leaves the list open with focus on the trigger
    await year.hover();
    await page.mouse.down();
    await page.mouse.move(640, 700, { steps: 6 });
    await page.mouse.up();
    await expect(year).toBeFocused();
    await expect(year).toHaveAttribute("aria-expanded", "true");

    await wheelDown(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    const option = list.getByRole("option").nth(1);
    const label = await option.innerText();
    await option.click();
    await expect(year).toContainText(label);
});

test("a list opened as a scroll down crosses the threshold stays in reach, and its choices work", async ({
    page,
}) => {
    const year = control(page, "combobox", "Year");
    await page.evaluate(() =>
        window.scrollTo({ top: 190, behavior: "instant" }),
    );
    await scrollSettled(page);
    // the list opens just after the scroll is reported, before the page has handled it
    await year.evaluate((trigger: HTMLElement) =>
        window.addEventListener("scroll", () => trigger.click(), {
            once: true,
        }),
    );
    await page.evaluate(() =>
        window.scrollBy({ top: 40, behavior: "instant" }),
    );
    await scrolledPastThreshold(page);
    await expect(year).toHaveAttribute("aria-expanded", "true");
    await framesPassed(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    const option = page.getByRole("listbox").getByRole("option").nth(1);
    const label = await option.innerText();
    await option.click();
    await expect(year).toContainText(label);
});

test("a keyboard change after a mouse choice keeps the filter row in view", async ({
    page,
}) => {
    await chooseWithMouse(page, "Sort by");
    const sort = control(page, "combobox", "Sort by");
    const chosen = await sort.innerText();
    await page.keyboard.press("ArrowRight");
    await expect(sort).not.toHaveText(chosen);

    await page.keyboard.press("PageDown");
    await scrolledPastThreshold(page);
    await scrollSettled(page);
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(sort).toBeFocused();
});

test("a scroll closes the advanced filters while keyboard focus keeps the filter row in view", async ({
    page,
}) => {
    const advanced = await tabToAdvancedFilters(page);
    await page.keyboard.press("Enter");
    await expect(advanced).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("PageDown");
    await scrolledPastThreshold(page);
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(advanced).toBeFocused();
});

test("advanced filters opened after a scroll stay open while focus moves into them", async ({
    page,
}) => {
    const advanced = await tabToAdvancedFilters(page);
    await page.keyboard.press("PageDown");
    await scrolledPastThreshold(page);
    await scrollSettled(page);
    await page.keyboard.press("Enter");
    await expect(advanced).toHaveAttribute("aria-expanded", "true");

    const collapse = control(page, "button", "Collapse advanced filters");
    await collapse.focus();
    await expect(collapse).toBeFocused();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
});

const nudgesUp = {
    "a 5 px wheel up": async (page: Page) => {
        await page.mouse.move(640, 700);
        await page.mouse.wheel(0, -5);
    },
    "Arrow Up": (page: Page) => page.keyboard.press("ArrowUp"),
};

for (const [nudge, scrollUp] of Object.entries(nudgesUp)) {
    test(`${nudge} inside advanced filters opened after a scroll keeps them open, with focus`, async ({
        page,
    }) => {
        const advanced = await tabToAdvancedFilters(page);
        await page.keyboard.press("PageDown");
        await scrolledPastThreshold(page);
        await scrollSettled(page);
        await page.keyboard.press("Enter");
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        const collapse = control(page, "button", "Collapse advanced filters");
        await collapse.focus();

        const before = await page.evaluate(() => window.scrollY);
        await scrollUp(page);
        await expect
            .poll(() => page.evaluate(() => window.scrollY))
            .toBeLessThan(before);
        await scrollSettled(page);
        await framesPassed(page);
        await expect(advanced).toHaveAttribute("aria-expanded", "true");
        await expect(filterRow(page)).not.toHaveAttribute(
            "aria-hidden",
            "true",
        );
        await expect(collapse).toBeFocused();
    });
}

test("a scroll down straight after Back to top closes the advanced filters", async ({
    page,
}) => {
    const advanced = await tabToAdvancedFilters(page);
    await wheelDown(page, 300);
    await page.keyboard.press("Enter");
    await expect(advanced).toHaveAttribute("aria-expanded", "true");

    await control(page, "button", "Scroll to top").click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await wheelDown(page, 300);
    await framesPassed(page);
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
});

test("a click in the filter row after a scroll opens its list without the row sliding away", async ({
    page,
}) => {
    await tabToAdvancedFilters(page);
    await wheelDown(page);

    const year = control(page, "combobox", "Year");
    await year.click();
    await expect(year).toHaveAttribute("aria-expanded", "true");
    await expect(filterRow(page)).not.toHaveAttribute("aria-hidden", "true");
    await expect(page.getByRole("listbox")).toBeInViewport();
});

test("the filter row slides away again once Clear filters is gone", async ({
    page,
}) => {
    await chooseWithMouse(page, "Genre");
    const clear = control(page, "button", "Clear filters");
    await control(page, "button", "Advanced filters").focus();
    await page.keyboard.press("Tab");
    await expect(clear).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(clear).toHaveCount(0);

    await wheelDown(page);
    await expect(filterRow(page)).toHaveAttribute("aria-hidden", "true");
});

const jumpTo = (page: Page, top: number) =>
    page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), top);

const pageEnd = (page: Page) =>
    page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
    );

test("closing the advanced filters at the end of a list leaves the filter row away", async ({
    page,
}) => {
    // reach the end of the whole list, its second page included
    await expect(async () => {
        await jumpTo(page, await pageEnd(page));
        await expect(
            page.getByRole("link", { name: "Movie 78", exact: true }).first(),
        ).toBeInViewport({ timeout: 250 });
    }).toPass();
    await jumpTo(page, (await pageEnd(page)) - 100);
    await expect(filterRow(page)).not.toHaveAttribute("inert");
    const advanced = control(page, "button", "Advanced filters");
    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    let openEnd = 0;
    await expect
        .poll(async () => {
            const before = openEnd;
            openEnd = await pageEnd(page);
            return openEnd === before;
        })
        .toBe(true);

    await jumpTo(page, openEnd);
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    // the shorter page pulls its foot, and the window with it, up
    await expect.poll(() => pageEnd(page)).toBeLessThan(openEnd - 15);
    await scrollSettled(page);
    await framesPassed(page);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await expect(filterRow(page)).toHaveAttribute("inert");
});

test("at 390px wide a hidden filter row is wholly above the window", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 800 });
    // loaded at this width, since a window that becomes a phone's brings the row back wherever the page is by then
    await page.reload();
    await expect(control(page, "button", "Advanced filters")).toBeVisible();
    await jumpTo(page, 600);
    await expect(filterRow(page)).toHaveAttribute("inert");
    await expect(filterRow(page)).toHaveCSS("transition-duration", "0.24s");
    await expect
        .poll(() =>
            filterRow(page).evaluate(
                (row) => row.getBoundingClientRect().bottom,
            ),
        )
        .toBeLessThanOrEqual(0);
});

test("with reduced motion the filter row and its open filters go at once", async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const advanced = control(page, "button", "Advanced filters");
    await advanced.click();
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    const drawer = page.getByTestId("collapsible-sub-nav-drawer");
    await expect(drawer).toHaveCSS("opacity", "1");
    const moved = await page.evaluateHandle(() => {
        const moved: string[] = [];
        document.addEventListener("transitionrun", (event) => {
            const id = (event.target as HTMLElement).dataset.testid;
            if (id?.startsWith("collapsible-sub-nav"))
                moved.push(`${id} ${event.propertyName}`);
        });
        return moved;
    });

    await jumpTo(page, 600);
    await expect(filterRow(page)).toHaveAttribute("inert");
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await framesPassed(page);
    expect(await moved.jsonValue()).toEqual([]);
});
