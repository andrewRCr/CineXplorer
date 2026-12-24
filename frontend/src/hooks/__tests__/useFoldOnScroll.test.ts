import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFoldOnScroll } from "@/hooks/useFoldOnScroll";

const windowHeight = 800;

function setPage(height: number) {
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
        height,
    );
}

/** move the page as one scrolled frame, as a browser reports it */
function scrollTo(y: number) {
    vi.stubGlobal("scrollY", y);
    act(() => {
        window.dispatchEvent(new Event("scroll"));
        vi.advanceTimersToNextFrame();
    });
}

function renderFold(options: Partial<Parameters<typeof useFoldOnScroll>[0]>) {
    return renderHook(
        (props: Partial<Parameters<typeof useFoldOnScroll>[0]>) =>
            useFoldOnScroll({ enabled: true, isHeld: () => false, ...props }),
        { initialProps: options },
    ).result;
}

beforeEach(() => {
    vi.useFakeTimers({
        toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
    vi.stubGlobal("innerHeight", windowHeight);
    vi.stubGlobal("scrollY", 0);
    setPage(5000);
});

afterEach(() => {
    document.body.removeAttribute("data-scroll-lock");
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("folding", () => {
    it("starts open and folds moving down at 200px, not above it", () => {
        const fold = renderFold({});
        expect(fold.current.folded).toBe(false);
        scrollTo(199);
        expect(fold.current.folded).toBe(false);
        scrollTo(200);
        expect(fold.current.folded).toBe(true);
    });

    it("folds, and opens near the top, at the distance it is given", () => {
        const fold = renderFold({ threshold: 64 });
        scrollTo(63);
        expect(fold.current.folded).toBe(false);
        scrollTo(64);
        expect(fold.current.folded).toBe(true);
        scrollTo(63);
        expect(fold.current.folded).toBe(false);
    });

    it("tells its owner once as it folds, and of each frame down past 200px", () => {
        const onFold = vi.fn();
        const onScrollDown = vi.fn();
        renderFold({ onFold, onScrollDown });
        scrollTo(150);
        expect(onScrollDown).not.toHaveBeenCalled();
        scrollTo(300);
        scrollTo(400);
        expect(onFold).toHaveBeenCalledOnce();
        expect(onScrollDown).toHaveBeenCalledTimes(2);
    });

    it("reads the position once for all the scrolls of a frame, where the last one left it", () => {
        const fold = renderFold({});
        let reads = 0;
        let y = 0;
        Object.defineProperty(window, "scrollY", {
            configurable: true,
            get: () => {
                reads += 1;
                return y;
            },
        });
        act(() => {
            for (y of [100, 300]) window.dispatchEvent(new Event("scroll"));
            vi.advanceTimersToNextFrame();
        });
        expect(reads).toBe(1);
        expect(fold.current.folded).toBe(true);
    });

    it("stays open while it isn't enabled, and starts open once it is again", () => {
        const { result, rerender } = renderHook(
            ({ enabled }) => useFoldOnScroll({ enabled, isHeld: () => false }),
            { initialProps: { enabled: true } },
        );
        scrollTo(300);
        expect(result.current.folded).toBe(true);
        rerender({ enabled: false });
        expect(result.current.folded).toBe(false);
        scrollTo(400);
        rerender({ enabled: true });
        expect(result.current.folded).toBe(false);
        scrollTo(414);
        expect(result.current.folded).toBe(false);
        scrollTo(415);
        expect(result.current.folded).toBe(true);
    });
});

describe("opening", () => {
    it("opens once the page is 15px back from the furthest point it reached", () => {
        const fold = renderFold({});
        scrollTo(600);
        scrollTo(610);
        scrollTo(596);
        expect(fold.current.folded).toBe(true);
        scrollTo(595);
        expect(fold.current.folded).toBe(false);
    });

    it("folds again only after 15px down from the highest point of a scroll up", () => {
        const fold = renderFold({});
        scrollTo(600);
        scrollTo(500);
        scrollTo(490);
        scrollTo(504);
        expect(fold.current.folded).toBe(false);
        scrollTo(505);
        expect(fold.current.folded).toBe(true);
    });

    it("opens less than 200px from the top, however short the move up", () => {
        const fold = renderFold({});
        scrollTo(205);
        expect(fold.current.folded).toBe(true);
        scrollTo(199);
        expect(fold.current.folded).toBe(false);
    });

    it("opens when asked, and then folds only after 15px more", () => {
        const fold = renderFold({});
        scrollTo(600);
        act(() => fold.current.open());
        expect(fold.current.folded).toBe(false);
        scrollTo(614);
        expect(fold.current.folded).toBe(false);
        scrollTo(615);
        expect(fold.current.folded).toBe(true);
    });
});

describe("holding", () => {
    it("stays open while held, still telling its owner of each frame down", () => {
        const onFold = vi.fn();
        const onScrollDown = vi.fn();
        const fold = renderFold({ isHeld: () => true, onFold, onScrollDown });
        scrollTo(600);
        expect(fold.current.folded).toBe(false);
        expect(onFold).not.toHaveBeenCalled();
        expect(onScrollDown).toHaveBeenCalledOnce();
    });

    it("folds on the next move down once a hold ends without a call to open", () => {
        let held = true;
        const fold = renderFold({ isHeld: () => held });
        scrollTo(600);
        held = false;
        scrollTo(601);
        expect(fold.current.folded).toBe(true);
    });

    it("waits 15px once a hold ends with a call to open", () => {
        let held = true;
        const fold = renderFold({ isHeld: () => held });
        scrollTo(600);
        held = false;
        act(() => fold.current.open());
        scrollTo(614);
        expect(fold.current.folded).toBe(false);
        scrollTo(615);
        expect(fold.current.folded).toBe(true);
    });
});

describe("a page that shortens at its end", () => {
    it("stays folded as the page is pulled up to its new end, and measures from there", () => {
        const fold = renderFold({});
        scrollTo(4200);
        expect(fold.current.folded).toBe(true);
        setPage(4900);
        scrollTo(4100);
        setPage(4700);
        scrollTo(3899);
        expect(fold.current.folded).toBe(true);
        scrollTo(3885);
        expect(fold.current.folded).toBe(true);
        scrollTo(3884);
        expect(fold.current.folded).toBe(false);
    });

    it("opens when the page is pulled to less than 200px from its top", () => {
        const fold = renderFold({});
        setPage(1200);
        scrollTo(400);
        expect(fold.current.folded).toBe(true);
        setPage(993);
        scrollTo(193);
        expect(fold.current.folded).toBe(false);
    });

    it("opens on a scroll up that leaves the page's end", () => {
        const fold = renderFold({});
        scrollTo(4200);
        expect(fold.current.folded).toBe(true);
        scrollTo(4180);
        expect(fold.current.folded).toBe(false);
    });
});

describe("a page a dialog holds still", () => {
    const hold = () => document.body.setAttribute("data-scroll-lock", "");

    /** the dialog puts the page at `y` and lets it go, which no scroll has to follow */
    const letGoAt = (y: number) =>
        act(async () => {
            document.body.removeAttribute("data-scroll-lock");
            vi.stubGlobal("scrollY", y);
        });

    it("stays folded through the jump to the top and back", async () => {
        const fold = renderFold({});
        scrollTo(600);
        hold();
        scrollTo(0);
        expect(fold.current.folded).toBe(true);
        await letGoAt(600);
        scrollTo(600);
        expect(fold.current.folded).toBe(true);
        scrollTo(586);
        expect(fold.current.folded).toBe(true);
        scrollTo(585);
        expect(fold.current.folded).toBe(false);
    });

    it("stays open through it, and calls nothing", async () => {
        const onScrollDown = vi.fn();
        const fold = renderFold({ onScrollDown });
        scrollTo(600);
        scrollTo(500);
        onScrollDown.mockClear();
        hold();
        scrollTo(0);
        await letGoAt(500);
        scrollTo(500);
        expect(fold.current.folded).toBe(false);
        expect(onScrollDown).not.toHaveBeenCalled();
        scrollTo(515);
        expect(fold.current.folded).toBe(true);
    });

    it("measures from the page's place when opened while the page is held", async () => {
        const fold = renderFold({});
        scrollTo(600);
        hold();
        vi.stubGlobal("scrollY", 0);
        act(() => fold.current.open());
        await letGoAt(600);
        scrollTo(614);
        expect(fold.current.folded).toBe(false);
        scrollTo(615);
        expect(fold.current.folded).toBe(true);
    });

    it("keeps count of a turn it had begun", async () => {
        const fold = renderFold({});
        scrollTo(600);
        scrollTo(590);
        hold();
        scrollTo(0);
        await letGoAt(590);
        scrollTo(586);
        expect(fold.current.folded).toBe(true);
        scrollTo(585);
        expect(fold.current.folded).toBe(false);
    });

    it.each([0, 199])(
        "opens where the page is let go %ipx down, with no scroll to say so",
        async (y) => {
            const fold = renderFold({});
            scrollTo(600);
            hold();
            await letGoAt(y);
            expect(fold.current.folded).toBe(false);
        },
    );

    it("stays folded where the page is let go further up, and measures from there", async () => {
        const fold = renderFold({});
        scrollTo(600);
        hold();
        await letGoAt(400);
        expect(fold.current.folded).toBe(true);
        scrollTo(386);
        expect(fold.current.folded).toBe(true);
        scrollTo(385);
        expect(fold.current.folded).toBe(false);
    });

    it.each([
        ["is put back", 400, 400],
        ["then moves up", 380, 380],
        ["then moves down", 401, 400],
    ])(
        "starts open when enabled under the dialog, and stays so as the page %s",
        async (_, first, from) => {
            const { result, rerender } = renderHook(
                ({ enabled }) =>
                    useFoldOnScroll({ enabled, isHeld: () => false }),
                { initialProps: { enabled: false } },
            );
            scrollTo(400);
            hold();
            scrollTo(0);
            rerender({ enabled: true });
            await letGoAt(400);
            scrollTo(first);
            expect(result.current.folded).toBe(false);
            scrollTo(from + 14);
            expect(result.current.folded).toBe(false);
            scrollTo(from + 15);
            expect(result.current.folded).toBe(true);
        },
    );
});
