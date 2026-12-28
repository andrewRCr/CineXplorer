import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { boxOf, focused, pageWidth, topOf } from "./page-geometry";

/** the bar at the window's top, found while a fold hides it too */
export const topBar = (page: Page) =>
    page.getByRole("banner", { includeHidden: true });

/** the catalogue's filter bar, found while it is hidden too */
export const filterBar = (page: Page) =>
    page.getByRole("navigation", {
        name: "Film filters",
        exact: true,
        includeHidden: true,
    });

/** the filter bar's advanced filters, open or closed */
export const filterDrawer = (page: Page) =>
    page.getByTestId("collapsible-sub-nav-drawer");

/** every bar on the page, hidden ones too */
const bars = (page: Page) =>
    topBar(page).or(page.getByRole("navigation", { includeHidden: true }));

export const pathOf = (page: Page) => new URL(page.url()).pathname;

/**
 * the room the open bars leave the page, in the window: from the foot of the bars at its top to the floating bar's top
 * edge, or to a wide window's foot. the bars at the top are the sticky bar and, on a catalogue page, the filter bar;
 * they're taken by their heights, since a scroll can move them out of the window. a bar the page should have is waited
 * for, so one that is missing fails here.
 */
export async function pageRoom(page: Page) {
    const header = await topBar(page).evaluate((bar) =>
        parseFloat(
            getComputedStyle(bar).getPropertyValue(
                "--chakra-sizes-layout-navbar",
            ),
        ),
    );
    const filters = /^\/browse(\/|$)/.test(pathOf(page))
        ? (await boxOf(filterBar(page))).height
        : 0;
    const window = await page.evaluate(() => ({
        height: innerHeight,
        isNarrow: !matchMedia("(min-width: 64rem)").matches,
    }));
    if (!window.isNarrow)
        return { top: header + filters, bottom: window.height };
    // hidden from assistive technology while a dialog is open, but still drawn, as the wide bar's links are not
    const floating = page
        .getByRole("navigation", {
            name: "Main",
            exact: true,
            includeHidden: true,
        })
        .filter({ visible: true });
    return { top: header + filters, bottom: (await boxOf(floating)).y };
}

/** scrolls the page only as far as it takes to show a control whole between the open bars, and checks that it does */
export async function scrollIntoRoom(
    page: Page,
    control: Locator,
    message: string,
) {
    await expect(control).toBeVisible();
    await control.evaluate((element) =>
        element.scrollIntoView({ block: "nearest", behavior: "instant" }),
    );
    await expectInRoom(page, control, message);
}

/** checks that a control on the page shows whole between the open bars and the window's sides, once it holds there */
export async function expectInRoom(
    page: Page,
    control: Locator,
    message: string,
) {
    await expect(control).toBeVisible();
    await expect
        .poll(
            async () => {
                const box = await control.boundingBox();
                if (!box) return false;
                const room = await pageRoom(page);
                return (
                    box.x >= 0 &&
                    box.x + box.width <= (await pageWidth(page)) &&
                    box.y >= room.top &&
                    box.y + box.height <= room.bottom
                );
            },
            { message },
        )
        .toBe(true);
}

/** the floating bar at the foot of a narrow window; the wide bar's links share its name, and are hidden there */
export function bottomBar(page: Page) {
    return page.getByRole("navigation", { name: "Main", exact: true });
}

/** the one button a phone's bars fold to as the page scrolls down */
export function foldedButton(page: Page) {
    return bottomBar(page).getByRole("button", {
        name: "Show navigation",
        exact: true,
    });
}

/** brings folded bars back as a visitor does, by a press of the folded button; does nothing while they are open */
export async function openShell(page: Page) {
    // a fold follows its scroll by a frame, so let one that is due happen first
    await page.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );
    const button = foldedButton(page);
    if ((await button.count()) === 0) return;
    await button.click();
    await expect(button).toHaveCount(0);
    await settledShell(page);
}

/** waits until the bars have finished moving */
export async function settledShell(page: Page) {
    await bars(page).evaluateAll((found) =>
        Promise.allSettled(
            found.flatMap((bar) =>
                bar
                    .getAnimations({ subtree: true })
                    .map((animation) => animation.finished),
            ),
        ),
    );
}

