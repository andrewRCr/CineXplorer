import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useIsPageAtTop } from "@/hooks/useIsPageAtTop";

function scrollTo(y: number) {
    vi.stubGlobal("scrollY", y);
    act(() => {
        window.dispatchEvent(new Event("scroll"));
    });
}

afterEach(() => {
    document.body.removeAttribute("data-scroll-lock");
    vi.unstubAllGlobals();
});

describe("useIsPageAtTop", () => {
    it("follows the page's scroll", () => {
        vi.stubGlobal("scrollY", 0);
        const { result } = renderHook(() => useIsPageAtTop());
        expect(result.current).toBe(true);
        scrollTo(1);
        expect(result.current).toBe(false);
        scrollTo(0);
        expect(result.current).toBe(true);
    });

    it("keeps its answer while a dialog holds the page, and looks again as it lets go", async () => {
        vi.stubGlobal("scrollY", 35);
        const { result } = renderHook(() => useIsPageAtTop());
        document.body.setAttribute("data-scroll-lock", "");
        scrollTo(0);
        expect(result.current).toBe(false);
        // the page became too short to scroll meanwhile, so no scroll follows
        await act(async () => {
            document.body.removeAttribute("data-scroll-lock");
        });
        expect(result.current).toBe(true);
    });
});
