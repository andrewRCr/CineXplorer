import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { ancestor, boxOf } from "./page-geometry";

/** the stand-in catalogue's longest director credit, too long for a phone's suggestion row */
export const longCredit =
    "Apichatpong Weerasethakul, Alejandro González Iñárritu";

const poster =
    '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="138"><rect width="92" height="138" fill="gray"/></svg>';

/** answer TMDB poster requests with a stand-in image, so rows are measured with their posters loaded */
export async function servePosters(page: Page) {
    await page.route("https://image.tmdb.org/t/p/w92/**", (route) =>
        route.fulfill({ contentType: "image/svg+xml", body: poster }),
    );
}

/**
 * the long credit ends inside its list, which doesn't scroll sideways, and is clipped with an ellipsis. the film's poster
 * keeps its size beside it.
 */
export async function expectLongCreditInside(
    list: Locator,
    { clipped }: { clipped: boolean },
) {
    // an option's name ends with its credit, so the long one names its row
    const row = list.getByRole("option", { name: longCredit });
    const credit = row.getByText(longCredit, { exact: true });
    await expect(credit).toBeVisible();
    const image = row.locator("img");
    await image.evaluate((image: HTMLImageElement) => image.decode());
    const poster = await boxOf(ancestor(image));
    expect(poster.width, "The poster keeps its 2:3").toBeCloseTo(
        (poster.height * 2) / 3,
        0,
    );
    const measured = await credit.evaluate((element) => {
        const listbox = element.closest('[role="listbox"]');
        if (!listbox) throw new Error("The credit must be inside a listbox");
        return {
            right: element.getBoundingClientRect().right,
            listRight: listbox.getBoundingClientRect().right,
            listWidth: listbox.clientWidth,
            listScrollWidth: listbox.scrollWidth,
            width: element.clientWidth,
            scrollWidth: element.scrollWidth,
            textOverflow: getComputedStyle(element).textOverflow,
        };
    });
    expect(
        measured.right,
        "The credit ends inside the list",
    ).toBeLessThanOrEqual(measured.listRight);
    expect(
        measured.listScrollWidth,
        "The list doesn't scroll sideways",
    ).toBeLessThanOrEqual(measured.listWidth);
    expect(measured.textOverflow).toBe("ellipsis");
    if (clipped)
        expect(measured.width, "The credit is clipped").toBeLessThan(
            measured.scrollWidth,
        );
}
