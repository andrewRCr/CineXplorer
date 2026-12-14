import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

/** a phone's cast row, at its start, shows three whole people at least 92px wide and about a third of a fourth */
export async function expectThreePeopleAndPart(page: Page) {
    const list = page
        .getByRole("region", { name: "Cast", exact: true })
        .getByRole("list");
    await list.scrollIntoViewIfNeeded();
    const { port, cards } = await list.evaluate((element) => {
        const box = (target: Element) => {
            const { left, right, width } = target.getBoundingClientRect();
            return { left, right, width };
        };
        return {
            port: box(element),
            cards: Array.from(element.children, box),
        };
    });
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
