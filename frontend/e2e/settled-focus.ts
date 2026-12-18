import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

function bounds(locator: Locator) {
    return locator.evaluate((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return { top, bottom };
    });
}

/** waits for a focused control to hold still, wholly in the window and below the sticky bar */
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
                const box = await bounds(control);
                const bar = await bounds(page.getByRole("banner"));
                const reading = JSON.stringify(box);
                const still = reading === previous;
                previous = reading;
                return still && box.top >= bar.bottom && box.bottom <= height;
            },
            { message },
        )
        .toBe(true);
}