/**
 * from now on, each movement that starts in the bars, as "Main: width 240ms" for a bar's own and "in Main: opacity
 * 240ms" for a part of it. noted as it starts, so a slow machine can't look too late. read them with `jsonValue()`.
 */
export function barMovements(page: Page) {
    return page.evaluateHandle(() => {
        const started: string[] = [];
        const note = (target: EventTarget | null, name: string) => {
            if (!(target instanceof HTMLElement)) return;
            const bar = target.closest("header, nav");
            if (!bar) return;
            const movement = target
                .getAnimations()
                .find((animation) =>
                    animation instanceof CSSTransition
                        ? animation.transitionProperty === name
                        : animation instanceof CSSAnimation &&
                          animation.animationName === name,
                );
            const label = bar.getAttribute("aria-label") ?? "Top bar";
            const duration = Number(movement?.effect?.getTiming().duration);
            started.push(
                `${target === bar ? "" : "in "}${label}: ${name} ${duration}ms`,
            );
        };
        document.addEventListener("transitionrun", (event) =>
            note(event.target, event.propertyName),
        );
        document.addEventListener("animationstart", (event) =>
            note(event.target, event.animationName),
        );
        return started;
    });
}

/** from now on, each transition the filter bar and its advanced filters start; read them with `jsonValue()` */
export function filterBarTransitions(page: Page) {
    return page.evaluateHandle(() => {
        const started: string[] = [];
        document.addEventListener(
            "transitionrun",
            ({ target, propertyName }) => {
                if (!(target instanceof HTMLElement)) return;
                const id = target.dataset.testid;
                if (id?.startsWith("collapsible-sub-nav"))
                    started.push(`${id} ${propertyName}`);
            },
        );
        return started;
    });
}

/** whether the focused element is in one of the bars, the folded button included */
export function isFocusInShell(page: Page) {
    return focused(page).evaluate(
        (element) => element.closest("header, nav") !== null,
    );
}

/** where the bars and the films are in the window, but for films far above it, which a list stops drawing */
export async function barAndFilmTops(page: Page) {
    const tops = await bars(page).evaluateAll((found) =>
        found.map((bar) => bar.getBoundingClientRect().top),
    );
    const films = await page.getByRole("article").evaluateAll((found) =>
        found
            .map((film) => film.getBoundingClientRect())
            .filter(({ bottom }) => bottom > 0)
            .map(({ top }) => top),
    );
    return [...tops, ...films];
}

/** the films in view, and each gap between their rows from the window's top to its foot, or to the footer (px) */
export async function gapsBetweenFilms(page: Page) {
    const foot = await page
        .getByRole("contentinfo")
        .evaluate((footer) =>
            Math.min(innerHeight, footer.getBoundingClientRect().top),
        );
    const films = await page.getByRole("article").evaluateAll((found) =>
        found
            .map((film) => film.getBoundingClientRect())
            .filter(({ bottom, top }) => bottom > 0 && top < innerHeight)
            .sort((a, b) => a.top - b.top)
            .map(({ top, bottom }) => ({ top, bottom })),
    );
    const gaps = [];
    let reached = 0;
    for (const { top, bottom } of films) {
        gaps.push(top - reached);
        reached = Math.max(reached, bottom);
    }
    return { gaps: [...gaps, foot - reached], films: films.length };
}

/**
 * follows each frame drawn once the present page has gone, so what comes and goes is seen too: how far down that page
 * was, and in the next one's frames the furthest it was scrolled and whether the bars were ever folded. a loading
 * screen with no heading comes first, and only what the page itself draws is counted. read it with `jsonValue()`.
 */
export function followNextPage(page: Page) {
    return page.evaluateHandle(() => {
        const leaving = document.querySelector("h1");
        const seen = { from: 0, frames: 0, furthest: 0, folded: false };
        const look = () => {
            if (leaving?.isConnected) seen.from = window.scrollY;
            else {
                if (document.querySelector("h1")) {
                    seen.frames += 1;
                    seen.furthest = Math.max(seen.furthest, window.scrollY);
                }
                seen.folded ||= Boolean(
                    document.querySelector(
                        'button[aria-label="Show navigation"]',
                    ),
                );
            }
            requestAnimationFrame(look);
        };
        look();
        return seen;
    });
}

