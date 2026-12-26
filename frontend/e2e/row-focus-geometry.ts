import type { Locator } from "@playwright/test";
import { boxOf } from "./page-geometry";

export async function isWholeRowItem(list: Locator, item: Locator) {
    const [port, card] = await Promise.all([boxOf(list), boxOf(item)]);
    return (
        card.x >= port.x - 1 && card.x + card.width <= port.x + port.width + 1
    );
}

export async function firstWholeRowItem(list: Locator) {
    const items = await list.getByRole("listitem").all();
    for (const item of items) {
        if (await isWholeRowItem(list, item)) return item;
    }
    throw new Error("Expected a whole row item in the scrollport");
}
