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

/** waits for a focused control to hold still, wholly in the window and below the sticky bar, its ring and all */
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
                const bar = await withRing(page.getByRole("banner"));
                const reading = JSON.stringify(box);
                const still = reading === previous;
                previous = reading;
                return still && box.top >= bar.bottom && box.bottom <= height;
            },
            { message },
        )
        .toBe(true);
}
