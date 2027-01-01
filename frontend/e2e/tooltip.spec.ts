import type { Locator, Page } from "@playwright/test";
import { scanPage } from "./axe";
import { test, expect } from "./fixtures";
import { boxOf, compositeOpacity, underPointer } from "./page-geometry";
import { target } from "./target";
import {
    serveWatchlistCards,
    signInForWatchlist,
} from "./watchlist-cards-fixture";

function tooltip(page: Page, name: string) {
    return page.getByRole("tooltip", { name, exact: true });
}

/** moves the pointer from a control onto its tooltip, taking far longer than a tooltip waits to close */
async function crossSlowly(page: Page, control: Locator, tip: Locator) {
    const box = await boxOf(control);
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(from.x + 3, from.y);
    await page.mouse.move(from.x, from.y, { steps: 3 });
    await expect(tip).toHaveAttribute("data-state", "open");
    // past its opening animation, which scales it
    await page.waitForTimeout(200);
    const place = await boxOf(tip);
    const inside = (at: number, start: number, size: number) =>
        Math.min(Math.max(at, start + 6), start + size - 6);
    const to = {
        x: inside(from.x, place.x, place.width),
        y: inside(from.y, place.y, place.height),
    };
    for (let step = 1; step <= 20; step++) {
        await page.mouse.move(
            from.x + ((to.x - from.x) * step) / 20,
            from.y + ((to.y - from.y) * step) / 20,
        );
        await page.waitForTimeout(40);
    }
    // past the close delay and the fade
    await page.waitForTimeout(400);
    await expect(tip).toHaveAttribute("data-state", "open");
    expect(await underPointer(tip)).toBe(true);
}

test("a control's name stays while the pointer is on it, and the card keeps its controls shown", async ({
    page,
}, info) => {
    test.skip(
        target.name !== "local",
        "Controlled cards use local catalogue fixtures",
    );
    await serveWatchlistCards(page);
    await signInForWatchlist(page, info);
    const card = page.getByRole("article", { name: "Pool film", exact: true });
    await card.scrollIntoViewIfNeeded();
    for (const [control, name] of [
        ["Like", "Like"],
        ["Add Pool film to Next Up", "Add to Next Up"],
    ] as const) {
        await test.step(name, async () => {
            const button = card.getByRole("button", {
                name: control,
                exact: true,
            });
            const tip = tooltip(page, name);
            await crossSlowly(page, button, tip);
            expect(await compositeOpacity(button)).toBe(1);
            await scanPage(page, info);
            await page.mouse.move(1, 1);
            await expect(tip).toBeHidden();
            await expect.poll(() => compositeOpacity(button)).toBe(0);
        });
    }

    await test.step("Escape closes a name under the pointer", async () => {
        const tip = tooltip(page, "Like");
        await crossSlowly(
            page,
            card.getByRole("button", { name: "Like", exact: true }),
            tip,
        );
        await page.keyboard.press("Escape");
        await expect(tip).toBeHidden();
    });

    await test.step("a name under its button", async () => {
        const add = page
            .getByRole("region", { name: "Next Up", exact: true })
            .getByRole("button", { name: /^Add/ });
        const label = await add.getAttribute("aria-label");
        await crossSlowly(page, add, tooltip(page, label ?? ""));
    });
});

test("Back to top's name stays while the pointer is on it", async ({
    page,
}, info) => {
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 1200));
    const button = page.getByRole("button", { name: "Scroll to top" });
    await expect(button).toBeVisible();
    // it stands above the footer until more films push that down, then drops to its usual place
    await expect(page.getByRole("contentinfo")).not.toBeInViewport();
    await crossSlowly(page, button, tooltip(page, "Back to top"));
    await scanPage(page, info);
});
