import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/** a box in viewport coordinates */
export type Rect = {
    left: number;
    top: number;
    right: number;
    bottom: number;
};

/** one line of a found element's text, with the font size it is drawn at */
export type TextLine = Rect & { fontSize: string };

/** one visible letter of a found element's text */
export type Letter = Rect & { letter: string };

/** a found element's box, failing when it has none */
export async function boxOf(element: Locator) {
    const box = await element.boundingBox();
    if (!box) throw new Error("Expected the element to have a layout box");
    return box;
}

/** scrolls the page until the element's middle is the window's, whatever scroll margins the element has */
export async function centerInWindow(element: Locator) {
    await element.evaluate((target) => {
        const { top, height } = target.getBoundingClientRect();
        window.scrollBy(0, top + (height - window.innerHeight) / 2);
    });
}

/** scroll the window by rows until a virtualized film poster is drawn */
export async function revealGridPoster(
    page: Page,
    grid: Locator,
    poster: Locator,
) {
    const firstCard = grid.getByRole("article").first();
    await expect(firstCard).toBeVisible();
    if (await poster.count()) return;

    const height = (await boxOf(firstCard)).height;
    await centerInWindow(firstCard);
    await expect
        .poll(
            async () => {
                if (await poster.count()) return true;
                await page.evaluate(
                    (distance) => window.scrollBy(0, distance),
                    2 * height,
                );
                return false;
            },
            { intervals: [100] },
        )
        .toBe(true);
}

/** whether two boxes share any area */
export function overlaps(a: Rect, b: Rect) {
    return (
        a.right > b.left &&
        a.left < b.right &&
        a.bottom > b.top &&
        a.top < b.bottom
    );
}

/** the element that has focus, to narrow a lookup with `filter({ has })` */
export function focused(page: Page) {
    return page.locator(":focus");
}

/** whether a found element has focus */
export function hasFocus(element: Locator) {
    return element.evaluate((target) => target.matches(":focus"));
}

/** puts focus at the page's very start, so the next Tab takes the page's first stop, and Shift+Tab goes round its end */
export async function focusPageStart(page: Page) {
    await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
        document.body.tabIndex = -1;
        document.body.focus({ preventScroll: true });
        document.body.removeAttribute("tabindex");
    });
}

