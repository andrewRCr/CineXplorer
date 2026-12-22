import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/** where a control sits in the window, with the focus ring it draws outside itself */
export function withRing(locator: Locator) {
    return locator.evaluate((element) => {
        const { top, bottom, left, right } = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const reach =
            style.outlineStyle === "none"
                ? 0
                : Math.max(
                      0,
                      parseFloat(style.outlineWidth) +
                          parseFloat(style.outlineOffset),
                  );
        return {
            top: top - reach,
            bottom: bottom + reach,
            left: left - reach,
            right: right + reach,
        };
    });
}

/**
 * how far down the window the bars at its top reach while they are open: the sticky bar's height, and on a catalogue page
 * the filter bar's too. neither is read from where the bar is drawn, which a scroll can change.
 */
export function barsFoot(page: Page) {
    return page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        const topBar = parseFloat(
            style.getPropertyValue("--chakra-sizes-layout-navbar"),
        );
        const filters = document.querySelector<HTMLElement>(
            'nav[aria-label="Film filters"]',
        );
        return topBar + (filters?.offsetHeight ?? 0);
    });
}

/** waits for a focused control to hold still, wholly in the window and below the bars, its ring and all */
export async function expectSettledBelowTheBar(
    page: Page,
    control: Locator,
    height: number,
    message: string,
) {
    let previous = "";
    await expect
        .poll(
            async () => {
                const box = await withRing(control);
                const foot = await barsFoot(page);
                const reading = JSON.stringify(box);
                const still = reading === previous;
                previous = reading;
                return still && box.top >= foot && box.bottom <= height;
            },
            { message },
        )
        .toBe(true);
}
