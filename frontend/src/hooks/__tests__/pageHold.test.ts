import { preventBodyScroll } from "@zag-js/remove-scroll";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { movePageToTop, pageScrollY } from "@/hooks/pageHold";

const scrollPosition = 600;
let release: (() => void) | undefined;

function pinPage() {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("iPhone");
    release = preventBodyScroll(document);
    // jsdom doesn't change the window offset when the body becomes fixed
    vi.stubGlobal("scrollY", 0);
}

beforeEach(() => {
    vi.stubGlobal("scrollY", scrollPosition);
    vi.spyOn(window, "scrollTo").mockImplementation(
        (position?: number | ScrollToOptions, y?: number) => {
            const top = typeof position === "number" ? y : position?.top;
            vi.stubGlobal("scrollY", top ?? 0);
        },
    );
});

afterEach(async () => {
    release?.();
    release = undefined;
    await Promise.resolve();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it("reads the window's scroll position on a page that isn't pinned", () => {
    expect(pageScrollY()).toBe(scrollPosition);
    vi.spyOn(navigator, "platform", "get").mockReturnValue("Linux");
    release = preventBodyScroll(document);
    expect(pageScrollY()).toBe(scrollPosition);
});

it("reads how far down the page is while it is pinned", () => {
    pinPage();

    expect(window.scrollY).toBe(0);
    expect(pageScrollY()).toBe(scrollPosition);
});

it("moves the pinned page to its top immediately", () => {
    pinPage();

    movePageToTop();

    expect(document.body).toHaveStyle({ position: "fixed", top: "0px" });
    expect(pageScrollY()).toBe(0);
});

it("keeps a pinned page at its new top when it is let go", async () => {
    pinPage();
    movePageToTop();

    release?.();
    await Promise.resolve();

    expect(window.scrollY).toBe(0);
});

it("reads the original scroll position again after a page is let go unmoved", async () => {
    pinPage();

    release?.();
    await Promise.resolve();

    expect(pageScrollY()).toBe(scrollPosition);
});

it("leaves a page that isn't pinned at its current position", () => {
    movePageToTop();
    expect(window.scrollY).toBe(scrollPosition);

    vi.spyOn(navigator, "platform", "get").mockReturnValue("Linux");
    release = preventBodyScroll(document);
    movePageToTop();
    expect(window.scrollY).toBe(scrollPosition);
});
