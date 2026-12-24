import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { pageRoom } from "./phone-shell";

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

/** how far down the window the bars at its top reach while they are open */
export async function barsFoot(page: Page) {
    return (await pageRoom(page)).top;
}

/** waits for a focused control to hold still between the bars and wholly in the window, its ring and all */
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
                const room = await pageRoom(page);
                const reading = JSON.stringify(box);
                const still = reading === previous;
                previous = reading;
                return (
                    still &&
                    box.top >= room.top &&
                    box.bottom <= Math.min(height, room.bottom)
                );
            },
            { message },
        )
        .toBe(true);
}
