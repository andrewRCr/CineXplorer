import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { ancestor } from "./page-geometry";

/**
 * scrolls each control to the middle of what holds it, as a visitor does before a press, and checks there that it is
 * whole, that no word of it is cut, and that a press 23px from its center in each direction lands on it. all in one
 * visit to the page, since the sheet has some hundred of them
 */
export async function fits(controls: Locator, area: Locator) {
    const holder = await area.elementHandle();
    const problems = await controls.evaluateAll((elements, holder) => {
        if (!holder) throw new Error("Expected what holds the controls");
        const within = (inner: DOMRect, outer: DOMRect) =>
            inner.left >= outer.left - 0.5 &&
            inner.right <= outer.right + 0.5 &&
            inner.top >= outer.top - 0.5 &&
            inner.bottom <= outer.bottom + 0.5;
        const range = document.createRange();
        return elements.flatMap((element) => {
            element.scrollIntoView({ block: "center", behavior: "instant" });
            const name =
                element.getAttribute("aria-label") ??
                element.textContent?.trim();
            const box = element.getBoundingClientRect();
            const found: string[] = [];
            if (!within(box, holder.getBoundingClientRect()))
                found.push(`${name} is not whole`);
            const words = document.createTreeWalker(
                element,
                NodeFilter.SHOW_TEXT,
            );
            while (words.nextNode()) {
                if (!words.currentNode.textContent?.trim()) continue;
                range.selectNodeContents(words.currentNode);
                if (
                    [...range.getClientRects()].some(
                        (line) => !within(line, box),
                    )
                )
                    found.push(`${name} has a word cut`);
            }
            for (const [dx, dy] of [
                [-23, 0],
                [23, 0],
                [0, -23],
                [0, 23],
            ]) {
                const x = box.x + box.width / 2 + dx;
                const y = box.y + box.height / 2 + dy;
                if (!element.contains(document.elementFromPoint(x, y)))
                    found.push(`${name} misses a press at ${dx}, ${dy}`);
            }
            return found;
        });
    }, holder);
    await holder?.dispose();
    expect.soft(problems).toEqual([]);
}

/** checks that nothing is drawn over an open list, from its first row to its foot */
export async function liesOnTop(list: Locator) {
    const covers = await list.evaluate((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const found = new Set<string>();
        for (let y = top + 4; y < bottom - 2; y += 8)
            for (const x of [left + 4, (left + right) / 2, right - 4]) {
                const drawn = document.elementFromPoint(x, y);
                if (!element.contains(drawn))
                    found.add(`${drawn?.tagName} at ${Math.round(y)}`);
            }
        return [...found];
    });
    expect(covers).toEqual([]);
}

/** gives all text the spacing that WCAG says a visitor may set without losing anything */
export async function spaceText(page: Page) {
    await page.addStyleTag({
        content:
            "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }",
    });
}

export function choiceBoxes(group: Locator) {
    // the checkbox itself is inside the visible card that takes the finger press
    return group.getByRole("button").or(ancestor(group.getByRole("checkbox")));
}

export async function pitch(choices: Locator) {
    const centers = await choices.evaluateAll((elements) =>
        elements.map((element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return { x: x + width / 2, y: y + height / 2 };
        }),
    );
    for (const [i, a] of centers.entries()) {
        for (const b of centers.slice(i + 1)) {
            if (Math.abs(a.y - b.y) < 1)
                expect.soft(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(47.99);
            if (Math.abs(a.x - b.x) < 1)
                expect.soft(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(47.99);
        }
    }
}
