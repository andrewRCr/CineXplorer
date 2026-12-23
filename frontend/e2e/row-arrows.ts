import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { boxOf, centerInWindow } from "./page-geometry";

/** page a row to each end, and click again where its arrow was just after it goes */
export async function expectSecondClickIgnored(
    page: Page,
    row: Locator,
    label: string,
) {
    const list = row.getByRole("list");
    await centerInWindow(list);
    const address = page.url();
    for (const direction of ["Next", "Previous"]) {
        const arrow = row.getByRole("button", {
            name: `${direction} ${label}`,
            exact: true,
        });
        await expect(arrow).toBeVisible();
        const { x, y, width, height } = await boxOf(arrow);
        const clickThere = () =>
            page.mouse.click(x + width / 2, y + height / 2);
        // hold the moment after the arrow goes, however slow the browser is to take the next click
        await page.evaluate(() => {
            const hold = ({ target }: TransitionEvent) => {
                if (target instanceof Element)
                    for (const animation of target.getAnimations())
                        animation.pause();
            };
            document.addEventListener("transitionrun", hold);
            window.addEventListener(
                "release-arrows",
                () => {
                    document.removeEventListener("transitionrun", hold);
                    for (const animation of document.getAnimations())
                        if (animation.playState === "paused")
                            animation.finish();
                },
                { once: true },
            );
        });
        for (let press = 0; press < 5 && (await arrow.count()); press++) {
            await clickThere();
            // each press moves the row before the next one counts
            await page.waitForTimeout(100);
        }
        await expect(arrow).toHaveCount(0);
        await clickThere();
        await expect(page).toHaveURL(address);
        // the row hands focus on once it has been still for a moment
        await expect
            .poll(() =>
                list.evaluate((element) =>
                    element.contains(document.activeElement),
                ),
            )
            .toBe(true);
        await page.evaluate(() =>
            window.dispatchEvent(new Event("release-arrows")),
        );
    }
}