/** the bottom bar's pages, in its order */
export const pages = [
    { name: "Home", path: "/" },
    { name: "Explore", path: "/browse" },
    { name: "Watchlist", path: "/watchlist" },
    { name: "Library", path: "/library" },
    { name: "History", path: "/history" },
];

/** a page's link in the bottom bar */
export function pageLink(page: Page, name: string) {
    return bottomBar(page).getByRole("link", { name, exact: true });
}

export async function openExplore(page: Page) {
    await page.goto("/browse");
    await expect(page.getByRole("article").first()).toBeVisible();
}

/** moves the page at once, as one scroll of that distance, and lets it handle the scroll */
export async function scrollPageBy(page: Page, by: number) {
    await page.evaluate(async (top) => {
        window.scrollBy({ top, behavior: "instant" });
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
    }, by);
}

export const readScroll = (page: Page) => page.evaluate(() => window.scrollY);

/** scrolls down until the bars fold, and lets them finish */
export async function foldShell(page: Page, by = 600) {
    await scrollPageBy(page, by);
    await expect(foldedButton(page)).toBeVisible();
    await settledShell(page);
}

/** checks that the bars are open and in place, once they have finished moving */
export async function expectShellOpen(page: Page) {
    await expect(foldedButton(page)).toHaveCount(0);
    await settledShell(page);
    expect(await topOf(topBar(page))).toBe(0);
    await expect(pageLink(page, "Home")).toBeVisible();
}

/** checks that a control is whole inside a 360×800 window */
export async function expectInsideViewport(control: Locator) {
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    if (!box) throw new Error("A visible control must have a box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    expect(box.y + box.height).toBeLessThanOrEqual(800);
}

/** a drawn moment of the narrow top bar as its search opens or closes: the field's sides and the others' opacity */
interface SearchMoment {
    left: number | null;
    right: number | null;
    others: number[];
}

/**
 * has the next click or key press note how the narrow top bar's search opens or closes, in the first frame after it:
 * what has focus, how long each movement in the bar takes, and the bar at their start, halfway and at their end, with
 * the opacity of the controls given. the movements are stopped to be read, then let go to their end. read it with
 * `evaluate`.
 */
export async function noteSearchChange(
    page: Page,
    on: "click" | "keydown",
    others: Locator[],
) {
    const controls = await Promise.all(
        others.map((control) => control.elementHandle()),
    );
    return page.evaluateHandle(
        ({ on, controls }) => {
            const opacityOf = (control: Element | null) => {
                let opacity = control?.isConnected ? 1 : 0;
                for (let node = control; node; node = node.parentElement)
                    opacity *= Number(getComputedStyle(node).opacity);
                return opacity;
            };
            const read = () => {
                const focused = document.activeElement;
                const form =
                    focused instanceof HTMLInputElement ? focused.form : null;
                const movements = (
                    document
                        .querySelector("header")
                        ?.getAnimations({ subtree: true }) ?? []
                ).filter(
                    (movement) =>
                        !(movement instanceof CSSTransition) ||
                        // a button's own changes, of its color or its focus ring, aren't the search's
                        /^(opacity|visibility|width|margin|transform)/.test(
                            movement.transitionProperty,
                        ),
                );
                const durations = movements.map((movement) =>
                    Number(movement.effect?.getTiming().duration),
                );
                movements.forEach((movement) => movement.pause());
                const moments = [0, 0.5, 1].map((part): SearchMoment => {
                    movements.forEach((movement, index) => {
                        if (part === 1) movement.finish();
                        else movement.currentTime = durations[index] * part;
                    });
                    const box = form?.getBoundingClientRect();
                    return {
                        left: box?.left ?? null,
                        right: box?.right ?? null,
                        others: controls.map(opacityOf),
                    };
                });
                return {
                    focus: form ? "field" : focused?.ariaLabel,
                    durations,
                    moments,
                };
            };
            // held in an object, since a promise itself would be waited for before the click or the key
            return {
                change: new Promise<ReturnType<typeof read>>((resolve) =>
                    window.addEventListener(
                        on,
                        () => requestAnimationFrame(() => resolve(read())),
                        { once: true },
                    ),
                ),
            };
        },
        { on, controls },
    );
}
