import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { centerInWindow } from "./page-geometry";

/** a phone's cast row, at its start, shows three whole people at least 92px wide and about a third of a fourth */
export async function expectThreePeopleAndPart(page: Page) {
    const list = page
        .getByRole("region", { name: "Cast", exact: true })
        .getByRole("list");
    await list.scrollIntoViewIfNeeded();
    const port = await list.evaluate((element) => {
        const { left, right, width } = element.getBoundingClientRect();
        return { left, right, width };
    });
    const cards = await list.getByRole("listitem").evaluateAll((items) =>
        items.map((item) => {
            const { left, right, width } = item.getBoundingClientRect();
            return { left, right, width };
        }),
    );
    const whole = cards.filter(
        ({ left, right }) =>
            left >= port.left - 0.5 && right <= port.right + 0.5,
    );
    const partial = cards.filter(
        ({ left, right }) =>
            left < port.right - 0.5 && right > port.right + 0.5,
    );
    expect.soft(whole.length, "Three whole people in the cast row").toBe(3);
    expect.soft(partial.length, "Part of a fourth person in view").toBe(1);
    for (const { width } of whole) {
        expect
            .soft(width, "Each person is at least 92px wide")
            .toBeGreaterThanOrEqual(92);
    }
    const [next] = partial;
    if (next) {
        const shown = (port.right - next.left) / next.width;
        expect
            .soft(shown, "About a third of the fourth person shows")
            .toBeGreaterThan(0.25);
        expect
            .soft(shown, "About a third of the fourth person shows")
            .toBeLessThan(0.45);
    }
}

/** how far each arrow a row of people shows lies over a portrait, and how far its middle is from the portraits' */
async function arrowsByPortraits(row: Locator) {
    return row.evaluate((region) => {
        const list = region.querySelector("ul");
        if (!list) throw new Error("The row must have a list");
        const port = list.getBoundingClientRect();
        const portraits = [
            ...list.querySelectorAll("a img, a span[aria-hidden]"),
        ].map((portrait) => {
            const { left, right, top, bottom } =
                portrait.getBoundingClientRect();
            // the list cuts off what passes its edges
            return {
                left: Math.max(left, port.left),
                right: Math.min(right, port.right),
                middle: (top + bottom) / 2,
            };
        });
        return [...region.querySelectorAll("button")]
            .filter((arrow) => !arrow.inert)
            .map((arrow) => {
                const { left, right, top, bottom } =
                    arrow.getBoundingClientRect();
                return {
                    arrow: arrow.getAttribute("aria-label"),
                    over: Math.max(
                        ...portraits.map((portrait) =>
                            portrait.right > portrait.left
                                ? Math.min(right, portrait.right) -
                                  Math.max(left, portrait.left)
                                : -Infinity,
                        ),
                    ),
                    offMiddle: Math.max(
                        ...portraits.map(({ middle }) =>
                            Math.abs(middle - (top + bottom) / 2),
                        ),
                    ),
                };
            });
    });
}

/** pages a row of people to its end, checking at each stop that its arrows lie beside the portraits and over none */
export async function expectArrowsBesidePortraits(page: Page, name: string) {
    const row = page.getByRole("region", { name, exact: true });
    const list = row.getByRole("list");
    const next = row.getByRole("button", {
        name: `Next ${name.toLowerCase()}`,
        exact: true,
    });
    await centerInWindow(list);
    await expect(next).toBeVisible();
    const seen = new Set<string | null>();
    for (;;) {
        for (const { arrow, over, offMiddle } of await arrowsByPortraits(row)) {
            seen.add(arrow);
            expect
                .soft(over, `${arrow}: faces show`)
                .toBeGreaterThan(-Infinity);
            expect.soft(over, `${arrow}: lies over a face`).toBeLessThan(0);
            expect
                .soft(offMiddle, `${arrow}: beside the portraits' middle`)
                .toBeLessThanOrEqual(1);
        }
        if (!(await next.count())) break;
        const before = await list.evaluate((element) => element.scrollLeft);
        await next.click();
        await expect
            .poll(() => list.evaluate((element) => element.scrollLeft))
            .toBeGreaterThan(before);
        // the row takes a few frames to show the arrows its new place calls for
        await list.evaluate(async () => {
            for (let frame = 0; frame < 6; frame++)
                await new Promise(requestAnimationFrame);
        });
    }
    expect(seen.size, "Both arrows showed").toBe(2);
}

/** each name and job in a row of people shows whole inside its card, and a character's name takes two lines at most */
export async function expectWholeCredits(page: Page) {
    for (const name of ["Cast", "Crew"]) {
        const cards = await page
            .getByRole("region", { name, exact: true })
            .getByRole("listitem")
            .evaluateAll((items) =>
                items.map((item) => {
                    const { left, right } = item.getBoundingClientRect();
                    const range = document.createRange();
                    return [
                        ...item.querySelectorAll("[data-person-name], p"),
                    ].map((text) => {
                        range.selectNodeContents(text);
                        const lines = [...range.getClientRects()];
                        const box = text.getBoundingClientRect();
                        return {
                            text: text.textContent,
                            lines: new Set(lines.map(({ top }) => top)).size,
                            whole: lines.every(
                                (line) =>
                                    line.left >= left - 0.5 &&
                                    line.right <= right + 0.5 &&
                                    line.bottom <= box.bottom + 0.5,
                            ),
                        };
                    });
                }),
            );
        expect(cards.length).toBeGreaterThan(0);
        for (const [person, detail] of cards) {
            expect.soft(person?.whole, `${person?.text}: whole`).toBe(true);
            if (name === "Crew")
                expect.soft(detail?.whole, `${detail?.text}: whole`).toBe(true);
            else expect.soft(detail?.lines).toBeLessThanOrEqual(2);
        }
    }
}

/** the lines a found element's text breaks into, with the hyphen a soft one shows at a line's end */
export async function shownLines(element: Locator) {
    return element.evaluate((target) => {
        const lines: { top: number; text: string }[] = [];
        const range = document.createRange();
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode())
            for (let at = 0; at < (node.textContent?.length ?? 0); at++) {
                range.setStart(node, at);
                range.setEnd(node, at + 1);
                // the letter after a break also has an empty box at the end of the line before
                const rect = [...range.getClientRects()].at(-1);
                if (!rect) continue;
                const letter = range.toString();
                // a soft hyphen takes room only where the line breaks at it
                const drawn =
                    letter === "\u00ad" ? (rect.width ? "-" : "") : letter;
                const line = lines.at(-1);
                if (line && Math.abs(line.top - rect.top) < 2)
                    line.text += drawn;
                else if (drawn) lines.push({ top: rect.top, text: drawn });
            }
        return lines.map(({ text }) => text.trim());
    });
}
