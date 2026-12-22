import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/**
 * the room the open bars leave the page, in the window: from the foot of the bars at its top to the floating bar's top
 * edge, or to the window's foot where there is no such bar. the bars at the top are the sticky bar and, on a catalogue
 * page, the filter bar; they're taken by their heights, since a scroll can move them out of the window.
 */
export function pageRoom(page: Page) {
    return page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        const topBar = parseFloat(
            style.getPropertyValue("--chakra-sizes-layout-navbar"),
        );
        const filters = document.querySelector<HTMLElement>(
            'nav[aria-label="Film filters"]',
        );
        const floating = [
            ...document.querySelectorAll('nav[aria-label="Main"]'),
        ].find((nav) => !nav.closest("header") && nav.getClientRects().length);
        return {
            top: topBar + (filters?.offsetHeight ?? 0),
            bottom: floating?.getBoundingClientRect().top ?? window.innerHeight,
        };
    });
}

/** scrolls the page only as far as it takes to show a control whole between the open bars, and checks that it does */
export async function scrollIntoRoom(
    page: Page,
    control: Locator,
    message: string,
) {
    await expect(control).toBeVisible();
    await control.evaluate((element) =>
        element.scrollIntoView({ block: "nearest", behavior: "instant" }),
    );
    await expectInRoom(page, control, message);
}

/** checks that a control on the page shows whole between the open bars, once it holds there */
export async function expectInRoom(
    page: Page,
    control: Locator,
    message: string,
) {
    await expect(control).toBeVisible();
    await expect
        .poll(
            async () => {
                const box = await control.boundingBox();
                if (!box) return false;
                const room = await pageRoom(page);
                return box.y >= room.top && box.y + box.height <= room.bottom;
            },
            { message },
        )
        .toBe(true);
}

/** the floating bar at the foot of a narrow window; the wide bar's links share its name, and are hidden there */
export function bottomBar(page: Page) {
    return page.getByRole("navigation", { name: "Main", exact: true });
}

/** the one button a phone's bars fold to as the page scrolls down */
export function foldedButton(page: Page) {
    return bottomBar(page).getByRole("button", {
        name: "Show navigation",
        exact: true,
    });
}

/** brings folded bars back as a visitor does, by a press of the folded button; does nothing while they are open */
export async function openShell(page: Page) {
    // a fold follows its scroll by a frame, so let one that is due happen first
    await page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );
    const button = foldedButton(page);
    if ((await button.count()) === 0) return;
    await button.click();
    await expect(button).toHaveCount(0);
    await settledShell(page);
}

/** waits until the bars have finished moving */
export async function settledShell(page: Page) {
    await page.evaluate(() =>
        Promise.allSettled(
            [...document.querySelectorAll("header, nav")].flatMap((bar) =>
                bar
                    .getAnimations({ subtree: true })
                    .map((animation) => animation.finished),
            ),
        ),
    );
}