/** gives the page a browser's own text size, in pixels, until it is loaded again */
export async function setTextSize(page: Page, size: number) {
    await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${size}px`;
    }, size);
}

/** the drawing inside an icon button */
export function iconOf(button: Locator) {
    return button.locator("svg");
}

/** what dims the page behind an open dialog */
export function dialogBackdrop(page: Page) {
    return page.locator('[data-scope="dialog"][data-part="backdrop"]');
}

/** whether the pointer is over a found element */
export function underPointer(element: Locator) {
    return element.evaluate((target) => target.matches(":hover"));
}

/**
 * waits until a menu has finished opening. Playwright scrolls the page to reach an item that is still moving, which a
 * finger never does, and a film card's menu and the account's close as the page scrolls.
 */
export async function menuOpened(menu: Locator) {
    // the menu is first drawn above the window, before it is placed
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.evaluate((element) =>
        Promise.allSettled(
            element.getAnimations().map((animation) => animation.finished),
        ),
    );
}

/** has the next click mark the focused field with its selection at that moment, in `data-selection-on-tap` */
export async function markSelectionOnNextClick(page: Page) {
    await page.evaluate(() => {
        window.addEventListener(
            "click",
            () => {
                const input = document.activeElement;
                if (input instanceof HTMLInputElement) {
                    input.setAttribute(
                        "data-selection-on-tap",
                        `${input.selectionStart},${input.selectionEnd}`,
                    );
                }
            },
            { once: true },
        );
    });
}

/** images with empty alt text, which are decorative and so have no role to find them by */
export function decorativeImages(scope: Locator) {
    return scope.locator('img[alt=""]');
}

/** the element a number of levels above a found element, for boxes that have no role or name of their own */
export function ancestor(element: Locator, levels = 1) {
    return element.locator(
        `xpath=${Array.from({ length: levels }, () => "..").join("/")}`,
    );
}

/** the page's width, less any room kept beside it for a scrollbar */
export function pageWidth(page: Page) {
    return page.evaluate(
        () => document.documentElement.getBoundingClientRect().width,
    );
}

/** how far down the page can scroll */
export function scrollExtent(page: Page) {
    return page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
    );
}

/**
 * records the matching tooltip's fades. With escapeOnEntrance, closes it as the entrance starts.
 * read the result with the handle's `jsonValue()`
 */
export function tooltipFades(
    page: Page,
    title: string,
    { escapeOnEntrance = false } = {},
) {
    return page.evaluateHandle(
        ({ title, escapeOnEntrance }) => {
            const starts: Record<string, string[]> = {};
            const canceled: string[] = [];
            const finished: string[] = [];
            let closingTitle: HTMLElement | undefined;
            const record = (event: AnimationEvent) => {
                const { target } = event;
                if (
                    !(target instanceof HTMLElement) ||
                    target.getAttribute("role") !== "tooltip" ||
                    !target.hasAttribute("data-state") ||
                    target.textContent?.trim() !== title ||
                    (closingTitle && target !== closingTitle)
                )
                    return;

                if (event.type === "animationcancel") {
                    canceled.push(event.animationName);
                    return;
                }
                if (event.type === "animationend") {
                    finished.push(event.animationName);
                    return;
                }
                const { animationName, animationDuration } =
                    getComputedStyle(target);
                starts[target.dataset.state ?? ""] = [
                    animationName,
                    animationDuration,
                ];
                if (
                    escapeOnEntrance &&
                    !closingTitle &&
                    event.animationName === "fade-in"
                ) {
                    closingTitle = target;
                    // close on the next frame, while the entrance is still running
                    requestAnimationFrame(() => {
                        target.dispatchEvent(
                            new KeyboardEvent("keydown", {
                                key: "Escape",
                                bubbles: true,
                            }),
                        );
                    });
                }
            };
            // capture sees a cancellation before the tooltip can stop it from bubbling
            document.addEventListener("animationstart", record, true);
            document.addEventListener("animationcancel", record, true);
            document.addEventListener("animationend", record, true);
            return { starts, canceled, finished };
        },
        { title, escapeOnEntrance },
    );
}

/** a tooltip's arrow */
export function tooltipArrow(tip: Locator) {
    return tip.locator('[data-part="arrow"]');
}

/** the title drawn inside a poster placeholder */
export function placeholderText(placeholder: Locator) {
    return placeholder.locator("foreignObject > *");
}

/** whether the topmost element at a viewport point is the found element or one inside it */
export async function paintsAt(
    element: Locator,
    point: { x: number; y: number },
) {
    return element.evaluate((target, { x, y }) => {
        const top = document.elementFromPoint(x, y);
        return top !== null && target.contains(top);
    }, point);
}

/** the found element's opacity times that of each element above it, stopping below `stop` when given */
export async function compositeOpacity(element: Locator, stop?: Locator) {
    const boundary = stop ? await stop.elementHandle() : null;
    return element.evaluate((target, end) => {
        let opacity = 1;
        for (
            let node: Element | null = target;
            node && node !== end;
            node = node.parentElement
        )
            opacity *= Number(getComputedStyle(node).opacity);
        return opacity;
    }, boundary);
}

async function expectOpaqueText(element: Locator) {
    await expect(element).toBeVisible();
    await expect
        .poll(() => compositeOpacity(element), { message: "Text opacity" })
        .toBe(1);
}

/** the box of each line of a found element's text */
export async function textLines(element: Locator): Promise<TextLine[]> {
    await expectOpaqueText(element);
    return element.evaluate((target) => {
        const lines = [];
        const range = document.createRange();
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent?.trim() || !node.parentElement) continue;
            const { fontSize } = getComputedStyle(node.parentElement);
            range.selectNodeContents(node);
            for (const rect of Array.from(range.getClientRects()))
                lines.push({
                    left: rect.left,
                    top: rect.top,
                    right: rect.right,
                    bottom: rect.bottom,
                    fontSize,
                });
        }
        return lines;
    });
}

/** the box of each visible letter of a found element's text */
export async function letters(element: Locator): Promise<Letter[]> {
    await expectOpaqueText(element);
    return element.evaluate((target) => {
        const found = [];
        const range = document.createRange();
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent ?? "";
            for (let index = 0; index < text.length; index++) {
                if (!text[index].trim()) continue;
                range.setStart(node, index);
                range.setEnd(node, index + 1);
                const rect = range.getBoundingClientRect();
                found.push({
                    letter: text[index],
                    left: rect.left,
                    top: rect.top,
                    right: rect.right,
                    bottom: rect.bottom,
                });
            }
        }
        return found;
    });
}

/**
 * the boxes a found control and the elements inside it fill with a background, leaving out transparent hit areas,
 * hidden or empty elements and anything drawn at no opacity
 */
export async function paintedBoxes(control: Locator): Promise<Rect[]> {
    return control.evaluate((target) =>
        [target, ...Array.from(target.querySelectorAll("*"))]
            .filter((element) => {
                const style = getComputedStyle(element);
                if (
                    /^(transparent|rgba\(.*, 0\))$/.test(
                        style.backgroundColor,
                    ) ||
                    style.visibility !== "visible"
                )
                    return false;
                const { width, height } = element.getBoundingClientRect();
                if (width === 0 || height === 0) return false;
                let opacity = 1;
                for (
                    let node: Element | null = element;
                    node;
                    node = node.parentElement
                )
                    opacity *= Number(getComputedStyle(node).opacity);
                return opacity > 0;
            })
            .map((element) => {
                const rect = element.getBoundingClientRect();
                return {
                    left: rect.left,
                    top: rect.top,
                    right: rect.right,
                    bottom: rect.bottom,
                };
            }),
    );
}

/** the slot under each Library card that keeps its last viewing date, empty on a card with none */
export function dateSlots(scope: Locator) {
    return scope.getByTestId("film-date-slot");
}

/** a found element's bottom edge in the window, in whole pixels */
export const footOf = async (part: Locator) => {
    const { y, height } = await boxOf(part);
    return Math.round(y + height);
};

/** a found element's top edge in the window, in whole pixels */
export const topOf = async (part: Locator) => Math.round((await boxOf(part)).y);
