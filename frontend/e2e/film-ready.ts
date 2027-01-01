import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

/** the opening title can be present while the film details are still on their way */
export function filmControls(page: Page) {
    const main = page.getByRole("main");
    return main.getByRole("region", { name: "Your film", exact: true }).or(
        main.getByRole("button", {
            name: /^(Mark, rate or log$|Your film: )/,
        }),
    );
}

export async function waitForFilmReady(page: Page) {
    await expect(filmControls(page)).toBeVisible();
}
