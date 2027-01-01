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

/**
 * found elements' boxes, all read in one step. use it to compare elements while the page may still move them, as when
 * a row above them takes its new height just after the window is resized.
 */
export async function boxesAtOnce(
    page: Page,
    elements: Locator[],
): Promise<Rect[]> {
    const handles = await Promise.all(
        elements.map((element) => element.elementHandle()),
    );
    return page.evaluate(
        (found) =>
            found.map((element) => {
                if (!element) throw new Error("Expected the element to exist");
                const { left, top, right, bottom } =
                    element.getBoundingClientRect();
                return { left, top, right, bottom };
            }),
        handles,
    );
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
        // WebKit takes focus off a body that can't have it, and then every Shift+Tab leaves the page
        document.body.addEventListener(
            "blur",
            () => document.body.removeAttribute("tabindex"),
            { once: true },
        );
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
    await motionEnded(menu);
}

/** waits for an element that is sliding or fading in to stop, which a forced press doesn't do by itself */
export async function motionEnded(element: Locator) {
    await element.evaluate((target) =>
        Promise.allSettled(
            target.getAnimations().map((animation) => animation.finished),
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

/** the handle a found row is dragged by, which is hidden from assistive technology and so has no role */
export function dragHandle(row: Locator) {
    return row.locator("[data-drag-handle]");
}

/** what is drawn of a found rating star, whose own box is the larger place it is pressed in */
export function drawnStar(star: Locator) {
    return star.locator("svg").first();
}

/** the shapes a found icon is made of */
export function shapesOf(icon: Locator) {
    return icon.locator("path");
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

/** whether a found element, or anything it is drawn on inside `holder`, has a fill that nothing shows through */
export async function hasSolidFill(element: Locator, holder: Locator) {
    const boundary = await holder.elementHandle();
    return element.evaluate((target, end) => {
        for (
            let node: Element | null = target;
            node && node !== end;
            node = node.parentElement
        )
            if (/^rgb\(/.test(getComputedStyle(node).backgroundColor))
                return true;
        return false;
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

/** the page behind a found dialog, as the backdrop drawn under the box the dialog sits in */
export function backdropOf(dialog: Locator) {
    return dialog.locator("xpath=../preceding-sibling::*[1]");
}

/**
 * how a found dialog holds its heading, body and any buttons: the room each part keeps at its left and right, how much
 * of the body is out of sight until it is scrolled, and the height left empty under what the body holds
 */
export function dialogParts(dialog: Locator) {
    return dialog.evaluate((element) => {
        // the close button lies over the parts, out of their flow
        const parts = Array.from(element.children).filter(
            (part) => getComputedStyle(part).position !== "absolute",
        );
        const [, body] = parts;
        const held = body?.lastElementChild;
        if (!held)
            throw new Error("Expected a heading and a body with content");
        return {
            sides: parts.flatMap((part) => {
                const { paddingLeft, paddingRight } = getComputedStyle(part);
                return [paddingLeft, paddingRight];
            }),
            hidden: body.scrollHeight - body.clientHeight,
            empty:
                body.getBoundingClientRect().bottom -
                parseFloat(getComputedStyle(body).paddingBottom) -
                held.getBoundingClientRect().bottom,
        };
    });
}

/** a found element's bottom edge in the window, in whole pixels */
export const footOf = async (part: Locator) => {
    const { y, height } = await boxOf(part);
    return Math.round(y + height);
};

/** a found element's top edge in the window, in whole pixels */
export const topOf = async (part: Locator) => Math.round((await boxOf(part)).y);

/** the most that a found element, or any part of it a visitor can scroll, holds past its own width */
export function hiddenSideways(scope: Locator) {
    return scope.evaluate((element) =>
        Math.max(
            ...[element, ...Array.from(element.querySelectorAll("*"))]
                .filter(
                    (part) =>
                        part === element ||
                        /^(auto|scroll)$/.test(
                            getComputedStyle(part).overflowX,
                        ),
                )
                .map((part) => part.scrollWidth - part.clientWidth),
        ),
    );
}

/** whether a press at a found control's top edge, middle and foot each reaches it, with nothing drawn over them */
export function takesPresses(control: Locator) {
    return control.evaluate((target) => {
        const { left, top, width, height } = target.getBoundingClientRect();
        return [1, height / 2, height - 1].every((down) =>
            target.contains(
                document.elementFromPoint(left + width / 2, top + down),
            ),
        );
    });
}

/**
 * what a found control's press area lies over, within 24px of its center: text it isn't named by, and other controls
 * where they are drawn. a press there would reach the control instead.
 */
export function coveredBy(control: Locator) {
    return control.evaluate((target) => {
        const own = target.getBoundingClientRect();
        const x = own.left + own.width / 2;
        const y = own.top + own.height / 2;
        const area = {
            left: Math.min(own.left, x - 24),
            right: Math.max(own.right, x + 24),
            top: Math.min(own.top, y - 24),
            bottom: Math.max(own.bottom, y + 24),
        };
        const isCovered = (element: Element | null, box: DOMRect) => {
            const left = Math.max(box.left, area.left);
            const right = Math.min(box.right, area.right);
            const top = Math.max(box.top, area.top);
            const bottom = Math.min(box.bottom, area.bottom);
            // boxes that meet at a fraction of a pixel don't share a press
            if (right - left < 1 || bottom - top < 1) return false;
            // hidden or cut off, it isn't among the elements a press could reach there
            const reached = document.elementsFromPoint(
                (left + right) / 2,
                (top + bottom) / 2,
            );
            return (
                target.contains(reached[0] ?? null) &&
                element !== null &&
                reached.includes(element)
            );
        };
        const covered: string[] = [];
        const range = document.createRange();
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
        );
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent?.trim() || target.contains(node)) continue;
            range.selectNodeContents(node);
            if (
                Array.from(range.getClientRects()).some((line) =>
                    isCovered(node.parentElement, line),
                )
            )
                covered.push(node.textContent.trim());
        }
        for (const other of Array.from(
            document.querySelectorAll("a[href], button, input"),
        ))
            if (
                !target.contains(other) &&
                !other.contains(target) &&
                isCovered(other, other.getBoundingClientRect())
            )
                covered.push(
                    other.getAttribute("aria-label") ??
                        other.textContent?.trim() ??
                        other.tagName,
                );
        return covered;
    });
}

interface PageFrame {
    path: string;
    scrollY: number;
    footerGap: number | null;
    parts: Record<string, Rect | null>;
    frontAtOverlap?: boolean;
}

declare global {
    interface Window {
        pageGeometrySample?: { stop: () => PageFrame[] };
        reportFirstGeometryDraw?: () => Promise<void>;
    }
}

/** records the page's boxes and footer clearance from its first frame, across client-side navigation */
export async function samplePageFrames(
    page: Page,
    selectors: Record<string, string>,
    {
        overlap,
        onFirstDraw,
    }: {
        overlap?: { front: string; behind: string };
        onFirstDraw?: { part: string; report: () => void };
    } = {},
) {
    function sample({
        selectors,
        overlap,
        notifyPart,
    }: {
        selectors: Record<string, string>;
        overlap?: { front: string; behind: string };
        notifyPart?: string;
    }) {
        const frames: PageFrame[] = [];
        const parts = Object.entries(selectors);
        let firstPart = notifyPart;
        const box = (element: Element) => {
            if (
                !element.getClientRects().length ||
                getComputedStyle(element).visibility !== "visible"
            )
                return null;
            const { left, top, right, bottom } =
                element.getBoundingClientRect();
            // a box with no room in it shows nothing
            if (right <= left || bottom <= top) return null;
            return { left, top, right, bottom };
        };
        const look = () => {
            const footer = document.querySelector("footer");
            const footerBox = footer && box(footer);
            const elements = Object.fromEntries(
                parts.map(([name, selector]) => [
                    name,
                    Array.from(document.querySelectorAll(selector)).find(
                        (element) => box(element) !== null,
                    ),
                ]),
            );
            const boxes = Object.fromEntries(
                Object.entries(elements).map(([name, element]) => [
                    name,
                    element ? box(element) : null,
                ]),
            );
            let frontAtOverlap: boolean | undefined;
            const front = overlap && boxes[overlap.front];
            const behind = overlap && boxes[overlap.behind];
            if (overlap && front && behind) {
                const left = Math.max(0, front.left, behind.left);
                const right = Math.min(innerWidth, front.right, behind.right);
                const top = Math.max(0, front.top, behind.top);
                const bottom = Math.min(
                    innerHeight,
                    front.bottom,
                    behind.bottom,
                );
                if (right > left && bottom > top) {
                    const hit = document.elementFromPoint(
                        (left + right) / 2,
                        (top + bottom) / 2,
                    );
                    frontAtOverlap = elements[overlap.front]?.contains(hit);
                }
            }
            frames.push({
                path: location.pathname,
                scrollY: window.scrollY,
                footerGap: footerBox ? footerBox.top - innerHeight : null,
                parts: boxes,
                frontAtOverlap,
            });
            if (firstPart && boxes[firstPart]) {
                firstPart = undefined;
                void window.reportFirstGeometryDraw?.();
            }
            frame = requestAnimationFrame(look);
        };
        let frame = requestAnimationFrame(look);
        window.pageGeometrySample = {
            stop() {
                cancelAnimationFrame(frame);
                return frames;
            },
        };
    }

    if (onFirstDraw)
        await page.exposeFunction(
            "reportFirstGeometryDraw",
            onFirstDraw.report,
        );
    const options = { selectors, overlap, notifyPart: onFirstDraw?.part };
    await page.addInitScript(sample, options);
    await page.evaluate(sample, options);
    return () =>
        page.evaluate(async () => {
            await new Promise(requestAnimationFrame);
            return window.pageGeometrySample?.stop() ?? [];
        });
}

/** records each opacity animation that reaches the page heading, its Back link or the shell */
export async function samplePageFades(page: Page, shell: Locator[] = []) {
    const elements = await Promise.all(
        shell.map((part) => part.elementHandle()),
    );
    const sample = await page.evaluateHandle((shellParts) => {
        const fades = new Map<
            Animation,
            {
                path: string;
                heading: boolean;
                back: boolean;
                shell: boolean;
            }
        >();
        const look = () => {
            const heading = document.querySelector("main h1");
            const back = document.querySelector(
                'main a[aria-label^="Back to "]',
            );
            for (const animation of document.getAnimations()) {
                const effect = animation.effect;
                if (
                    fades.has(animation) ||
                    !(effect instanceof KeyframeEffect) ||
                    !effect
                        .getKeyframes()
                        .some(({ opacity }) => opacity === "0")
                )
                    continue;
                const target = effect.target;
                const reaches = (element: Element | null) =>
                    element !== null && (target?.contains(element) ?? false);
                const parts = {
                    heading: reaches(heading),
                    back: reaches(back),
                    shell: shellParts.some(reaches),
                };
                if (parts.heading || parts.back || parts.shell) {
                    fades.set(animation, { path: location.pathname, ...parts });
                }
            }
            frame = requestAnimationFrame(look);
        };
        let frame = requestAnimationFrame(look);
        return {
            async stop() {
                await new Promise(requestAnimationFrame);
                cancelAnimationFrame(frame);
                return [...fades.values()];
            },
        };
    }, elements);
    await Promise.all(elements.map((element) => element.dispose()));
    return async () => {
        try {
            return await sample.evaluate((observer) => observer.stop());
        } finally {
            await sample.dispose();
        }
    };
}

/** the decorative spinner has no role or name of its own */
export function pageSpinner(page: Page) {
    return page.getByRole("main").locator(".chakra-spinner");
}

/** records the first frame and duration of the opacity animation reaching each part */
export function samplePartFades(page: Page, selectors: Record<string, string>) {
    return samplePartAnimations(page, selectors, "opacity");
}

/** records distinct animations reaching each named part, even if they start and finish between Playwright calls */
export async function samplePartAnimations(
    page: Page,
    selectors: Record<string, string>,
    property: "opacity" | "transform",
) {
    const sample = await page.evaluateHandle(
        ({ selectors, property }) => {
            const animations: {
                part: string;
                time: number;
                duration: number;
            }[] = [];
            const seen = new Map<string, Set<Animation>>();
            const look = (time: number) => {
                const running = document.getAnimations();
                for (const [part, selector] of Object.entries(selectors)) {
                    const element = document.querySelector(selector);
                    if (!element) continue;
                    const observed = seen.get(part) ?? new Set<Animation>();
                    seen.set(part, observed);
                    for (const animation of running) {
                        const effect = animation.effect;
                        if (
                            observed.has(animation) ||
                            !(effect instanceof KeyframeEffect) ||
                            !effect.target?.contains(element) ||
                            !effect
                                .getKeyframes()
                                .some((keyframe) =>
                                    property === "opacity"
                                        ? keyframe.opacity === "0"
                                        : keyframe.transform !== undefined,
                                )
                        )
                            continue;
                        observed.add(animation);
                        animations.push({
                            part,
                            time,
                            duration: Number(effect.getTiming().duration),
                        });
                    }
                }
                frame = requestAnimationFrame(look);
            };
            let frame = requestAnimationFrame(look);
            return {
                async stop() {
                    await new Promise(requestAnimationFrame);
                    cancelAnimationFrame(frame);
                    return animations;
                },
            };
        },
        { selectors, property },
    );
    return async () => {
        try {
            return await sample.evaluate((observer) => observer.stop());
        } finally {
            await sample.dispose();
        }
    };
}

/** the frames from the first that shows any of these parts. from there on, every frame has to show each of them. */
export function framesFrom<Frame extends Pick<PageFrame, "parts">>(
    frames: Frame[],
    ...parts: string[]
) {
    const first = frames.findIndex((frame) =>
        parts.some((part) => frame.parts[part]),
    );
    expect(first, `a frame with ${parts.join(" or ")}`).toBeGreaterThanOrEqual(
        0,
    );
    const shown = frames.slice(first);
    for (const part of parts)
        expect(
            shown.filter((frame) => !frame.parts[part]),
            `later frames without ${part}`,
        ).toHaveLength(0);
    return shown;
}

/**
 * taps the link's current box 60 ms after the first frame with the film title, and gives whether the part of the page
 * at `moving` was still in motion as the finger came down, and with `over`, whether it lay under the finger too. a slow
 * machine can bring the finger later than that.
 */
export async function tapAfterFilmTitle(
    page: Page,
    title: string,
    link: Locator,
    moving: string,
    open: () => Promise<void>,
    { over = false }: { over?: boolean } = {},
) {
    const timing = await page.evaluateHandle(
        ({ title, moving, over }) => ({
            inMotion: new Promise<boolean>((resolve) => {
                document.addEventListener(
                    "touchstart",
                    ({ touches: [finger] }) => {
                        const part = document.querySelector(moving);
                        const box = part?.getBoundingClientRect();
                        const isUnder =
                            box &&
                            finger &&
                            finger.clientX > box.left &&
                            finger.clientX < box.right &&
                            finger.clientY > box.top &&
                            finger.clientY < box.bottom;
                        resolve(
                            (!over || Boolean(isUnder)) &&
                                document
                                    .getAnimations()
                                    .some(
                                        ({ effect, playState }) =>
                                            playState === "running" &&
                                            effect instanceof KeyframeEffect &&
                                            effect.target?.contains(part),
                                    ),
                        );
                    },
                    { capture: true, once: true },
                );
            }),
            afterTitle: new Promise<boolean>((resolve) => {
                let frame = requestAnimationFrame(function look() {
                    if (
                        document.querySelector("main h1")?.textContent === title
                    ) {
                        clearTimeout(timeout);
                        setTimeout(() => resolve(true), 60);
                    } else {
                        frame = requestAnimationFrame(look);
                    }
                });
                const timeout = setTimeout(() => {
                    cancelAnimationFrame(frame);
                    resolve(false);
                }, 5000);
            }),
        }),
        { title, moving, over },
    );
    try {
        await open();
        if (!(await timing.evaluate(({ afterTitle }) => afterTitle)))
            throw new Error("The film title did not show during the wait");
        const { x, y, width, height } = await boxOf(link);
        await page.touchscreen.tap(x + width / 2, y + height / 2);
        return await timing.evaluate(({ inMotion }) => inMotion);
    } finally {
        await timing.dispose();
    }
}
