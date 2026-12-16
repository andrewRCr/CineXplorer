import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import { keepFocusInView } from "@/components/movie/tracking/keepFocusInView";

let control: HTMLButtonElement;
let scrollIntoView: ReturnType<
    typeof vi.fn<(options?: ScrollIntoViewOptions) => void>
>;

/** places the control in the window, from its top to its foot */
function place(top: number, bottom: number) {
    vi.spyOn(control, "getBoundingClientRect").mockReturnValue(
        DOMRect.fromRect({ y: top, height: bottom - top, width: 100 }),
    );
}

/** lets the given number of frames pass */
function frames(count: number) {
    vi.advanceTimersByTime(count * 16);
}

beforeEach(() => {
    vi.useFakeTimers({
        toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
    control = document.createElement("button");
    document.body.append(control);
    scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();
    control.scrollIntoView = scrollIntoView;
    control.focus();
    place(100, 148);
});

afterEach(() => {
    control.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it("brings the control just into view when the page carries part of it out", () => {
    keepFocusInView(control);

    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    place(window.innerHeight - 20, window.innerHeight + 28);
    frames(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
});

it("counts the control's top scroll margin as covered, as a sticky bar covers it", () => {
    control.style.scrollMarginTop = "73px";
    keepFocusInView(control);

    place(80, 128);
    frames(2);
    expect(scrollIntoView).not.toHaveBeenCalled();
    place(40, 88);
    frames(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
});

it.each([
    ["a key", () => fireEvent.keyDown(window, { key: "PageDown" })],
    ["a press", () => fireEvent.pointerDown(window)],
    ["a touch", () => fireEvent.touchStart(window)],
    ["the wheel", () => fireEvent.wheel(window)],
    ["focus moving on", () => control.blur()],
])("stops watching at %s", (_, act) => {
    keepFocusInView(control);
    frames(1);

    act();
    place(-60, -12);
    frames(3);
    expect(scrollIntoView).not.toHaveBeenCalled();
});

it("stops watching once the page has had its frames to settle", () => {
    keepFocusInView(control);

    frames(59);
    place(-60, -12);
    frames(1);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    frames(3);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
});
